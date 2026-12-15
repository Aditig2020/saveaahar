import { buildApp } from "./app.js";
import { loadConfigOrExit } from "./config.js";
import { migrate } from "./db/migrate.js";
import { createPool } from "./db/pool.js";

/*
 * API process entrypoint.
 * Migrations do NOT run here unless MIGRATE_ON_START=true: in Kubernetes a Helm hook Job runs
 * `npm run migrate` (or `node dist/cli/migrate.js`) once per release instead.
 */
const config = loadConfigOrExit();
const pool = createPool({ connectionString: config.DATABASE_URL, max: config.DATABASE_POOL_MAX, ssl: config.DATABASE_SSL, applicationName: "saveaahar-api" });

const app = await buildApp({ config, pool });
pool.on("error", (err) => app.log.error({ err }, "idle database client error"));

if (config.MIGRATE_ON_START) {
  const r = await migrate(pool, { log: (m) => app.log.info(m) });
  app.log.info({ applied: r.applied }, "migrations done");
}

let closing = false;
async function shutdown(signal: string) {
  if (closing) return;
  closing = true;
  app.log.info({ signal }, "shutting down: failing readiness, draining connections");
  app.deps.state.shuttingDown = true;
  const force = setTimeout(() => {
    app.log.error("shutdown took too long, exiting");
    process.exit(1);
  }, 25_000);
  force.unref();
  try {
    await app.close(); // stops accepting connections, waits for in-flight requests
    await pool.end(); // then drains the pool
    app.log.info("bye");
    process.exit(0);
  } catch (err) {
    app.log.error({ err }, "error during shutdown");
    process.exit(1);
  }
}
process.on("SIGTERM", () => void shutdown("SIGTERM"));
process.on("SIGINT", () => void shutdown("SIGINT"));

try {
  await app.listen({ host: config.HOST, port: config.PORT });
} catch (err) {
  app.log.fatal({ err }, "could not start");
  await pool.end().catch(() => undefined);
  process.exit(1);
}
