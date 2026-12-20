import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import type { Pool, Queryable } from "../db/pool.js";
import { withTransaction } from "../db/pool.js";
import { fail } from "../lib/errors.js";
import type { Mailer } from "../lib/mailer.js";

/*
 * 6-digit codes sent by email, for two jobs:
 *  - verify_email:   proves a new account owns its email address;
 *  - reset_password: lets someone who forgot their password set a new one.
 *
 * Rules
 *  - Only an HMAC of the code is stored (keyed with the JWT secret, bound to the user and purpose).
 *  - A code works once, for EMAIL_CODE_TTL_MINUTES, and only the newest one per user and purpose.
 *  - 5 wrong tries burn the code; a new one must be requested.
 *  - A new code can be sent at most once a minute, and 5 times an hour, per user and purpose.
 */

export type CodePurpose = "verify_email" | "reset_password";

export const MAX_ATTEMPTS = 5;
export const RESEND_COOLDOWN_SECONDS = 60;
export const MAX_CODES_PER_HOUR = 5;

function hashCode(secret: string, userId: string, purpose: CodePurpose, code: string): string {
  return createHmac("sha256", secret).update(`${userId}:${purpose}:${code}`).digest("hex");
}

/** Throws 429 if this user asked for a code too recently or too often. */
async function checkSendLimits(db: Queryable, userId: string, purpose: CodePurpose): Promise<void> {
  const { rows } = await db.query<{ last_age: number | null; last_hour: number }>(
    `SELECT EXTRACT(EPOCH FROM now() - max(created_at))::float AS last_age,
            count(*) FILTER (WHERE created_at > now() - interval '1 hour')::int AS last_hour
       FROM email_codes WHERE user_id = $1 AND purpose = $2`,
    [userId, purpose],
  );
  const { last_age, last_hour } = rows[0]!;
  if (last_age !== null && last_age < RESEND_COOLDOWN_SECONDS) {
    const retryAfterSeconds = Math.ceil(RESEND_COOLDOWN_SECONDS - last_age);
    fail(429, "code_cooldown", `Please wait ${retryAfterSeconds} seconds before asking for a new code`, { retryAfterSeconds });
  }
  if (last_hour >= MAX_CODES_PER_HOUR) fail(429, "too_many_codes", "Too many codes asked for. Try again in an hour.");
}

/** Make a new code (replacing any older unused one) and return it. Respects the send limits. */
export async function issueCode(
  pool: Pool,
  opts: { secret: string; userId: string; purpose: CodePurpose; ttlMinutes: number },
): Promise<string> {
  return withTransaction(pool, async (db) => {
    // Serialise concurrent requests for the same user so the limits can't be raced.
    await db.query("SELECT id FROM users WHERE id = $1 FOR UPDATE", [opts.userId]);
    await checkSendLimits(db, opts.userId, opts.purpose);
    const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
    await db.query(`UPDATE email_codes SET used_at = now() WHERE user_id = $1 AND purpose = $2 AND used_at IS NULL`, [
      opts.userId,
      opts.purpose,
    ]);
    await db.query(
      `INSERT INTO email_codes (user_id, purpose, code_hash, expires_at)
       VALUES ($1, $2, $3, now() + make_interval(mins => $4))`,
      [opts.userId, opts.purpose, hashCode(opts.secret, opts.userId, opts.purpose, code), opts.ttlMinutes],
    );
    return code;
  });
}

/**
 * Check a code inside the caller's transaction. On success the code is used up and true is
 * returned; a wrong code counts one try. Never says why a code failed.
 */
export async function consumeCode(
  db: Queryable,
  opts: { secret: string; userId: string; purpose: CodePurpose; code: string },
): Promise<boolean> {
  const { rows } = await db.query<{ id: string; code_hash: string; attempts: number }>(
    `SELECT id, code_hash, attempts FROM email_codes
      WHERE user_id = $1 AND purpose = $2 AND used_at IS NULL AND expires_at > now()
      ORDER BY created_at DESC LIMIT 1
      FOR UPDATE`,
    [opts.userId, opts.purpose],
  );
  const row = rows[0];
  if (!row || row.attempts >= MAX_ATTEMPTS) return false;
  const expected = Buffer.from(row.code_hash, "hex");
  const given = Buffer.from(hashCode(opts.secret, opts.userId, opts.purpose, opts.code), "hex");
  if (!timingSafeEqual(expected, given)) {
    await db.query("UPDATE email_codes SET attempts = attempts + 1 WHERE id = $1", [row.id]);
    return false;
  }
  await db.query("UPDATE email_codes SET used_at = now() WHERE user_id = $1 AND purpose = $2 AND used_at IS NULL", [
    opts.userId,
    opts.purpose,
  ]);
  return true;
}

const COPY = {
  en: {
    verify_email: {
      subject: (code: string) => `${code} is your SaveAahar code`,
      lead: "Enter this code to confirm your email address on SaveAahar:",
    },
    reset_password: {
      subject: (code: string) => `${code} is your SaveAahar password reset code`,
      lead: "Enter this code to choose a new SaveAahar password:",
    },
    expiry: (m: number) => `It works for ${m} minutes.`,
    ignore: "If you didn't ask for this, you can ignore this email. Nobody can use the code without your email.",
  },
  hi: {
    verify_email: {
      subject: (code: string) => `${code} आपका SaveAahar कोड है`,
      lead: "SaveAahar पर अपना ईमेल पक्का करने के लिए यह कोड डालें:",
    },
    reset_password: {
      subject: (code: string) => `${code} आपका SaveAahar पासवर्ड रीसेट कोड है`,
      lead: "नया SaveAahar पासवर्ड चुनने के लिए यह कोड डालें:",
    },
    expiry: (m: number) => `यह ${m} मिनट तक काम करेगा।`,
    ignore: "अगर आपने यह नहीं माँगा था, तो इस ईमेल को अनदेखा करें। आपके ईमेल के बिना कोई इस कोड का इस्तेमाल नहीं कर सकता।",
  },
} as const;

export async function sendCodeEmail(
  mailer: Mailer,
  opts: { to: string; name: string; lang: "en" | "hi"; purpose: CodePurpose; code: string; ttlMinutes: number },
): Promise<void> {
  const c = COPY[opts.lang] ?? COPY.en;
  const greeting = opts.lang === "hi" ? `नमस्ते ${opts.name},` : `Hi ${opts.name},`;
  await mailer.send({
    to: opts.to,
    subject: c[opts.purpose].subject(opts.code),
    text: [greeting, "", c[opts.purpose].lead, "", `    ${opts.code}`, "", c.expiry(opts.ttlMinutes), "", c.ignore, "", "SaveAahar"].join("\n"),
  });
}
