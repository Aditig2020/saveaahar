import { describe, expect, it } from "vitest";
import { migrate } from "../src/db/migrate.js";
import { createPool } from "../src/db/pool.js";
import { DB_URL } from "./helpers.js";

describe("migration runner", () => {
  it("is idempotent and safe to run from several processes at once", async () => {
    const pools = [createPool({ connectionString: DB_URL, max: 2 }), createPool({ connectionString: DB_URL, max: 2 })];
    try {
      const results = await Promise.all(pools.map((p) => migrate(p)));
      for (const r of results) {
        expect(r.applied).toEqual([]);
        expect(r.skipped).toContain("001_init.sql");
      }
      const { rows } = await pools[0]!.query("SELECT version FROM schema_migrations ORDER BY version");
      expect(rows.map((r) => r.version)).toContain("001_init.sql");
      const ext = await pools[0]!.query("SELECT extname FROM pg_extension WHERE extname IN ('cube', 'earthdistance', 'citext') ORDER BY extname");
      expect(ext.rows.map((r) => r.extname)).toEqual(["citext", "cube", "earthdistance"]);
    } finally {
      await Promise.all(pools.map((p) => p.end()));
    }
  });
});
