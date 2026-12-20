import { describe, expect, it } from "vitest";
import { call, listingInput, signup, useApp } from "./helpers.js";

// No mail service set up (as on a server without SMTP settings): nothing changes for people.
const ctx = useApp({ mailer: null });

describe("without a mail service", () => {
  it("doesn't ask new accounts for a code", async () => {
    const res = await call(ctx.app, "POST", "/api/v1/auth/signup", {
      body: { name: "Asha Test", email: `off-${Date.now()}@example.test`, password: "longenough1", role: "donor", city: "Aligarh" },
    });
    expect(res.json()).toMatchObject({ emailVerificationRequired: false, user: { emailVerified: false } });
    const posted = await call(ctx.app, "POST", "/api/v1/listings", { token: res.json().token, body: listingInput() });
    expect(posted.statusCode).toBe(201);
  });

  it("says forgot password is unavailable", async () => {
    const res = await call(ctx.app, "POST", "/api/v1/auth/password/forgot", { body: { email: "a@example.test" } });
    expect(res.statusCode).toBe(503);
    expect(res.json().error).toBe("email_unavailable");
  });

  it("can't send a code", async () => {
    const { token } = await signup(ctx.app, "volunteer");
    const res = await call(ctx.app, "POST", "/api/v1/auth/email/send-code", { token });
    expect(res.statusCode).toBe(503);
  });
});
