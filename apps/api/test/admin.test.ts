import { Verification } from "@saveaahar/shared";
import { describe, expect, it } from "vitest";
import { DEMO, call, login, signup, useApp } from "./helpers.js";

const ctx = useApp();

describe("verification", () => {
  it("lets an NGO request verification and an admin approve it", async () => {
    const { token } = await signup(ctx.app, "ngo", { orgName: "Helping Hands Trust" });
    const requested = await call(ctx.app, "POST", "/api/v1/me/verification", {
      token,
      body: { registrationNumber: "UP/2024/0001", website: "https://helpinghands.example.org" },
    });
    expect(requested.statusCode).toBe(201);
    const v = requested.json().verification;
    expect(Verification.parse(v)).toBeTruthy();
    expect(v).toMatchObject({ status: "pending", fssaiNumber: null, note: "", user: { role: "ngo", orgName: "Helping Hands Trust" } });
    expect((await call(ctx.app, "GET", "/api/v1/me", { token })).json().user.verificationStatus).toBe("pending");

    // Asking again replaces the pending request.
    const again = await call(ctx.app, "POST", "/api/v1/me/verification", { token, body: { registrationNumber: "UP/2024/0002" } });
    const admin = await login(ctx.app, DEMO.admin);
    const list = (await call(ctx.app, "GET", "/api/v1/admin/verifications", { token: admin })).json().verifications as Verification[];
    expect(list.map((x) => x.id)).toEqual([again.json().verification.id, expect.any(String), expect.any(String)]);
    expect(list.map((x) => x.status)).toEqual(["pending", "pending", "pending"]);

    const decided = await call(ctx.app, "POST", `/api/v1/admin/verifications/${again.json().verification.id}`, { token: admin, body: { approve: true } });
    expect(decided.statusCode).toBe(200);
    expect(decided.json().verification.status).toBe("approved");
    const me = (await call(ctx.app, "GET", "/api/v1/me", { token })).json().user;
    expect(me).toMatchObject({ verified: true, verificationStatus: "approved" });
    const notes = (await call(ctx.app, "GET", "/api/v1/me/notifications", { token })).json();
    expect(notes).toMatchObject({ unread: 1, notifications: [{ kind: "verification", title: "You're verified", link: "/profile" }] });

    const twice = await call(ctx.app, "POST", `/api/v1/admin/verifications/${again.json().verification.id}`, { token: admin, body: { approve: false } });
    expect(twice.statusCode).toBe(409);
    expect(twice.json().error).toBe("already_decided");
    const already = await call(ctx.app, "POST", "/api/v1/me/verification", { token, body: { registrationNumber: "UP/2024/0003" } });
    expect(already.statusCode).toBe(409);
    expect(already.json().error).toBe("already_verified");

    // Marking notifications read.
    expect((await call(ctx.app, "POST", "/api/v1/me/notifications/read", { token })).statusCode).toBe(204);
    expect((await call(ctx.app, "GET", "/api/v1/me/notifications", { token })).json().unread).toBe(0);
  });

  it("records a rejection", async () => {
    const admin = await login(ctx.app, DEMO.admin);
    const list = (await call(ctx.app, "GET", "/api/v1/admin/verifications", { token: admin })).json().verifications as Verification[];
    const shelter = list.find((v) => v.user.name === "Kavita Singh")!;
    const res = await call(ctx.app, "POST", `/api/v1/admin/verifications/${shelter.id}`, { token: admin, body: { approve: false } });
    expect(res.json().verification.status).toBe("rejected");
    const me = (await call(ctx.app, "GET", "/api/v1/me", { token: await login(ctx.app, DEMO.shelter) })).json().user;
    expect(me).toMatchObject({ verified: false, verificationStatus: "rejected" });
  });

  it("is admin-only and validated", async () => {
    const ngo = await login(ctx.app, DEMO.shelter);
    expect((await call(ctx.app, "GET", "/api/v1/admin/verifications", { token: ngo })).statusCode).toBe(403);
    expect((await call(ctx.app, "GET", "/api/v1/admin/verifications")).statusCode).toBe(401);
    const admin = await login(ctx.app, DEMO.admin);
    expect((await call(ctx.app, "POST", "/api/v1/admin/verifications/nope", { token: admin, body: { approve: true } })).statusCode).toBe(404);
    expect((await call(ctx.app, "POST", "/api/v1/admin/verifications/nope", { token: admin, body: { approve: "yes" } })).statusCode).toBe(400);
    const vol = await login(ctx.app, DEMO.volunteer);
    expect((await call(ctx.app, "POST", "/api/v1/me/verification", { token: vol, body: { registrationNumber: "X-123" } })).statusCode).toBe(403);
    const bad = await call(ctx.app, "POST", "/api/v1/me/verification", { token: ngo, body: { registrationNumber: "X-123", fssaiNumber: "123" } });
    expect(bad.json().details.issues[0]).toMatchObject({ path: "fssaiNumber", message: "FSSAI numbers have 14 digits" });
  });
});
