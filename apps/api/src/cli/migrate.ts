import { migrate } from "../db/migrate.js";
import { cliPool, runCli } from "./common.js";

/** `npm run migrate -w @saveaahar/api` (or `node dist/cli/migrate.js` in the image / Helm hook Job). */
await runCli(async () => {
  const pool = cliPool("saveaahar-migrate");
  try {
    const r = await migrate(pool, { log: (m) => console.log(m) });
    console.log(r.applied.length ? `applied ${r.applied.length} migration(s)` : "database is up to date");
  } finally {
    await pool.end();
  }
});
