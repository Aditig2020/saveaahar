import type { Pool } from "../db/pool.js";
import { withTransaction } from "../db/pool.js";
import { claimsReleased, listingsExpired, notificationsSent } from "../lib/metrics.js";
import { notify, type NewNotification } from "../services/notify.js";
import type { Channels, OutboundMessage } from "./channels.js";

/*
 * Background jobs. Each one is safe to run from several worker replicas at once: candidate rows
 * are picked with FOR UPDATE SKIP LOCKED, so two workers never process the same row.
 *
 * Rules
 * 1. Expiry. An AVAILABLE listing whose pickup window (pickupUntil) has ended becomes EXPIRED,
 *    with the timeline event stamped at pickupUntil, the same rule as the web mock. The donor is
 *    notified. (bestBefore is always >= pickupUntil, so the pickup window is the tighter bound.)
 *    Listings already PICKED_UP are left alone: the food is on its way, so delivery can still be
 *    recorded.
 * 2. Stale claims. A claimer has CLAIM_TIMEOUT_MINUTES, counted from the later of the claim time
 *    and pickupFrom, to mark the food picked up. If they don't, the claim is dropped:
 *      - pickup window still open  -> back to AVAILABLE so someone else can claim it;
 *      - pickup window has ended   -> EXPIRED (it can no longer be collected).
 *    Both donor and claimer are notified. Counting from pickupFrom means claiming early for a
 *    later slot is never penalised, and a claim made just before the window closes still gets
 *    the full timeout as grace.
 * 3. Requests. An OPEN request past neededBy becomes CLOSED (as in the mock; no notification).
 * 4. Outbox. Pending rows are sent through the configured channel drivers, with exponential
 *    backoff on failure and a maximum number of attempts.
 */

const BATCH = 500;

export async function expireListings(pool: Pool): Promise<number> {
  return withTransaction(pool, async (db) => {
    const { rows } = await db.query<{ id: string; donor_id: string; title: string }>(
      `UPDATE listings l
          SET status = 'expired', updated_at = now()
        WHERE l.id IN (
          SELECT id FROM listings
           WHERE status = 'available' AND pickup_until < now()
           ORDER BY pickup_until
           LIMIT ${BATCH}
           FOR UPDATE SKIP LOCKED)
    RETURNING l.id, l.donor_id, l.title`,
    );
    if (rows.length === 0) return 0;
    await db.query(
      `INSERT INTO listing_events (listing_id, status, at, by_user, note)
       SELECT id, 'expired', pickup_until, NULL, NULL FROM listings WHERE id = ANY($1::uuid[])`,
      [rows.map((r) => r.id)],
    );
    await notify(
      db,
      rows.map((r) => ({
        userId: r.donor_id,
        kind: "listing_expired",
        title: "Your food listing expired",
        body: `Nobody claimed ${r.title} before pickup ended.`,
        link: `/listings/${r.id}`,
      })),
    );
    listingsExpired.inc({ from_status: "available" }, rows.length);
    return rows.length;
  });
}

export interface StaleClaimResult {
  released: number;
  expired: number;
}

export async function releaseStaleClaims(pool: Pool, timeoutMinutes: number): Promise<StaleClaimResult> {
  return withTransaction(pool, async (db) => {
    const { rows } = await db.query<{
      id: string;
      donor_id: string;
      claimed_by: string;
      title: string;
      window_open: boolean;
      claimer_name: string;
    }>(
      `SELECT l.id, l.donor_id, l.claimed_by, l.title, l.pickup_until > now() AS window_open, u.name AS claimer_name
         FROM listings l
         JOIN users u ON u.id = l.claimed_by
        WHERE l.status = 'claimed'
          AND greatest(coalesce(l.claimed_at, l.updated_at), l.pickup_from) + make_interval(mins => $1) < now()
        ORDER BY l.claimed_at
        LIMIT ${BATCH}
        FOR UPDATE OF l SKIP LOCKED`,
      [timeoutMinutes],
    );
    const release = rows.filter((r) => r.window_open);
    const expire = rows.filter((r) => !r.window_open);
    const notes: NewNotification[] = [];
    const releaseNote = `Released automatically: not picked up within ${timeoutMinutes} minutes`;
    const expireNote = "Not picked up before the pickup window ended";

    if (release.length > 0) {
      const ids = release.map((r) => r.id);
      await db.query(
        "UPDATE listings SET status = 'available', claimed_by = NULL, claimed_at = NULL, updated_at = now() WHERE id = ANY($1::uuid[])",
        [ids],
      );
      await db.query(
        "INSERT INTO listing_events (listing_id, status, note) SELECT unnest($1::uuid[]), 'available', $2",
        [ids, releaseNote],
      );
      for (const r of release) {
        notes.push(
          {
            userId: r.donor_id,
            kind: "listing_released",
            title: "Pickup cancelled",
            body: `${r.claimer_name} didn't pick up ${r.title} in time. Your food is open again.`,
            link: `/listings/${r.id}`,
          },
          {
            userId: r.claimed_by,
            kind: "claim_released",
            title: "Your claim was released",
            body: `${r.title} wasn't marked picked up within ${timeoutMinutes} minutes, so others can claim it now.`,
            link: `/listings/${r.id}`,
          },
        );
      }
    }
    if (expire.length > 0) {
      const ids = expire.map((r) => r.id);
      // claimed_by is kept so the volunteer still sees what happened under "My pickups".
      await db.query("UPDATE listings SET status = 'expired', updated_at = now() WHERE id = ANY($1::uuid[])", [ids]);
      await db.query("INSERT INTO listing_events (listing_id, status, note) SELECT unnest($1::uuid[]), 'expired', $2", [ids, expireNote]);
      for (const r of expire) {
        notes.push(
          {
            userId: r.donor_id,
            kind: "listing_expired",
            title: "Your food listing expired",
            body: `${r.title} was claimed but not picked up before pickup ended.`,
            link: `/listings/${r.id}`,
          },
          {
            userId: r.claimed_by,
            kind: "claim_expired",
            title: "Pickup missed",
            body: `${r.title} wasn't marked picked up before the pickup window ended.`,
            link: `/listings/${r.id}`,
          },
        );
      }
    }
    await notify(db, notes);
    if (release.length) claimsReleased.inc(release.length);
    if (expire.length) listingsExpired.inc({ from_status: "claimed" }, expire.length);
    return { released: release.length, expired: expire.length };
  });
}

