import { hashPassword } from "../lib/auth.js";
import { cliPool, parseArgs, runCli } from "./common.js";

/*
 * Create (or reset the password of) an admin account. There is no admin signup.
 *   ADMIN_PASSWORD='...' npm run create-admin -w @saveaahar/api -- --email admin@example.org --name "Ops Admin" [--city Aligarh]
 * The password is read from the environment only, never from argv (argv shows up in `ps` and shell history).
 */
await runCli(async () => {
  const { values } = parseArgs({
    options: { email: { type: "string" }, name: { type: "string" }, city: { type: "string", default: "Aligarh" } },
    strict: true,
  });
  const email = values.email?.trim().toLowerCase();
  const name = values.name?.trim();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("--email is required and must be an email address");
  if (!name || name.length < 2) throw new Error("--name is required");
  if (!password || password.length < 12) throw new Error("Set ADMIN_PASSWORD (at least 12 characters) in the environment");

  const pool = cliPool("saveaahar-create-admin");
  try {
    const hash = await hashPassword(password);
    const existing = await pool.query<{ role: string }>("SELECT role FROM users WHERE email = $1", [email]);
    if (existing.rows[0] && existing.rows[0].role !== "admin") {
      throw new Error(`${email} already belongs to a ${existing.rows[0].role} account; refusing to turn it into an admin`);
    }
    await pool.query(
      `INSERT INTO users (name, email, password_hash, role, city, verified, email_verified_at)
       VALUES ($1, $2, $3, 'admin', $4, true, now())
       ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name, password_hash = EXCLUDED.password_hash,
         email_verified_at = COALESCE(users.email_verified_at, now()), updated_at = now()`,
      [name, email, hash, values.city],
    );
    console.log(existing.rows[0] ? `updated admin ${email}` : `created admin ${email}`);
  } finally {
    await pool.end();
  }
});
