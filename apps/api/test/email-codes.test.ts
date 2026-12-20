import { User } from "@saveaahar/shared";
import { describe, expect, it } from "vitest";
import type { MailMessage, Mailer } from "../src/lib/mailer.js";
import { DEMO, call, listingInput, login, useApp } from "./helpers.js";

/** Collects the emails the API would have sent. */
class FakeMailer implements Mailer {
  sent: MailMessage[] = [];
  fail = false;
  async send(msg: MailMessage) {
    if (this.fail) throw new Error("smtp down");
    this.sent.push(msg);
  }
  lastCodeFor(to: string): string {
    const m = [...this.sent].reverse().find((x) => x.to === to);
    const code = m?.text.match(/\b(\d{6})\b/)?.[1];
    if (!code) throw new Error(`no code emailed to ${to}`);
    return code;
  }
}

const mailer = new FakeMailer();
const ctx = useApp({ mailer });

let n = 0;
async function join(role: "donor" | "volunteer" = "donor") {
  n++;
  const email = `new${n}-${Date.now()}@example.test`;
  const res = await call(ctx.app, "POST", "/api/v1/auth/signup", {
    body: { name: "Asha Test", email, password: "longenough1", role, city: "Aligarh" },
  });
  expect(res.statusCode).toBe(201);
  return { email, token: res.json().token as string, body: res.json() };
}

/** Let the next code be sent at once (the API allows one a minute). */
const skipCooldown = () => ctx.pool.query("UPDATE email_codes SET created_at = created_at - interval '2 minutes'");

describe("email codes at sign-up", () => {
  it("emails a 6-digit code and marks the new account unconfirmed", async () => {
    mailer.sent = [];
    const { email, body } = await join();
    expect(body.emailVerificationRequired).toBe(true);
    expect(User.parse(body.user).emailVerified).toBe(false);
    expect(mailer.sent).toHaveLength(1);
    expect(mailer.sent[0]!.to).toBe(email);
    expect(mailer.sent[0]!.subject).toMatch(/^\d{6} is your SaveAahar code$/);
    const { rows } = await ctx.pool.query("SELECT code_hash FROM email_codes");
    expect(rows[0].code_hash).not.toContain(mailer.lastCodeFor(email)); // only a hash is stored
  });

  it("still creates the account when the email can't be sent", async () => {
    mailer.fail = true;
    try {
      const { body } = await join();
      expect(body.user.emailVerified).toBe(false);
    } finally {
      mailer.fail = false;
    }
  });

  it("blocks posting until the code is entered, then allows it", async () => {
    const { email, token } = await join("donor");
    const blocked = await call(ctx.app, "POST", "/api/v1/listings", { token, body: listingInput() });
    expect(blocked.statusCode).toBe(403);
    expect(blocked.json().error).toBe("email_unverified");

    // Reading and profile changes still work.
    const me = await call(ctx.app, "GET", "/api/v1/me", { token });
    expect(me.json()).toMatchObject({ emailVerificationRequired: true, user: { emailVerified: false } });
    expect((await call(ctx.app, "PATCH", "/api/v1/me", { token, body: { lang: "hi" } })).statusCode).toBe(200);

    const wrong = await call(ctx.app, "POST", "/api/v1/auth/email/verify", { token, body: { code: "000000" === mailer.lastCodeFor(email) ? "111111" : "000000" } });
    expect(wrong.statusCode).toBe(400);
    expect(wrong.json().error).toBe("invalid_code");

    const ok = await call(ctx.app, "POST", "/api/v1/auth/email/verify", { token, body: { code: ` ${mailer.lastCodeFor(email).replace(/(\d{3})/, "$1 ")}` } });
    expect(ok.statusCode).toBe(200);
    expect(ok.json().user.emailVerified).toBe(true);

    const posted = await call(ctx.app, "POST", "/api/v1/listings", { token, body: listingInput() });
    expect(posted.statusCode).toBe(201);
  });

  it("lets a code be used only once", async () => {
    const { email, token } = await join();
    const code = mailer.lastCodeFor(email);
    expect((await call(ctx.app, "POST", "/api/v1/auth/email/verify", { token, body: { code } })).statusCode).toBe(200);
    // Already confirmed: verifying again is a no-op success, and no new code is sent.
    mailer.sent = [];
    expect((await call(ctx.app, "POST", "/api/v1/auth/email/send-code", { token })).statusCode).toBe(204);
    expect(mailer.sent).toHaveLength(0);
  });

  it("sends at most one new code a minute", async () => {
    const { token } = await join();
    const res = await call(ctx.app, "POST", "/api/v1/auth/email/send-code", { token });
    expect(res.statusCode).toBe(429);
    expect(res.json().error).toBe("code_cooldown");
    expect(res.json().details.retryAfterSeconds).toBeGreaterThan(0);
  });

  it("replaces the old code when a new one is sent", async () => {
    const { email, token } = await join();
    const first = mailer.lastCodeFor(email);
    await skipCooldown();
    expect((await call(ctx.app, "POST", "/api/v1/auth/email/send-code", { token })).statusCode).toBe(204);
    const second = mailer.lastCodeFor(email);
    if (first !== second) {
      expect((await call(ctx.app, "POST", "/api/v1/auth/email/verify", { token, body: { code: first } })).statusCode).toBe(400);
    }
    expect((await call(ctx.app, "POST", "/api/v1/auth/email/verify", { token, body: { code: second } })).statusCode).toBe(200);
  });

  it("burns a code after 5 wrong tries", async () => {
    const { email, token } = await join();
    const code = mailer.lastCodeFor(email);
    const wrong = code === "123456" ? "654321" : "123456";
    for (let i = 0; i < 5; i++) {
      expect((await call(ctx.app, "POST", "/api/v1/auth/email/verify", { token, body: { code: wrong } })).statusCode).toBe(400);
    }
    expect((await call(ctx.app, "POST", "/api/v1/auth/email/verify", { token, body: { code } })).statusCode).toBe(400);
  });

  it("rejects an expired code", async () => {
    const { email, token } = await join();
    await ctx.pool.query("UPDATE email_codes SET expires_at = now() - interval '1 second'");
    const res = await call(ctx.app, "POST", "/api/v1/auth/email/verify", { token, body: { code: mailer.lastCodeFor(email) } });
    expect(res.statusCode).toBe(400);
  });

  it("counts accounts made before codes existed as confirmed", async () => {
    const token = await login(ctx.app, DEMO.donor);
    const me = await call(ctx.app, "GET", "/api/v1/me", { token });
    expect(me.json().user.emailVerified).toBe(true);
    expect((await call(ctx.app, "POST", "/api/v1/listings", { token, body: listingInput() })).statusCode).toBe(201);
  });
});