export async function closePastRequests(pool: Pool): Promise<number> {
  const r = await pool.query(
    "UPDATE requests SET status = 'closed', updated_at = now() WHERE status = 'open' AND needed_by < now()",
  );
  return r.rowCount ?? 0;
}

export interface DrainOptions {
  batchSize: number;
  maxAttempts: number;
  appBaseUrl: string;
  /** First retry delay; doubles each attempt, capped at one hour. */
  baseBackoffSeconds?: number;
}

export interface DrainResult {
  sent: number;
  skipped: number;
  retried: number;
  failed: number;
}

export const backoffSeconds = (attempts: number, base = 30) => Math.min(3600, base * 2 ** Math.max(0, attempts - 1));

export async function drainOutbox(pool: Pool, channels: Channels, opts: DrainOptions): Promise<DrainResult> {
  const result: DrainResult = { sent: 0, skipped: 0, retried: 0, failed: 0 };
  await withTransaction(pool, async (db) => {
    const { rows } = await db.query<{
      id: number;
      channel: "email" | "telegram" | "webpush";
      attempts: number;
      title: string;
      body: string;
      link: string | null;
      email: string;
      name: string;
      telegram_chat_id: string | null;
      web_push_subscription: OutboundMessage["to"]["webPushSubscription"];
    }>(
      `SELECT o.id, o.channel, o.attempts, n.title, n.body, n.link,
              u.email, u.name, u.telegram_chat_id, u.web_push_subscription
         FROM outbox o
         JOIN notifications n ON n.id = o.notification_id
         JOIN users u ON u.id = o.user_id
        WHERE o.status = 'pending' AND o.next_attempt_at <= now()
        ORDER BY o.next_attempt_at, o.id
        LIMIT $1
        FOR UPDATE OF o SKIP LOCKED`,
      [opts.batchSize],
    );
    for (const row of rows) {
      const driver = channels[row.channel];
      if (!driver) {
        await db.query("UPDATE outbox SET status = 'skipped', processed_at = now(), last_error = 'channel not configured' WHERE id = $1", [row.id]);
        notificationsSent.inc({ channel: row.channel, result: "skipped" });
        result.skipped++;
        continue;
      }
      const msg: OutboundMessage = {
        title: row.title,
        body: row.body,
        url: row.link ? `${opts.appBaseUrl.replace(/\/+$/, "")}${row.link}` : null,
        to: {
          email: row.email,
          name: row.name,
          telegramChatId: row.telegram_chat_id,
          webPushSubscription: row.web_push_subscription,
        },
      };
      try {
        const outcome = await driver.send(msg);
        await db.query("UPDATE outbox SET status = $2, attempts = attempts + 1, processed_at = now(), last_error = NULL WHERE id = $1", [row.id, outcome]);
        notificationsSent.inc({ channel: row.channel, result: outcome });
        if (outcome === "sent") result.sent++;
        else result.skipped++;
      } catch (err) {
        const attempts = row.attempts + 1;
        const message = (err instanceof Error ? err.message : String(err)).slice(0, 500);
        if (attempts >= opts.maxAttempts) {
          await db.query("UPDATE outbox SET status = 'failed', attempts = $2, last_error = $3, processed_at = now() WHERE id = $1", [row.id, attempts, message]);
          notificationsSent.inc({ channel: row.channel, result: "failed" });
          result.failed++;
        } else {
          await db.query(
            "UPDATE outbox SET attempts = $2, last_error = $3, next_attempt_at = now() + make_interval(secs => $4) WHERE id = $1",
            [row.id, attempts, message, backoffSeconds(attempts, opts.baseBackoffSeconds)],
          );
          notificationsSent.inc({ channel: row.channel, result: "retry" });
          result.retried++;
        }
      }
    }
  });
  return result;
}

export interface RunOptions {
  claimTimeoutMinutes: number;
  drain: DrainOptions;
  log?: { info: (obj: object, msg: string) => void; error: (obj: object, msg: string) => void };
  onStepError?: (step: string, err: unknown) => void;
}

/** One pass of every job. A failing step is reported and does not stop the others. */
export async function runOnce(pool: Pool, channels: Channels, opts: RunOptions) {
  const out: Record<string, unknown> = {};
  const steps: [string, () => Promise<unknown>][] = [
    ["expire_listings", () => expireListings(pool)],
    ["release_stale_claims", () => releaseStaleClaims(pool, opts.claimTimeoutMinutes)],
    ["close_requests", () => closePastRequests(pool)],
    ["drain_outbox", () => drainOutbox(pool, channels, opts.drain)],
  ];
  for (const [name, fn] of steps) {
    try {
      out[name] = await fn();
    } catch (err) {
      opts.onStepError?.(name, err);
      opts.log?.error({ err, step: name }, "worker step failed");
    }
  }
  return out as {
    expire_listings?: number;
    release_stale_claims?: StaleClaimResult;
    close_requests?: number;
    drain_outbox?: DrainResult;
  };
}
