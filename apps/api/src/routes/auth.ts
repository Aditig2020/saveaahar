import { ForgotPasswordInput, LoginInput, ResetPasswordInput, SignupInput, VerifyEmailInput } from "@saveaahar/shared";
import type { FastifyPluginAsync } from "fastify";
import type { Deps } from "../app.js";
import { withTransaction } from "../db/pool.js";
import { DUMMY_HASH, clearSessionCookie, hashPassword, requireUser, setSessionCookie, verifyPassword } from "../lib/auth.js";
import { HttpError, fail, parse } from "../lib/errors.js";
import { consumeCode, issueCode, sendCodeEmail, type CodePurpose } from "../services/emailCodes.js";
import { USER_SELECT, getUser, toUser, type UserRow } from "../services/users.js";

export const authRoutes =
  (deps: Deps): FastifyPluginAsync =>
  async (app) => {
    const { config, pool, tokens, mailer } = deps;
    const required = deps.emailVerificationRequired;
    const strict = {
      config: { rateLimit: { max: config.AUTH_RATE_LIMIT_MAX, timeWindow: "1 minute" } },
    };

    const startSession = (reply: Parameters<typeof setSessionCookie>[0], user: { id: string; role: UserRow["role"] }) => {
      const token = tokens.sign(user);
      setSessionCookie(reply, { name: config.COOKIE_NAME, token, secure: config.isProduction, maxAge: tokens.maxAgeSeconds });
      return token;
    };

    /** Make a code and email it. The caller decides what a send failure means. */
    const emailCode = async (row: UserRow, purpose: CodePurpose) => {
      if (!mailer) fail(503, "email_unavailable", "Email is not set up on this server");
      const code = await issueCode(pool, { secret: config.JWT_SECRET, userId: row.id, purpose, ttlMinutes: config.EMAIL_CODE_TTL_MINUTES });
      await sendCodeEmail(mailer, { to: row.email, name: row.name, lang: row.lang, purpose, code, ttlMinutes: config.EMAIL_CODE_TTL_MINUTES });
    };

    app.post("/auth/signup", strict, async (req, reply) => {
      const data = parse(SignupInput, req.body);
      const passwordHash = await hashPassword(data.password, config.BCRYPT_ROUNDS);
      let row: UserRow | undefined;
      try {
        const { rows } = await pool.query<{ id: string }>(
          `INSERT INTO users (name, email, password_hash, role, phone, city, org_name, donor_kind, lang)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id`,
          [
            data.name,
            data.email,
            passwordHash,
            data.role,
            data.phone ?? null,
            data.city,
            data.orgName ?? null,
            data.role === "donor" ? (data.donorKind ?? "other") : null,
            data.lang,
          ],
        );
        const res = await pool.query<UserRow>(`${USER_SELECT} WHERE u.id = $1`, [rows[0]!.id]);
        row = res.rows[0];
      } catch (err) {
        if ((err as { code?: string }).code === "23505") fail(409, "email_taken", "An account with this email already exists");
        throw err;
      }
      if (!row) throw new Error("user vanished after insert");
      if (required) {
        // The account exists either way; if the email fails, the person can ask for a new code.
        try {
          await emailCode(row, "verify_email");
        } catch (err) {
          req.log.error({ err }, "could not send the sign-up code");
        }
      }
      const token = startSession(reply, row);
      return reply.status(201).send({ user: toUser(row), token, emailVerificationRequired: required });
    });

    app.post("/auth/login", strict, async (req, reply) => {
      const data = parse(LoginInput, req.body);
      const { rows } = await pool.query<UserRow>(`${USER_SELECT} WHERE u.email = $1`, [data.email]);
      const row = rows[0];
      // Compare against a dummy hash for unknown emails so response time does not reveal which emails exist.
      const ok = await verifyPassword(data.password, row?.password_hash ?? DUMMY_HASH);
      if (!row || !ok) fail(401, "invalid_credentials", "Email or password is wrong");
      const token = startSession(reply, row);
      return { user: toUser(row), token, emailVerificationRequired: required };
    });

    app.post("/auth/email/send-code", strict, async (req, reply) => {
      const s = requireUser(req);
      const row = await getUser(pool, s.id);
      if (!row) fail(401, "unauthorized", "Please sign in");
      if (row.email_verified_at) return reply.status(204).send();
      try {
        await emailCode(row, "verify_email");
      } catch (err) {
        if (err instanceof HttpError) throw err;
        req.log.error({ err }, "could not send the sign-up code");
        fail(502, "email_failed", "We couldn't send the email just now. Please try again in a minute.");
      }
      return reply.status(204).send();
    });

    app.post("/auth/email/verify", strict, async (req) => {
      const s = requireUser(req);
      const { code } = parse(VerifyEmailInput, req.body);
      const row = await withTransaction(pool, async (db) => {
        const current = await getUser(db, s.id);
        if (!current) fail(401, "unauthorized", "Please sign in");
        if (current.email_verified_at) return current;
        const ok = await consumeCode(db, { secret: config.JWT_SECRET, userId: s.id, purpose: "verify_email", code });
        if (!ok) return null;
        await db.query("UPDATE users SET email_verified_at = now(), updated_at = now() WHERE id = $1", [s.id]);
        return getUser(db, s.id);
      });
      if (!row) fail(400, "invalid_code", "That code is wrong or has expired. Ask for a new one.");
      return { user: toUser(row) };
    });

    app.post("/auth/password/forgot", strict, async (req, reply) => {
      const { email } = parse(ForgotPasswordInput, req.body);
      if (!mailer) fail(503, "email_unavailable", "Email is not set up on this server");
      const { rows } = await pool.query<UserRow>(`${USER_SELECT} WHERE u.email = $1`, [email]);
      const row = rows[0];
      // Same answer whether or not the account exists, and whether or not a limit was hit,
      // so this can't be used to find out who has an account.
      if (row) {
        try {
          await emailCode(row, "reset_password");
        } catch (err) {
          if (!(err instanceof HttpError)) req.log.error({ err }, "could not send the password reset code");
        }
      }
      return reply.status(204).send();
    });

    app.post("/auth/password/reset", strict, async (req, reply) => {
      const data = parse(ResetPasswordInput, req.body);
      const passwordHash = await hashPassword(data.password, config.BCRYPT_ROUNDS);
      const row = await withTransaction(pool, async (db) => {
        const { rows } = await db.query<{ id: string }>("SELECT id FROM users WHERE email = $1 FOR UPDATE", [data.email]);
        const id = rows[0]?.id;
        if (!id) return null;
        const ok = await consumeCode(db, { secret: config.JWT_SECRET, userId: id, purpose: "reset_password", code: data.code });
        if (!ok) return null;
        // Reading the email proves the address too.
        await db.query(
          `UPDATE users SET password_hash = $2, email_verified_at = COALESCE(email_verified_at, now()), updated_at = now() WHERE id = $1`,
          [id, passwordHash],
        );
        return getUser(db, id);
      });
      if (!row) fail(400, "invalid_code", "That code is wrong or has expired. Ask for a new one.");
      return { user: toUser(row), token: startSession(reply, row), emailVerificationRequired: required };
    });

    app.post("/auth/logout", async (_req, reply) => {
      clearSessionCookie(reply, { name: config.COOKIE_NAME, secure: config.isProduction });
      return reply.status(204).send();
    });
  };
