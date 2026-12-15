import { User } from "@saveaahar/shared";
import { describe, expect, it } from "vitest";
import { DEMO, call, login, useApp } from "./helpers.js";

const ctx = useApp();

const newUser = (over: Record<string, unknown> = {}) => ({
  name: "Priya Test",
  email: "Priya.Test@Example.org",
  password: "supersecret1",
  role: "volunteer",
  city: "Aligarh",
  ...over,
});

function sessionCookie(setCookie: string | string[] | undefined): string {
  const list = Array.isArray(setCookie) ? setCookie : setCookie ? [setCookie] : [];
  const c = list.find((x) => x.startsWith("saveaahar_session="));
  if (!c) throw new Error("no session cookie set");
  return c;
}

describe("auth", () => {
  it("signs up, sets an httpOnly SameSite=Lax cookie and returns {user, token}", async () => {
    const res = await call(ctx.app, "POST", "/api/v1/auth/signup", { body: newUser() });
    expect(res.statusCode).toBe(201);
    const body = res.json();
    expect(typeof body.token).toBe("string");
    expect(User.parse(body.user)).toBeTruthy();
    expect(body.user).toMatchObject({ email: "priya.test@example.org", role: "volunteer", verified: false, verificationStatus: "none", donorKind: null });
    expect(body.user).not.toHaveProperty("password_hash");
    const cookie = sessionCookie(res.headers["set-cookie"]);
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);
    expect(cookie).not.toMatch(/Secure/i); // only in production
  });

  it("defaults a donor's donorKind to other", async () => {
    const res = await call(ctx.app, "POST", "/api/v1/auth/signup", { body: newUser({ role: "donor", email: "d@example.org" }) });
    expect(res.json().user.donorKind).toBe("other");
  });

  it("rejects a duplicate email (case-insensitive) with 409 email_taken", async () => {
    await call(ctx.app, "POST", "/api/v1/auth/signup", { body: newUser() });
    const res = await call(ctx.app, "POST", "/api/v1/auth/signup", { body: newUser({ email: "PRIYA.TEST@example.org" }) });
    expect(res.statusCode).toBe(409);
    expect(res.json()).toEqual({ error: "email_taken", message: "An account with this email already exists" });
  });

  it("cannot sign up as admin", async () => {
    const res = await call(ctx.app, "POST", "/api/v1/auth/signup", { body: newUser({ role: "admin" }) });
    expect(res.statusCode).toBe(400);
    expect(res.json().details.issues[0].path).toBe("role");
  });

  it("returns the contract's validation error shape", async () => {
    const res = await call(ctx.app, "POST", "/api/v1/auth/signup", {
      body: newUser({ email: "not-an-email", password: "short", location: undefined }),
    });
    expect(res.statusCode).toBe(400);
    const body = res.json();
    expect(body.error).toBe("validation_error");
    expect(typeof body.message).toBe("string");
    const paths = body.details.issues.map((i: { path: string }) => i.path).sort();
    expect(paths).toEqual(["email", "password"]);
    for (const issue of body.details.issues) {
      expect(Object.keys(issue).sort()).toEqual(["code", "message", "path"]);
    }
    expect(body.details.issues.find((i: { path: string }) => i.path === "password").message).toBe("Use at least 8 characters");
  });

  it("joins nested zod paths with dots", async () => {
    const token = await login(ctx.app, DEMO.donor);
    const res = await call(ctx.app, "POST", "/api/v1/listings", { token, body: { location: { address: "x", lat: 200, lng: 0 } } });
    expect(res.statusCode).toBe(400);
    const paths = res.json().details.issues.map((i: { path: string }) => i.path);
    expect(paths).toContain("location.lat");
    expect(paths).toContain("location.address");
  });

  it("logs in, then /me works with the cookie and with a Bearer token", async () => {
    const res = await call(ctx.app, "POST", "/api/v1/auth/login", { body: { email: "DONOR@demo.saveaahar.in", password: "password123" } });
    expect(res.statusCode).toBe(200);
    const { token, user } = res.json();
    expect(user).toMatchObject({ role: "donor", verified: true, verificationStatus: "approved", phone: "+91 98765 43210" });

    const cookie = sessionCookie(res.headers["set-cookie"]).split(";")[0]!;
    const viaCookie = await call(ctx.app, "GET", "/api/v1/me", { cookie });
    expect(viaCookie.statusCode).toBe(200);
    expect(viaCookie.json().user.email).toBe(DEMO.donor);

    const viaBearer = await call(ctx.app, "GET", "/api/v1/me", { token });
    expect(viaBearer.statusCode).toBe(200);
    expect(viaBearer.json().user.id).toBe(user.id);
  });

  it("rejects a wrong password and unknown emails the same way", async () => {
    const wrong = await call(ctx.app, "POST", "/api/v1/auth/login", { body: { email: DEMO.donor, password: "nope-nope" } });
    const unknown = await call(ctx.app, "POST", "/api/v1/auth/login", { body: { email: "ghost@example.org", password: "nope-nope" } });
    for (const res of [wrong, unknown]) {
      expect(res.statusCode).toBe(401);
      expect(res.json()).toEqual({ error: "invalid_credentials", message: "Email or password is wrong" });
    }
  });

  it("returns 401 without a session, with a bad token, and for a deleted user", async () => {
    expect((await call(ctx.app, "GET", "/api/v1/me")).statusCode).toBe(401);
    const bad = await call(ctx.app, "GET", "/api/v1/me", { token: "not.a.jwt" });
    expect(bad.statusCode).toBe(401);
    expect(bad.json()).toEqual({ error: "unauthorized", message: "Please sign in" });

    const token = await login(ctx.app, DEMO.volunteer2);
    await ctx.pool.query("DELETE FROM users WHERE email = $1", [DEMO.volunteer2]);
    expect((await call(ctx.app, "GET", "/api/v1/me", { token })).statusCode).toBe(401);
  });

  it("logout clears the cookie", async () => {
    const res = await call(ctx.app, "POST", "/api/v1/auth/logout");
    expect(res.statusCode).toBe(204);
    const cleared = sessionCookie(res.headers["set-cookie"]);
    expect(cleared).toMatch(/^saveaahar_session=;/);
    expect(cleared).toMatch(/Expires=Thu, 01 Jan 1970|Max-Age=0/i);
  });

  it("updates the profile with PATCH /me and validates the home point", async () => {
    const token = await login(ctx.app, DEMO.volunteer);
    const res = await call(ctx.app, "PATCH", "/api/v1/me", { token, body: { name: "Aman V", notifyRadiusKm: 5, phone: null } });
    expect(res.statusCode).toBe(200);
    expect(res.json().user).toMatchObject({ name: "Aman V", notifyRadiusKm: 5, phone: null });
    const half = await call(ctx.app, "PATCH", "/api/v1/me", { token, body: { homeLat: null } });
    expect(half.statusCode).toBe(400);
    expect(half.json().details.issues[0].path).toBe("homeLat");
  });

  it("echoes a request id header and returns JSON 404 for unknown routes", async () => {
    const res = await call(ctx.app, "GET", "/api/v1/nope", { headers: { "x-request-id": "abc-123" } });
    expect(res.statusCode).toBe(404);
    expect(res.headers["x-request-id"]).toBe("abc-123");
    expect(res.json()).toEqual({ error: "not_found", message: "Route not found" });
  });

  it("returns 400 invalid_json for a malformed body", async () => {
    const res = await ctx.app.inject({ method: "POST", url: "/api/v1/auth/login", headers: { "content-type": "application/json" }, payload: "{nope" });
    expect(res.statusCode).toBe(400);
    expect(res.json().error).toBe("invalid_json");
  });
});

describe("auth rate limit", () => {
  const limited = useApp({ seed: false, config: { AUTH_RATE_LIMIT_MAX: "3" } });

  it("is stricter on /auth/*", async () => {
    const codes: number[] = [];
    for (let i = 0; i < 5; i++) {
      const res = await call(limited.app, "POST", "/api/v1/auth/login", { body: { email: "x@example.org", password: "whatever1" } });
      codes.push(res.statusCode);
      if (res.statusCode === 429) expect(res.json().error).toBe("rate_limited");
    }
    expect(codes).toEqual([401, 401, 401, 429, 429]);
    // Other routes still answer.
    expect((await call(limited.app, "GET", "/api/v1/impact")).statusCode).toBe(200);
  });
});
