import { randomUUID } from "node:crypto";
import Fastify, { type FastifyError, type FastifyInstance, type FastifyServerOptions } from "fastify";
import cookie from "@fastify/cookie";
import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import rateLimit from "@fastify/rate-limit";
import type { Config } from "./config.js";
import type { Pool } from "./db/pool.js";
import { createTokenService, tokenFrom, type TokenService } from "./lib/auth.js";
import { HttpError } from "./lib/errors.js";
import { createMailer, type Mailer } from "./lib/mailer.js";
import { buildInfo, httpRequestDuration } from "./lib/metrics.js";
import { isUuid } from "./lib/errors.js";
import { createStorage, type StorageDriver } from "./storage/index.js";
import { adminRoutes } from "./routes/admin.js";
import { authRoutes } from "./routes/auth.js";
import { healthRoutes } from "./routes/health.js";
import { impactRoutes } from "./routes/impact.js";
import { listingRoutes } from "./routes/listings.js";
import { meRoutes } from "./routes/me.js";
import { requestRoutes } from "./routes/requests.js";
import { uploadRoutes } from "./routes/uploads.js";
import type { Role } from "@saveaahar/shared";

export interface Deps {
  config: Config;
  pool: Pool;
  storage: StorageDriver;
  tokens: TokenService;
  /** Sends sign-up and password-reset codes. Null when no mail service is set up. */
  mailer: Mailer | null;
  /**
   * True when a mail service is set up: new accounts must then confirm their email with a code
   * before they can post, claim or ask for food. Without one the check is off, so nobody is locked out.
   */
  emailVerificationRequired: boolean;
  /** Flipped by the server on SIGTERM so /readyz fails while connections drain. */
  state: { shuttingDown: boolean };
}

export interface BuildAppOptions {
  config: Config;
  pool: Pool;
  storage?: StorageDriver;
  /** Override the mail service (tests). Undefined means "build one from config". */
  mailer?: Mailer | null;
  logger?: FastifyServerOptions["logger"];
}

/** Log options: pino with request ids; secrets never reach the logs. */
export function loggerOptions(config: Config): FastifyServerOptions["logger"] {
  return {
    level: config.LOG_LEVEL,
    redact: {
      paths: [
        "req.headers.authorization",
        "req.headers.cookie",
        'res.headers["set-cookie"]',
        "password",
        "*.password",
        "body.password",
        "req.body.password",
        "token",
        "*.token",
      ],
      censor: "[redacted]",
    },
    serializers: {
      req(req) {
        return {
          method: req.method,
          url: req.url,
          remoteAddress: req.ip,
          headers: req.headers,
        };
      },
    },
  };
}

