import { UpdateMeInput, VerificationInput } from "@saveaahar/shared";
import type { FastifyPluginAsync } from "fastify";
import type { Deps } from "../app.js";
import { withTransaction } from "../db/pool.js";
import { requireRole, requireUser } from "../lib/auth.js";
import { fail, parse, validationError } from "../lib/errors.js";
import { LISTING_SELECT, REQUEST_SELECT, toListings, toRequest, type ListingRow, type RequestRow } from "../services/listings.js";
import { getUser, toUser } from "../services/users.js";
import { VERIFICATION_SELECT, toVerification, type VerificationRow } from "./admin.js";

export const meRoutes =
  (deps: Deps): FastifyPluginAsync =>
  async (app) => {
    const { pool } = deps;

    app.get("/me", async (req) => {
      const s = requireUser(req);
      const row = await getUser(pool, s.id);
      if (!row) fail(401, "unauthorized", "Please sign in");
      return { user: toUser(row), emailVerificationRequired: deps.emailVerificationRequired };
    });

    app.patch("/me", async (req) => {
      const s = requireUser(req);
      const data = parse(UpdateMeInput, req.body ?? {});
      const current = await getUser(pool, s.id);
      if (!current) fail(401, "unauthorized", "Please sign in");
      const homeLat = data.homeLat !== undefined ? data.homeLat : current.home_lat;
      const homeLng = data.homeLng !== undefined ? data.homeLng : current.home_lng;
      if ((homeLat === null) !== (homeLng === null)) {
        throw validationError("Some details need fixing", [
          { path: homeLat === null ? "homeLat" : "homeLng", code: "custom", message: "Set both latitude and longitude, or neither" },
        ]);
      }
      await pool.query(
        `UPDATE users
            SET name = $2, phone = $3, city = $4, lang = $5, home_lat = $6, home_lng = $7, notify_radius_km = $8, updated_at = now()
          WHERE id = $1`,
        [
          s.id,
          data.name ?? current.name,
          data.phone !== undefined ? data.phone : current.phone,
          data.city ?? current.city,
          data.lang ?? current.lang,
          homeLat,
          homeLng,
          data.notifyRadiusKm ?? current.notify_radius_km,
        ],
      );
      const row = await getUser(pool, s.id);
      return { user: toUser(row!) };
    });

    app.get("/me/listings", async (req) => {
      const s = requireUser(req);
      const { rows } = await pool.query<ListingRow>(`${LISTING_SELECT} WHERE l.donor_id = $1 ORDER BY l.created_at DESC`, [s.id]);
      return { listings: await toListings(pool, rows, s.id) };
    });

    app.get("/me/claims", async (req) => {
      const s = requireUser(req);
      // Most recent activity first, like the mock: sorted by each listing's latest timeline event.
      const { rows } = await pool.query<ListingRow>(
        `${LISTING_SELECT}
          WHERE l.claimed_by = $1
          ORDER BY (SELECT max(e.at) FROM listing_events e WHERE e.listing_id = l.id) DESC NULLS LAST, l.created_at DESC`,
        [s.id],
      );
      return { listings: await toListings(pool, rows, s.id) };
    });

    app.get("/me/requests", async (req) => {
      const s = requireUser(req);
      const { rows } = await pool.query<RequestRow>(`${REQUEST_SELECT} WHERE r.ngo_id = $1 ORDER BY r.created_at DESC`, [s.id]);
      return { requests: rows.map(toRequest) };
    });

    app.get("/me/notifications", async (req) => {
      const s = requireUser(req);
      const { rows } = await pool.query<{ id: string; kind: string; title: string; body: string; link: string | null; read: boolean; created_at: Date }>(
        `SELECT id, kind, title, body, link, read, created_at
           FROM notifications WHERE user_id = $1
          ORDER BY created_at DESC, id DESC
          LIMIT 50`,
        [s.id],
      );
      const notifications = rows.map((n) => ({
        id: n.id,
        kind: n.kind,
        title: n.title,
        body: n.body,
        link: n.link,
        read: n.read,
        createdAt: n.created_at.toISOString(),
      }));
      return { notifications, unread: notifications.filter((n) => !n.read).length };
    });

    app.post("/me/notifications/read", async (req, reply) => {
      const s = requireUser(req);
      await pool.query("UPDATE notifications SET read = true WHERE user_id = $1 AND NOT read", [s.id]);
      return reply.status(204).send();
    });

    app.post("/me/verification", async (req, reply) => {
      const s = requireRole(req, "ngo", "donor");
      const data = parse(VerificationInput, req.body);
      const verification = await withTransaction(pool, async (db) => {
        const { rows: users } = await db.query<{ verified: boolean }>("SELECT verified FROM users WHERE id = $1 FOR UPDATE", [s.id]);
        if (users[0]?.verified) fail(409, "already_verified", "Your account is already verified");
        // A new request replaces any pending one.
        await db.query("DELETE FROM verifications WHERE user_id = $1 AND status = 'pending'", [s.id]);
        const { rows } = await db.query<{ id: string }>(
          `INSERT INTO verifications (user_id, registration_number, fssai_number, website, note)
           VALUES ($1, $2, $3, $4, $5) RETURNING id`,
          [s.id, data.registrationNumber, data.fssaiNumber ?? null, data.website ?? null, data.note],
        );
        const { rows: out } = await db.query<VerificationRow>(`${VERIFICATION_SELECT} WHERE v.id = $1`, [rows[0]!.id]);
        return toVerification(out[0]!);
      });
      return reply.status(201).send({ verification });
    });
  };
