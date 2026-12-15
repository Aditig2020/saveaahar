import { randomBytes } from "node:crypto";
import type { FastifyPluginAsync } from "fastify";
import type { Deps } from "../app.js";
import { requireUser } from "../lib/auth.js";
import { fail } from "../lib/errors.js";
import { LocalStorage } from "../storage/local.js";

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

const TYPES = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
} as const;
type ImageType = keyof typeof TYPES;

const EXT_TYPES: Record<string, ImageType> = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" };

/** Identify an image by its first bytes. The Content-Type header alone proves nothing. */
export function sniffImage(buf: Buffer): ImageType | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  if (buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (buf.length >= 12 && buf.toString("latin1", 0, 4) === "RIFF" && buf.toString("latin1", 8, 12) === "WEBP") return "image/webp";
  return null;
}

/**
 * POST /api/v1/uploads takes the raw image as the request body (no multipart), which keeps the
 * client simple and lets Fastify enforce the 5 MB limit before the body is buffered.
 * GET /uploads/<key> serves files when the local storage driver is used.
 */
export const uploadRoutes =
  (deps: Deps): FastifyPluginAsync =>
  async (app) => {
    // Image parsers exist only inside this plugin, so no other route accepts image bodies.
    app.addContentTypeParser(Object.keys(TYPES), { parseAs: "buffer", bodyLimit: MAX_UPLOAD_BYTES }, (_req, body, done) =>
      done(null, body),
    );

    app.post(
      "/api/v1/uploads",
      {
        bodyLimit: MAX_UPLOAD_BYTES,
        // Sign-in is checked before the body is read, so anonymous clients can't make us buffer 5 MB.
        onRequest: async (req) => {
          requireUser(req);
        },
      },
      async (req, reply) => {
        const declared = (req.headers["content-type"] ?? "").split(";")[0]!.trim().toLowerCase() as ImageType;
        const body = req.body;
        if (!Buffer.isBuffer(body)) fail(415, "unsupported_type", "Use a JPEG, PNG or WebP photo");
        if (body.length === 0) fail(400, "empty_body", "Send the photo as the request body");
        const actual = sniffImage(body);
        if (!actual || actual !== declared) fail(415, "unsupported_type", "Use a JPEG, PNG or WebP photo");
        const key = `${randomBytes(16).toString("base64url")}.${TYPES[actual]}`;
        const path = await deps.storage.put(key, body, actual);
        req.log.info({ key, bytes: body.length, type: actual, driver: deps.storage.kind }, "photo uploaded");
        return reply.status(201).send({ path });
      },
    );

    app.get<{ Params: { key: string } }>("/uploads/:key", async (req, reply) => {
      const key = req.params.key;
      if (!deps.storage.get || !LocalStorage.isSafeKey(key)) fail(404, "not_found", "File not found");
      const file = await deps.storage.get(key);
      if (!file) fail(404, "not_found", "File not found");
      const ext = key.split(".").pop() ?? "";
      return reply
        .header("content-type", EXT_TYPES[ext] ?? "application/octet-stream")
        .header("cache-control", "public, max-age=31536000, immutable")
        .send(file);
    });
  };
