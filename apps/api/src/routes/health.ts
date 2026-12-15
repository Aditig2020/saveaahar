import type { FastifyPluginAsync } from "fastify";
import type { Deps } from "../app.js";
import { registry } from "../lib/metrics.js";

/** Probes and metrics live outside /api/v1 and are never rate limited. */
export const healthRoutes =
  (deps: Deps): FastifyPluginAsync =>
  async (app) => {
    const noLimit = { config: { rateLimit: false } } as const;

    // Liveness: the process is up and the event loop answers. Never touches the database,
    // so a database outage does not get every pod restarted.
    app.get("/healthz", { ...noLimit, logLevel: "warn" }, async () => ({ status: "ok" }));

    // Readiness: can this pod serve traffic right now?
    app.get("/readyz", { ...noLimit, logLevel: "warn" }, async (req, reply) => {
      if (deps.state.shuttingDown) return reply.status(503).send({ status: "shutting_down" });
      try {
        await withTimeout(deps.pool.query("SELECT 1"), 2000);
        return { status: "ready" };
      } catch (err) {
        req.log.warn({ err }, "readiness check failed: database unreachable");
        return reply.status(503).send({ status: "not_ready", reason: "database_unreachable" });
      }
    });

    app.get("/version", { ...noLimit, logLevel: "warn" }, async () => ({
      version: deps.config.APP_VERSION,
      pod: process.env.HOSTNAME ?? "local",
      faultInjection: deps.config.FAULT_ERROR_RATE > 0 || deps.config.FAULT_LATENCY_MS > 0,
    }));

    app.get("/metrics", { ...noLimit, logLevel: "warn" }, async (_req, reply) => {
      reply.header("content-type", registry.contentType);
      return registry.metrics();
    });
  };

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`timed out after ${ms} ms`)), ms);
  });
  return Promise.race([p, timeout]).finally(() => clearTimeout(timer));
}
