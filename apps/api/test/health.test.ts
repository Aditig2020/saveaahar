import { describe, expect, it } from "vitest";
import { buildApp } from "../src/app.js";
import { createPool } from "../src/db/pool.js";
import { call, testConfig, useApp } from "./helpers.js";

const ctx = useApp();

describe("probes and metrics", () => {
  it("/healthz is always ok", async () => {
    const res = await call(ctx.app, "GET", "/healthz");
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ status: "ok" });
  });

  it("/readyz checks the database", async () => {
    const res = await call(ctx.app, "GET", "/readyz");
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ status: "ready" });
  });

  it("/readyz returns 503 when the database is unreachable or the server is shutting down", async () => {
    const config = testConfig({ DATABASE_URL: "postgres://nobody@127.0.0.1:1/none" });
    const pool = createPool({ connectionString: config.DATABASE_URL, max: 1 });
    const app = await buildApp({ config, pool, logger: false });
    try {
      const res = await call(app, "GET", "/readyz");
      expect(res.statusCode).toBe(503);
      expect(res.json()).toMatchObject({ status: "not_ready" });
      expect((await call(app, "GET", "/healthz")).statusCode).toBe(200);
    } finally {
      await app.close();
      await pool.end();
    }
    ctx.app.deps.state.shuttingDown = true;
    try {
      expect((await call(ctx.app, "GET", "/readyz")).statusCode).toBe(503);
    } finally {
      ctx.app.deps.state.shuttingDown = false;
    }
  });

  it("/metrics exposes Prometheus metrics with route templates as labels", async () => {
    await call(ctx.app, "GET", `/api/v1/listings/${ctx.seed.listings.hall}`);
    await call(ctx.app, "GET", "/api/v1/impact");
    const res = await call(ctx.app, "GET", "/metrics");
    expect(res.statusCode).toBe(200);
    expect(res.headers["content-type"]).toMatch(/text\/plain/);
    for (const name of [
      "saveaahar_http_request_duration_seconds_bucket",
      "saveaahar_listings_created_total",
      "saveaahar_listings_claimed_total",
      "saveaahar_listings_delivered_total",
      "saveaahar_claim_conflicts_total",
      "saveaahar_notifications_sent_total",
      "saveaahar_worker_last_run_timestamp_seconds",
      "saveaahar_process_cpu_seconds_total",
      "saveaahar_nodejs_eventloop_lag_seconds",
    ]) {
      expect(res.body).toContain(name);
    }
    expect(res.body).toMatch(/saveaahar_http_request_duration_seconds_count\{method="GET",route="\/api\/v1\/listings\/:id",status_code="200"\} \d+/);
    expect(res.body).not.toContain(ctx.seed.listings.hall); // raw URLs never become labels
  });

  it("/version reports the running version and fault injection state", async () => {
    const res = await call(ctx.app, "GET", "/version");
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ version: "dev", faultInjection: false });
    expect(res.headers["x-app-version"]).toBe("dev");
  });

  it("demo fault injection fails API calls but never the probes", async () => {
    const config = testConfig({ FAULT_ERROR_RATE: "1", APP_VERSION: "v2-bad" });
    const pool = createPool({ connectionString: config.DATABASE_URL, max: 1 });
    const app = await buildApp({ config, pool, logger: false });
    try {
      const res = await call(app, "GET", "/api/v1/impact");
      expect(res.statusCode).toBe(503);
      expect(res.json()).toMatchObject({ error: "injected_fault" });
      expect((await call(app, "GET", "/healthz")).statusCode).toBe(200);
      expect((await call(app, "GET", "/readyz")).statusCode).toBe(200);
      expect((await call(app, "GET", "/version")).json()).toMatchObject({ version: "v2-bad", faultInjection: true });
      expect((await call(app, "GET", "/metrics")).body).toMatch(/saveaahar_build_info\{[^}]*fault_injection="true"/);
    } finally {
      await app.close();
      await pool.end();
    }
  });

  it("sets security headers", async () => {
    const res = await call(ctx.app, "GET", "/healthz");
    expect(res.headers["x-content-type-options"]).toBe("nosniff");
    expect(res.headers["content-security-policy"]).toContain("default-src 'none'");
  });
});
