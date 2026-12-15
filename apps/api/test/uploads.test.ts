import { describe, expect, it } from "vitest";
import { DEMO, login, useApp } from "./helpers.js";

const ctx = useApp();

const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(64, 1)]);
const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(64, 2)]);
const WEBP = Buffer.concat([Buffer.from("RIFF"), Buffer.alloc(4), Buffer.from("WEBP"), Buffer.alloc(32, 3)]);

async function upload(body: Buffer, contentType: string, token?: string) {
  return ctx.app.inject({
    method: "POST",
    url: "/api/v1/uploads",
    headers: { "content-type": contentType, ...(token ? { authorization: `Bearer ${token}` } : {}) },
    payload: body,
  });
}

describe("photo uploads", () => {
  it("stores a JPEG, PNG or WebP and serves it back from /uploads", async () => {
    const token = await login(ctx.app, DEMO.donor);
    for (const [buf, type, ext] of [[JPEG, "image/jpeg", "jpg"], [PNG, "image/png", "png"], [WEBP, "image/webp", "webp"]] as const) {
      const res = await upload(buf, type, token);
      expect(res.statusCode).toBe(201);
      const { path } = res.json();
      expect(path).toMatch(new RegExp(`^/uploads/[A-Za-z0-9_-]{22}\\.${ext}$`));
      const back = await ctx.app.inject({ method: "GET", url: path });
      expect(back.statusCode).toBe(200);
      expect(back.headers["content-type"]).toBe(type);
      expect(back.rawPayload.equals(buf)).toBe(true);
    }
  });

  it("checks the magic bytes, not just the content type", async () => {
    const token = await login(ctx.app, DEMO.donor);
    const fake = await upload(Buffer.from("<svg onload=alert(1)></svg>".padEnd(64, " ")), "image/png", token);
    expect(fake.statusCode).toBe(415);
    expect(fake.json()).toEqual({ error: "unsupported_type", message: "Use a JPEG, PNG or WebP photo" });
    const mismatch = await upload(PNG, "image/jpeg", token);
    expect(mismatch.statusCode).toBe(415);
    const gif = await upload(Buffer.from("GIF89a....."), "image/gif", token);
    expect(gif.statusCode).toBe(415);
    expect(gif.json().error).toBe("unsupported_type");
  });

  it("rejects photos over 5 MB with 413 too_large", async () => {
    const token = await login(ctx.app, DEMO.donor);
    const big = Buffer.concat([JPEG, Buffer.alloc(5 * 1024 * 1024)]);
    const res = await upload(big, "image/jpeg", token);
    expect(res.statusCode).toBe(413);
    expect(res.json()).toEqual({ error: "too_large", message: "Photos can be up to 5 MB" });
  });

  it("requires sign-in", async () => {
    const res = await upload(JPEG, "image/jpeg");
    expect(res.statusCode).toBe(401);
  });

  it("404s for unknown or unsafe file names", async () => {
    expect((await ctx.app.inject({ method: "GET", url: "/uploads/doesnotexist123.jpg" })).statusCode).toBe(404);
    expect((await ctx.app.inject({ method: "GET", url: "/uploads/..%2F..%2Fetc%2Fpasswd" })).statusCode).toBe(404);
  });
});
