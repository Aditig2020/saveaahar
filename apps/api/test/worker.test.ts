import { describe, expect, it } from "vitest";
import type { ChannelDriver, OutboundMessage } from "../src/worker/channels.js";
import { backoffSeconds, drainOutbox, runOnce } from "../src/worker/jobs.js";
import { DEMO, call, login, useApp } from "./helpers.js";

const ctx = useApp();

const runOpts = { claimTimeoutMinutes: 90, drain: { batchSize: 100, maxAttempts: 3, appBaseUrl: "https://app.example.org" } };

async function listingRow(id: string) {
  const { rows } = await ctx.pool.query("SELECT status, claimed_by FROM listings WHERE id = $1", [id]);
  return rows[0];
}

async function kinds(email: string) {
  const { rows } = await ctx.pool.query(
    "SELECT n.kind FROM notifications n JOIN users u ON u.id = n.user_id WHERE u.email = $1 ORDER BY n.created_at DESC",
    [email],
  );
  return rows.map((r) => r.kind as string);
}

describe("worker", () => {
  it("expires available listings whose pickup window ended and tells the donor", async () => {
    const id = ctx.seed.listings.restaurant;
    await ctx.pool.query(
      "UPDATE listings SET pickup_from = now() - interval '3 hours', pickup_until = now() - interval '5 minutes' WHERE id = $1",
      [id],
    );
    const out = await runOnce(ctx.pool, {}, runOpts);
    expect(out.expire_listings).toBe(1);
    expect((await listingRow(id)).status).toBe("expired");
    const listing = (await call(ctx.app, "GET", `/api/v1/listings/${id}`)).json().listing;
    expect(listing.timeline.map((e: { status: string }) => e.status)).toEqual(["available", "expired"]);
    expect(listing.timeline[1].at).toBe(listing.pickupUntil);
    expect((await kinds(DEMO.donor))[0]).toBe("listing_expired");
    // Idempotent: a second run finds nothing more to do.
    expect((await runOnce(ctx.pool, {}, runOpts)).expire_listings).toBe(0);
  });

  it("releases a stale claim while the pickup window is still open", async () => {
    const id = ctx.seed.listings.claimed; // claimed by Aman 30 min ago, window open for another hour
    expect((await runOnce(ctx.pool, {}, runOpts)).release_stale_claims).toEqual({ released: 0, expired: 0 });
    await ctx.pool.query(
      "UPDATE listings SET claimed_at = now() - interval '91 minutes', pickup_from = now() - interval '2 hours' WHERE id = $1",
      [id],
    );
    const out = await runOnce(ctx.pool, {}, runOpts);
    expect(out.release_stale_claims).toEqual({ released: 1, expired: 0 });
    expect(await listingRow(id)).toEqual({ status: "available", claimed_by: null });
    expect((await kinds(DEMO.donor))[0]).toBe("listing_released");
    expect((await kinds(DEMO.volunteer))[0]).toBe("claim_released");
    // It can be claimed again by someone else.
    const vol2 = await login(ctx.app, DEMO.volunteer2);
    expect((await call(ctx.app, "POST", `/api/v1/listings/${id}/claim`, { token: vol2 })).statusCode).toBe(200);
  });

  it("does not count time before pickupFrom against the claimer", async () => {
    const id = ctx.seed.listings.hostel; // pickup starts in 30 minutes
    const vol = await login(ctx.app, DEMO.volunteer2);
    await call(ctx.app, "POST", `/api/v1/listings/${id}/claim`, { token: vol });
    await ctx.pool.query("UPDATE listings SET claimed_at = now() - interval '3 hours' WHERE id = $1", [id]);
    expect((await runOnce(ctx.pool, {}, runOpts)).release_stale_claims).toEqual({ released: 0, expired: 0 });
  });

  it("expires a stale claim once the pickup window has ended", async () => {
    const id = ctx.seed.listings.claimed;
    await ctx.pool.query(
      `UPDATE listings SET pickup_from = now() - interval '5 hours', pickup_until = now() - interval '2 hours',
              claimed_at = now() - interval '4 hours' WHERE id = $1`,
      [id],
    );
    const out = await runOnce(ctx.pool, {}, runOpts);
    expect(out.release_stale_claims).toEqual({ released: 0, expired: 1 });
    const row = await listingRow(id);
    expect(row.status).toBe("expired");
    expect(row.claimed_by).toBe(ctx.seed.users.vol); // kept, so it shows under "My pickups"
    expect((await kinds(DEMO.volunteer))[0]).toBe("claim_expired");
  });

  it("closes open requests past neededBy", async () => {
    await ctx.pool.query("UPDATE requests SET needed_by = now() - interval '1 minute' WHERE id = $1", [ctx.seed.requests.shelter]);
    expect((await runOnce(ctx.pool, {}, runOpts)).close_requests).toBe(1);
    const { rows } = await ctx.pool.query("SELECT status FROM requests WHERE id = $1", [ctx.seed.requests.shelter]);
    expect(rows[0].status).toBe("closed");
  });

  it("marks outbox rows skipped when no external channel is configured", async () => {
    const vol = await login(ctx.app, DEMO.volunteer2);
    await call(ctx.app, "POST", `/api/v1/listings/${ctx.seed.listings.hall}/claim`, { token: vol });
    const { rows: pending } = await ctx.pool.query("SELECT count(*)::int AS n FROM outbox WHERE status = 'pending'");
    expect(pending[0].n).toBeGreaterThan(0);
    const out = await runOnce(ctx.pool, {}, runOpts);
    expect(out.drain_outbox).toMatchObject({ sent: 0, skipped: pending[0].n, failed: 0 });
    const { rows } = await ctx.pool.query("SELECT DISTINCT status, last_error FROM outbox");
    expect(rows).toEqual([{ status: "skipped", last_error: "channel not configured" }]);
  });

  it("sends through a channel driver, retries failures with backoff and gives up after max attempts", async () => {
    await ctx.pool.query("UPDATE users SET telegram_chat_id = '12345' WHERE email = $1", [DEMO.hall]);
    const vol = await login(ctx.app, DEMO.volunteer2);
    await call(ctx.app, "POST", `/api/v1/listings/${ctx.seed.listings.hall}/claim`, { token: vol });

    const sent: OutboundMessage[] = [];
    const email: ChannelDriver = { name: "email", send: async (m) => (sent.push(m), "sent") };
    const telegram: ChannelDriver = {
      name: "telegram",
      send: async () => {
        throw new Error("telegram is down");
      },
    };
    const first = await drainOutbox(ctx.pool, { email, telegram }, { ...runOpts.drain, baseBackoffSeconds: 0 });
    expect(first).toEqual({ sent: 1, skipped: 0, retried: 1, failed: 0 });
    expect(sent[0]).toMatchObject({
      title: "Your food was claimed",
      body: "Neha Khan will pick up Wedding dinner: paneer, pulao, puri and halwa.",
      url: `https://app.example.org/listings/${ctx.seed.listings.hall}`,
      to: { email: DEMO.hall },
    });
    await drainOutbox(ctx.pool, { email, telegram }, { ...runOpts.drain, baseBackoffSeconds: 0 });
    const last = await drainOutbox(ctx.pool, { email, telegram }, { ...runOpts.drain, baseBackoffSeconds: 0 });
    expect(last).toEqual({ sent: 0, skipped: 0, retried: 0, failed: 1 });
    const { rows } = await ctx.pool.query("SELECT channel, status, attempts, last_error FROM outbox ORDER BY channel");
    expect(rows).toEqual([
      { channel: "email", status: "sent", attempts: 1, last_error: null },
      { channel: "telegram", status: "failed", attempts: 3, last_error: "telegram is down" },
    ]);
    expect([1, 2, 3, 10].map((a) => backoffSeconds(a))).toEqual([30, 60, 120, 3600]);
  });

  it("never hands the same outbox row to two workers", async () => {
    const vol = await login(ctx.app, DEMO.volunteer2);
    await call(ctx.app, "POST", `/api/v1/listings/${ctx.seed.listings.hall}/claim`, { token: vol });
    await call(ctx.app, "POST", `/api/v1/listings/${ctx.seed.listings.hall}/release`, { token: vol, body: {} });
    const seen: string[] = [];
    const slow: ChannelDriver = {
      name: "email",
      send: async (m) => {
        seen.push(m.title);
        await new Promise((r) => setTimeout(r, 50));
        return "sent";
      },
    };
    const [a, b] = await Promise.all([
      drainOutbox(ctx.pool, { email: slow }, runOpts.drain),
      drainOutbox(ctx.pool, { email: slow }, runOpts.drain),
    ]);
    expect(a.sent + b.sent).toBe(2);
    expect(seen.sort()).toEqual(["Pickup cancelled", "Your food was claimed"]);
  });
});

describe("channel drivers", () => {
  it("are created only for configured channels", async () => {
    const { createChannels } = await import("../src/worker/channels.js");
    const { testConfig } = await import("./helpers.js");
    const webpush = await import("web-push");
    expect(Object.keys(createChannels(testConfig()))).toEqual([]);
    const keys = webpush.generateVAPIDKeys();
    const all = createChannels(
      testConfig({ SMTP_URL: "smtp://127.0.0.1:2525", TELEGRAM_BOT_TOKEN: "123:abc", VAPID_PUBLIC_KEY: keys.publicKey, VAPID_PRIVATE_KEY: keys.privateKey }),
    );
    expect(Object.keys(all).sort()).toEqual(["email", "telegram", "webpush"]);
    // Telegram and web push skip people they can't reach without any network call.
    const msg = { title: "t", body: "b", url: null, to: { email: "a@example.org", name: "A", telegramChatId: null, webPushSubscription: null } };
    expect(await all.telegram!.send(msg)).toBe("skipped");
    expect(await all.webpush!.send(msg)).toBe("skipped");
  });
});