export async function buildApp(opts: BuildAppOptions): Promise<FastifyInstance> {
  const { config, pool } = opts;
  const deps: Deps = {
    config,
    pool,
    storage: opts.storage ?? createStorage(config),
    tokens: createTokenService(config.JWT_SECRET, config.JWT_TTL),
    mailer: opts.mailer !== undefined ? opts.mailer : createMailer(config),
    emailVerificationRequired: false,
    state: { shuttingDown: false },
  };
  deps.emailVerificationRequired = deps.mailer !== null;

  const app = Fastify({
    logger: opts.logger ?? loggerOptions(config),
    trustProxy: config.TRUST_PROXY,
    requestIdHeader: "x-request-id",
    genReqId: () => randomUUID(),
    bodyLimit: 1024 * 1024,
  });
  app.decorate("deps", deps);

  await app.register(helmet, {
    contentSecurityPolicy: { directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] } },
    // Photos under /uploads are loaded by the web app, which may live on another origin.
    crossOriginResourcePolicy: { policy: "cross-origin" },
  });
  const origins = config.CORS_ORIGIN?.split(",").map((o) => o.trim()).filter(Boolean) ?? [];
  await app.register(cors, {
    origin: origins.length === 0 ? false : origins.length === 1 ? origins[0] : origins,
    credentials: true,
    methods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
  });
  await app.register(cookie);
  await app.register(rateLimit, {
    global: true,
    max: config.RATE_LIMIT_MAX,
    timeWindow: "1 minute",
    allowList: (req) => req.url === "/healthz" || req.url === "/readyz" || req.url === "/metrics" || req.url === "/version",
    errorResponseBuilder: (_req, ctx) =>
      new HttpError(ctx.statusCode, "rate_limited", `Too many requests. Try again in ${ctx.after}.`),
  });

  app.decorateRequest("session", null);
  // Resolve the session from the Bearer header or cookie. The role is re-read from the database
  // so a deleted account or a changed role takes effect immediately, not when the JWT expires.
  app.addHook("onRequest", async (req) => {
    if (!req.url.startsWith("/api/") && !req.url.startsWith("/uploads")) return;
    const token = tokenFrom(req, config.COOKIE_NAME);
    if (!token) return;
    const claims = deps.tokens.verify(token);
    if (!claims || !isUuid(claims.id)) return;
    const { rows } = await pool.query<{ id: string; role: Role; email_verified: boolean }>(
      "SELECT id, role, email_verified_at IS NOT NULL AS email_verified FROM users WHERE id = $1",
      [claims.id],
    );
    const row = rows[0];
    req.session = row ? { id: row.id, role: row.role, emailVerified: row.email_verified } : null;
  });

  // Until a new account types the code we emailed, it can read but not change anything, apart
  // from the auth routes (to confirm, resend or sign out) and its own profile and notifications.
  app.addHook("onRequest", async (req) => {
    if (!deps.emailVerificationRequired || !req.session || req.session.emailVerified) return;
    if (req.method === "GET" || req.method === "HEAD" || req.method === "OPTIONS") return;
    const path = req.url.split("?")[0]!;
    if (!path.startsWith("/api/") && !path.startsWith("/uploads")) return;
    if (path.startsWith("/api/v1/auth/") || path === "/api/v1/me" || path === "/api/v1/me/notifications/read") return;
    throw new HttpError(403, "email_unverified", "Confirm your email first: enter the code we sent you");
  });

  app.addHook("onSend", async (req, reply) => {
    reply.header("x-request-id", req.id);
    reply.header("x-app-version", config.APP_VERSION);
  });

  // Demo-only fault injection (FAULT_ERROR_RATE, FAULT_LATENCY_MS). Probes, metrics and /version are
  // never affected, so a faulty pod still looks alive and the failure shows up only in the SLO metrics.
  const faultsOn = config.FAULT_ERROR_RATE > 0 || config.FAULT_LATENCY_MS > 0;
  buildInfo.labels({ version: config.APP_VERSION, component: "api", fault_injection: String(faultsOn) }).set(1);
  if (faultsOn) {
    app.log.warn({ errorRate: config.FAULT_ERROR_RATE, latencyMs: config.FAULT_LATENCY_MS }, "demo fault injection is ON");
    app.addHook("onRequest", async (req) => {
      if (!req.url.startsWith("/api/")) return;
      if (config.FAULT_LATENCY_MS > 0) await new Promise((r) => setTimeout(r, config.FAULT_LATENCY_MS));
      if (Math.random() < config.FAULT_ERROR_RATE) throw new HttpError(503, "injected_fault", "Demo fault injection is on for this version");
    });
  }

  app.addHook("onResponse", async (req, reply) => {
    const route = req.routeOptions.url ?? "unmatched";
    httpRequestDuration.observe({ method: req.method, route, status_code: String(reply.statusCode) }, reply.elapsedTime / 1000);
  });

  app.setErrorHandler((err: FastifyError | HttpError, req, reply) => {
    if (err instanceof HttpError) {
      if (err.statusCode >= 500) req.log.error({ err }, err.message);
      return reply.status(err.statusCode).send({
        error: err.code,
        message: err.message,
        ...(err.details !== undefined ? { details: err.details } : {}),
      });
    }
    const status = err.statusCode ?? 500;
    switch (err.code) {
      case "FST_ERR_CTP_BODY_TOO_LARGE":
        return reply.status(413).send({
          error: "too_large",
          message: req.url.startsWith("/api/v1/uploads") ? "Photos can be up to 5 MB" : "Request body is too large",
        });
      case "FST_ERR_CTP_INVALID_MEDIA_TYPE":
        return reply.status(415).send({
          error: "unsupported_type",
          message: req.url.startsWith("/api/v1/uploads") ? "Use a JPEG, PNG or WebP photo" : "Send JSON (Content-Type: application/json)",
        });
      case "FST_ERR_CTP_INVALID_JSON_BODY":
      case "FST_ERR_CTP_EMPTY_JSON_BODY":
        return reply.status(400).send({ error: "invalid_json", message: "The request body is not valid JSON" });
    }
    if (status >= 400 && status < 500) {
      return reply.status(status).send({ error: "bad_request", message: err.message });
    }
    req.log.error({ err }, "unhandled error");
    return reply.status(500).send({ error: "internal_error", message: "Something went wrong. Please try again." });
  });

  app.setNotFoundHandler((_req, reply) => reply.status(404).send({ error: "not_found", message: "Route not found" }));

  await app.register(healthRoutes(deps));
  await app.register(uploadRoutes(deps));
  await app.register(
    async (api) => {
      await api.register(authRoutes(deps));
      await api.register(meRoutes(deps));
      await api.register(listingRoutes(deps));
      await api.register(requestRoutes(deps));
      await api.register(adminRoutes(deps));
      await api.register(impactRoutes(deps));
    },
    { prefix: "/api/v1" },
  );

  return app;
}

declare module "fastify" {
  interface FastifyInstance {
    deps: Deps;
  }
}