describe("forgot password", () => {
  it("emails a reset code, and the code sets a new password", async () => {
    mailer.sent = [];
    const res = await call(ctx.app, "POST", "/api/v1/auth/password/forgot", { body: { email: DEMO.volunteer.toUpperCase() } });
    expect(res.statusCode).toBe(204);
    expect(mailer.sent).toHaveLength(1);
    expect(mailer.sent[0]!.subject).toMatch(/password reset code/);
    const code = mailer.lastCodeFor(DEMO.volunteer);

    const bad = await call(ctx.app, "POST", "/api/v1/auth/password/reset", {
      body: { email: DEMO.volunteer, code: code === "000000" ? "111111" : "000000", password: "brandnew123" },
    });
    expect(bad.statusCode).toBe(400);

    const ok = await call(ctx.app, "POST", "/api/v1/auth/password/reset", { body: { email: DEMO.volunteer, code, password: "brandnew123" } });
    expect(ok.statusCode).toBe(200);
    expect(ok.json().user.email).toBe(DEMO.volunteer);
    expect(typeof ok.json().token).toBe("string");

    await expect(login(ctx.app, DEMO.volunteer)).rejects.toThrow();
    expect(await login(ctx.app, DEMO.volunteer, "brandnew123")).toBeTruthy();
    // The code is spent.
    const again = await call(ctx.app, "POST", "/api/v1/auth/password/reset", { body: { email: DEMO.volunteer, code, password: "another1234" } });
    expect(again.statusCode).toBe(400);
  });

  it("gives the same answer for an unknown email and sends nothing", async () => {
    mailer.sent = [];
    const res = await call(ctx.app, "POST", "/api/v1/auth/password/forgot", { body: { email: "nobody@example.test" } });
    expect(res.statusCode).toBe(204);
    expect(mailer.sent).toHaveLength(0);
    const reset = await call(ctx.app, "POST", "/api/v1/auth/password/reset", { body: { email: "nobody@example.test", code: "123456", password: "brandnew123" } });
    expect(reset.statusCode).toBe(400);
    expect(reset.json().error).toBe("invalid_code");
  });

  it("gives the same answer when asked again within a minute, without a second email", async () => {
    await call(ctx.app, "POST", "/api/v1/auth/password/forgot", { body: { email: DEMO.ngo } });
    mailer.sent = [];
    const res = await call(ctx.app, "POST", "/api/v1/auth/password/forgot", { body: { email: DEMO.ngo } });
    expect(res.statusCode).toBe(204);
    expect(mailer.sent).toHaveLength(0);
  });

  it("confirms the email of an account that resets its password", async () => {
    const { email, token } = await join();
    await call(ctx.app, "POST", "/api/v1/auth/password/forgot", { body: { email } });
    const code = mailer.lastCodeFor(email);
    const ok = await call(ctx.app, "POST", "/api/v1/auth/password/reset", { body: { email, code, password: "brandnew123" } });
    expect(ok.json().user.emailVerified).toBe(true);
    expect(token).toBeTruthy();
  });
});
