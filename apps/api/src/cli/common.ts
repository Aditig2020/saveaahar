import { parseArgs } from "node:util";
import { createPool, type Pool } from "../db/pool.js";

/** CLIs need only the database, so they don't require the API's full config (JWT secret etc.). */
export function cliPool(applicationName: string): Pool {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error("DATABASE_URL is required");
    process.exit(1);
  }
  const ssl = process.env.DATABASE_SSL === "true" || process.env.DATABASE_SSL === "1";
  return createPool({ connectionString: url, max: 2, ssl, applicationName });
}

export async function runCli(fn: () => Promise<void>) {
  try {
    await fn();
  } catch (err) {
    console.error(err instanceof Error ? err.message : err);
    process.exitCode = 1;
  }
}

export { parseArgs };
