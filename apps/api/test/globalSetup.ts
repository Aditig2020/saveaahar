import { migrate } from "../src/db/migrate.js";
import { createPool } from "../src/db/pool.js";

/** Reset the test database to an empty schema and run every migration once per test run. */
export default async function setup() {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) {
    throw new Error(
      "TEST_DATABASE_URL is not set. Start the throwaway cluster with `apps/api/scripts/test-db.sh start` and run\n" +
        "  TEST_DATABASE_URL=postgres://postgres@127.0.0.1:5433/saveaahar_test npm test -w @saveaahar/api",
    );
  }
  if (!/test/i.test(new URL(url).pathname)) {
    throw new Error(`Refusing to wipe ${new URL(url).pathname}: the test database name must contain "test"`);
  }
  const pool = createPool({ connectionString: url, max: 1 });
  try {
    await pool.query("DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;");
    await migrate(pool);
  } finally {
    await pool.end();
  }
}
