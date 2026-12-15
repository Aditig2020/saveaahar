import { DEMO_PASSWORD, seedDemo } from "../db/seed.js";
import { cliPool, runCli } from "./common.js";

/** `npm run seed -w @saveaahar/api`: load the demo data (add --if-empty to skip a database that has users). Refuses in production unless SEED_FORCE=true. */
await runCli(async () => {
  if (process.env.NODE_ENV === "production" && process.env.SEED_FORCE !== "true") {
    throw new Error("Refusing to seed demo data with NODE_ENV=production. Set SEED_FORCE=true if you really mean it.");
  }
  const pool = cliPool("saveaahar-seed");
  try {
    // --if-empty: only seed a fresh database (used by docker compose so restarts keep your data).
    if (process.argv.includes("--if-empty")) {
      const { rows } = await pool.query<{ n: string }>("SELECT count(*) AS n FROM users");
      if (Number(rows[0]?.n ?? 0) > 0) {
        console.log("database already has users, skipping demo seed");
        return;
      }
    }
    const r = await seedDemo(pool);
    console.log(`seeded ${Object.keys(r.users).length} demo users, ${Object.keys(r.listings).length} listings, ${Object.keys(r.requests).length} requests`);
    console.log(`sign in with e.g. donor@demo.saveaahar.in / ${DEMO_PASSWORD}`);
  } finally {
    await pool.end();
  }
});
