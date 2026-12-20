import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import type { FastifyInstance, LightMyRequestResponse } from "fastify";
import { afterAll, beforeAll, beforeEach } from "vitest";
import { buildApp } from "../src/app.js";
import { loadConfig, type Config } from "../src/config.js";
import type { Mailer } from "../src/lib/mailer.js";
import { createPool, type Pool } from "../src/db/pool.js";
import { seedDemo, type SeedResult } from "../src/db/seed.js";

export const DB_URL = process.env.TEST_DATABASE_URL!;

export function testConfig(overrides: Record<string, string> = {}): Config {
  return loadConfig({
    NODE_ENV: "test",
    DATABASE_URL: DB_URL,
    LOG_LEVEL: "silent",
    BCRYPT_ROUNDS: "4",
    RATE_LIMIT_MAX: "100000",
    AUTH_RATE_LIMIT_MAX: "100000",
    UPLOAD_DIR: mkdtempSync(path.join(tmpdir(), "saveaahar-uploads-")),
    ...overrides,
  });
}

export async function resetDb(pool: Pool) {
  await pool.query(
    "TRUNCATE users, email_codes, listings, listing_events, requests, verifications, notifications, outbox, impact_history RESTART IDENTITY CASCADE",
  );
}

export interface Ctx {
  app: FastifyInstance;
  pool: Pool;
  config: Config;
  seed: SeedResult;
}

/** Fresh app + pool per test file; database truncated and (optionally) re-seeded before each test. */
export function useApp(opts: { seed?: boolean; config?: Record<string, string>; mailer?: Mailer | null } = {}): Ctx {
  const ctx = {} as Ctx;
  beforeAll(async () => {
    ctx.config = testConfig(opts.config);
    ctx.pool = createPool({ connectionString: DB_URL, max: 25 });
    ctx.app = await buildApp({ config: ctx.config, pool: ctx.pool, logger: false, mailer: opts.mailer ?? null });
    await ctx.app.ready();
  });
  beforeEach(async () => {
    await resetDb(ctx.pool);
    if (opts.seed !== false) ctx.seed = await seedDemo(ctx.pool);
  });
  afterAll(async () => {
    await ctx.app?.close();
    await ctx.pool?.end();
  });
  return ctx;
}

export interface CallOpts {
  token?: string;
  cookie?: string;
  body?: unknown;
  query?: Record<string, string | number | boolean>;
  headers?: Record<string, string>;
}

export async function call(app: FastifyInstance, method: string, url: string, opts: CallOpts = {}): Promise<LightMyRequestResponse> {
  const headers: Record<string, string> = { ...opts.headers };
  if (opts.token) headers.authorization = `Bearer ${opts.token}`;
  if (opts.cookie) headers.cookie = opts.cookie;
  return app.inject({
    method: method as "GET",
    url,
    headers,
    query: opts.query ? Object.fromEntries(Object.entries(opts.query).map(([k, v]) => [k, String(v)])) : undefined,
    ...(opts.body !== undefined ? { payload: opts.body as object } : {}),
  });
}

export const DEMO = {
  donor: "donor@demo.saveaahar.in",
  hall: "hall@demo.saveaahar.in",
  hostel: "hostel@demo.saveaahar.in",
  volunteer: "volunteer@demo.saveaahar.in",
  volunteer2: "volunteer2@demo.saveaahar.in",
  ngo: "ngo@demo.saveaahar.in",
  shelter: "shelter@demo.saveaahar.in",
  admin: "admin@demo.saveaahar.in",
} as const;

export async function login(app: FastifyInstance, email: string, password = "password123"): Promise<string> {
  const res = await call(app, "POST", "/api/v1/auth/login", { body: { email, password } });
  if (res.statusCode !== 200) throw new Error(`login ${email} failed: ${res.statusCode} ${res.body}`);
  return res.json().token as string;
}

let n = 0;
export async function signup(app: FastifyInstance, role: "donor" | "volunteer" | "ngo", extra: Record<string, unknown> = {}) {
  n++;
  const res = await call(app, "POST", "/api/v1/auth/signup", {
    body: { name: `Test ${role} ${n}`, email: `${role}${n}-${Date.now()}@example.test`, password: "longenough1", role, city: "Aligarh", ...extra },
  });
  if (res.statusCode !== 201) throw new Error(`signup failed: ${res.statusCode} ${res.body}`);
  const { user, token } = res.json();
  return { user, token: token as string };
}

export const at = (minutesFromNow: number) => new Date(Date.now() + minutesFromNow * 60_000).toISOString();

export const ALIGARH = { lat: 27.8974, lng: 78.088 };

export function listingInput(overrides: Record<string, unknown> = {}) {
  return {
    title: "Rajma chawal",
    foodType: "veg",
    category: "cooked",
    servings: 20,
    pickupFrom: at(0),
    pickupUntil: at(120),
    bestBefore: at(240),
    location: { address: "Near Centre Point, Aligarh", ...ALIGARH },
    safety: { preparedAt: at(-60), keptCovered: true, keptAtSafeTemp: true, noSpoilage: true, hygienicContainers: true },
    ...overrides,
  };
}
