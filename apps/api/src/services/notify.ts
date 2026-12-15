import type { Queryable } from "../db/pool.js";
import { notificationsSent } from "../lib/metrics.js";

export interface NewNotification {
  userId: string;
  kind: string;
  title: string;
  body: string;
  link: string | null;
}

/*
 * Create in-app notifications (what GET /me/notifications reads) and, in the same statement,
 * one outbox row per external channel the user can be reached on. The worker drains the outbox;
 * channels that are not configured on the server are marked "skipped" there, so this never
 * depends on SMTP, Telegram or web push being set up.
 *
 * Call it with the transaction's client so a notification exists if and only if the change it
 * describes was committed.
 */
export async function notify(db: Queryable, items: NewNotification | NewNotification[]): Promise<void> {
  const list = Array.isArray(items) ? items : [items];
  if (list.length === 0) return;
  await db.query(
    `WITH input AS (
       SELECT * FROM unnest($1::uuid[], $2::text[], $3::text[], $4::text[], $5::text[]) WITH ORDINALITY
         AS t(user_id, kind, title, body, link, ord)
     ),
     n AS (
       INSERT INTO notifications (user_id, kind, title, body, link)
       SELECT user_id, kind, title, body, link FROM input ORDER BY ord
       RETURNING id, user_id
     )
     INSERT INTO outbox (notification_id, user_id, channel)
     SELECT n.id, n.user_id, c.channel
       FROM n
       JOIN users u ON u.id = n.user_id
       CROSS JOIN LATERAL (VALUES
         ('email', true),
         ('telegram', u.telegram_chat_id IS NOT NULL),
         ('webpush', u.web_push_subscription IS NOT NULL)
       ) AS c(channel, reachable)
      WHERE c.reachable`,
    [
      list.map((n) => n.userId),
      list.map((n) => n.kind),
      list.map((n) => n.title),
      list.map((n) => n.body),
      list.map((n) => n.link),
    ],
  );
  notificationsSent.inc({ channel: "in_app", result: "created" }, list.length);
}
