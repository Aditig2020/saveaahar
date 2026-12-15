import http from "node:http";
import pino from "pino";
import { loadConfigOrExit } from "./config.js";
import { createPool } from "./db/pool.js";
import { buildInfo, registry, workerErrors, workerLastRun, workerRunDuration } from "./lib/metrics.js";
import { createChannels } from "./worker/channels.js";
import { runOnce } from "./worker/jobs.js";

/*
 * Worker process: `node dist/worker.js`. Same image and config as the API.
 * Every WORKER_INTERVAL_SECONDS it expires listings, releases stale claims, closes past requests
 * and drains the notification outbox (see worker/jobs.ts for the rules). Metrics and a health
 * check are served on WORKER_METRICS_PORT.
 */
const config = loadConfigOrExit();
buildInfo.labels({ version: config.APP_VERSION, component: "worker", fault_injection: "false" }).set(1);
const log = pino({ level: config.LOG_LEVEL, base: { service: "saveaahar-worker" } });
const pool = createPool({ connectionString: config.DATABASE_URL, max: 4, ssl: config.DATABASE_SSL, applicationName: "saveaahar-worker" });
pool.on("error", (err) => log.error({ err }, "idle database client error"));
const channels = createChannels(config);
log.info({ channels: Object.keys(channels), intervalSeconds: config.WORKER_INTERVAL_SECONDS }, "worker starting");

let lastRunMs = 0;
let stopping = false;
let timer: NodeJS.Timeout | undefined;
let current: Promise<void> | null = null;

async function tick() {
  const end = workerRunDuration.startTimer();
  const out = await runOnce(pool, channels, {
    claimTimeoutMinutes: config.CLAIM_TIMEOUT_MINUTES,
    drain: { batchSize: config.OUTBOX_BATCH_SIZE, maxAttempts: config.OUTBOX_MAX_ATTEMPTS, appBaseUrl: config.APP_BASE_URL },
    log,
    onStepError: (step) => workerErrors.inc({ step }),
  });
  end();
  lastRunMs = Date.now();
  workerLastRun.set(lastRunMs / 1000);
  log.info(out, "worker run complete");
}

function schedule(delayMs: number) {
  if (stopping) return;
  timer = setTimeout(() => {
    current = tick()
      .catch((err) => log.error({ err }, "worker run failed"))
      .finally(() => {
        current = null;
        schedule(config.WORKER_INTERVAL_SECONDS * 1000);
      });
  }, delayMs);
}

// Health: OK while the loop has completed a run within three intervals (or is just starting).
const startedAt = Date.now();
const server = http.createServer((req, res) => {
  if (req.url === "/metrics") {
    registry
      .metrics()
      .then((body) => {
        res.writeHead(200, { "content-type": registry.contentType });
        res.end(body);
      })
      .catch((err) => {
        res.writeHead(500).end(String(err));
      });
    return;
  }
  if (req.url === "/healthz") {
    const staleAfter = config.WORKER_INTERVAL_SECONDS * 3000 + 30_000;
    const healthy = Date.now() - (lastRunMs || startedAt) < staleAfter;
    res.writeHead(healthy ? 200 : 503, { "content-type": "application/json" });
    res.end(JSON.stringify({ status: healthy ? "ok" : "stale", lastRun: lastRunMs ? new Date(lastRunMs).toISOString() : null }));
    return;
  }
  res.writeHead(404, { "content-type": "application/json" }).end(JSON.stringify({ error: "not_found" }));
});
server.listen(config.WORKER_METRICS_PORT, () => log.info({ port: config.WORKER_METRICS_PORT }, "worker metrics listening"));

async function shutdown(signal: string) {
  if (stopping) return;
  stopping = true;
  log.info({ signal }, "worker stopping after the current run");
  clearTimeout(timer);
  const force = setTimeout(() => process.exit(1), 25_000);
  force.unref();
  await current?.catch(() => undefined);
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await pool.end();
  log.info("worker stopped");
  process.exit(0);
}
process.on("SIGTERM", () => void shutdown("SIGTERM"));
process.on("SIGINT", () => void shutdown("SIGINT"));

schedule(0);
