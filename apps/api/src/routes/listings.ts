import { CreateListingInput, DeliverInput, NearbyQuery, NoteInput } from "@saveaahar/shared";
import type { FastifyPluginAsync } from "fastify";
import type { Deps } from "../app.js";
import { withTransaction, type PoolClient } from "../db/pool.js";
import { requireRole, requireUser } from "../lib/auth.js";
import { fail, isUuid, parse, validationError } from "../lib/errors.js";
import { claimConflicts, listingsClaimed, listingsCreated, listingsDelivered, servingsDelivered } from "../lib/metrics.js";
import {
  LISTING_SELECT,
  MATCH_RADIUS_KM,
  addEvent,
  getListing,
  toListings,
  type ListingRow,
} from "../services/listings.js";
import { notify, type NewNotification } from "../services/notify.js";

type IdParams = { Params: { id: string } };

/** Upper bound for anyone's notifyRadiusKm (UpdateMeInput caps it at 50); keeps the GiST box query bounded. */
const MAX_NOTIFY_RADIUS_M = 50_000;

export const listingRoutes =
  (deps: Deps): FastifyPluginAsync =>
  async (app) => {
    const { pool } = deps;

    const userName = async (db: PoolClient, id: string) =>
      (await db.query<{ name: string }>("SELECT name FROM users WHERE id = $1", [id])).rows[0]?.name ?? "A volunteer";

    /** Lock a listing for a state change. 404 if missing. */
    async function lockListing(db: PoolClient, id: string) {
      if (!isUuid(id)) fail(404, "not_found", "Listing not found");
      const { rows } = await db.query<{
        id: string;
        donor_id: string;
        claimed_by: string | null;
        status: string;
        eff_status: string;
        title: string;
        servings: number;
        photos: string[];
      }>(
        `SELECT id, donor_id, claimed_by, status, title, servings, photos,
                CASE WHEN status = 'available' AND pickup_until < now() THEN 'expired' ELSE status END AS eff_status
           FROM listings WHERE id = $1 FOR UPDATE`,
        [id],
      );
      const l = rows[0];
      if (!l) fail(404, "not_found", "Listing not found");
      return l;
    }

    async function view(id: string, viewerId: string) {
      const listing = await getListing(pool, id, viewerId);
      if (!listing) fail(404, "not_found", "Listing not found");
      return { listing };
    }

    // ------------------------------------------------------------ nearby search
    app.get("/listings", async (req) => {
      const q = parse(NearbyQuery, req.query);
      const radiusM = q.radiusKm * 1000;
      // earth_box is the indexable (GiST) pre-filter; earth_distance does the exact cut.
      // Distances are compared after rounding to 0.1 km, exactly as they are shown.
      const { rows } = await pool.query<ListingRow>(
        `SELECT * FROM (
           ${LISTING_SELECT.replace("SELECT l.*,", "SELECT l.*, earth_distance(ll_to_earth($1, $2), ll_to_earth(l.lat, l.lng)) AS dist_m,")}
            WHERE l.status = 'available'
              AND l.pickup_until >= now()
              AND earth_box(ll_to_earth($1, $2), $3::float8 + 50) @> ll_to_earth(l.lat, l.lng)
              AND ($4::text IS NULL OR l.food_type = $4)
              AND (NOT $5::boolean OR l.food_type IN ('veg', 'vegan'))
         ) s
         WHERE round((s.dist_m / 1000)::numeric, 1) <= $6
         ORDER BY s.dist_m, s.created_at DESC
         LIMIT $7`,
        [q.lat, q.lng, radiusM, q.foodType ?? null, q.vegOnly ?? false, q.radiusKm, q.limit],
      );
      return { listings: await toListings(pool, rows, req.session?.id ?? null) };
    });

    app.get<IdParams>("/listings/:id", async (req) => {
      if (!isUuid(req.params.id)) fail(404, "not_found", "Listing not found");
      const listing = await getListing(pool, req.params.id, req.session?.id ?? null);
      if (!listing) fail(404, "not_found", "Listing not found");
      return { listing };
    });

    // ------------------------------------------------------------ create
    app.post("/listings", async (req, reply) => {
      const u = requireRole(req, "donor");
      const data = parse(CreateListingInput, req.body);
      if (new Date(data.pickupUntil).getTime() <= Date.now()) {
        throw validationError("Pickup must end in the future", [
          { path: "pickupUntil", code: "custom", message: "Pickup must end in the future" },
        ]);
      }
      const { id, matched } = await withTransaction(pool, async (db) => {
        const { rows } = await db.query<{ id: string }>(
          `INSERT INTO listings (donor_id, title, description, food_type, category, servings, pickup_from, pickup_until,
                                 best_before, address, lat, lng, photos, safety, show_phone)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
           RETURNING id`,
          [
            u.id,
            data.title,
            data.description,
            data.foodType,
            data.category,
            data.servings,
            data.pickupFrom,
            data.pickupUntil,
            data.bestBefore,
            data.location.address,
            data.location.lat,
            data.location.lng,
            data.photos,
            JSON.stringify(data.safety),
            data.showPhoneToVolunteer,
          ],
        );
        const id = rows[0]!.id;
        await addEvent(db, id, "available", u.id);

        // Open requests nearby that this food can serve.
        const { rows: matched } = await db.query<{ id: string; ngo_id: string }>(
          `SELECT r.id, r.ngo_id
             FROM requests r
            WHERE r.status = 'open'
              AND r.needed_by >= now()
              AND r.needed_by >= $3
              AND earth_box(ll_to_earth($1, $2), $4) @> ll_to_earth(r.lat, r.lng)
              AND earth_distance(ll_to_earth($1, $2), ll_to_earth(r.lat, r.lng)) <= $4
              AND (r.food_type IS NULL OR r.food_type = $5 OR (r.food_type = 'veg' AND $5 = 'vegan'))
            ORDER BY r.created_at DESC`,
          [data.location.lat, data.location.lng, data.pickupFrom, MATCH_RADIUS_KM * 1000, data.foodType],
        );
        const body = `${data.title} · ${data.servings}`;
        const link = `/listings/${id}`;
        const notes: NewNotification[] = matched.map((r) => ({
          userId: r.ngo_id,
          kind: "request_match",
          title: "Food posted near your request",
          body,
          link,
        }));
        // Volunteers and NGOs whose home is within their own notify radius (NGOs already told about a match are skipped).
        const { rows: nearby } = await db.query<{ id: string }>(
          `SELECT u.id
             FROM users u
            WHERE u.role IN ('volunteer', 'ngo')
              AND u.home_lat IS NOT NULL
              AND earth_box(ll_to_earth($1, $2), $3) @> ll_to_earth(u.home_lat, u.home_lng)
              AND earth_distance(ll_to_earth($1, $2), ll_to_earth(u.home_lat, u.home_lng)) <= u.notify_radius_km * 1000
              AND NOT (u.id = ANY($4::uuid[]))`,
          [data.location.lat, data.location.lng, MAX_NOTIFY_RADIUS_M, matched.map((r) => r.ngo_id)],
        );
        for (const n of nearby) notes.push({ userId: n.id, kind: "listing_nearby", title: "New food near you", body, link });
        await notify(db, notes);
        return { id, matched: matched.length };
      });
      listingsCreated.inc();
      const { listing } = await view(id, u.id);
      return reply.status(201).send({ listing, matchedRequests: matched });
    });

    // ------------------------------------------------------------ claim (atomic)
    app.post<IdParams>("/listings/:id/claim", async (req) => {
      const u = requireRole(req, "volunteer", "ngo");
      const id = req.params.id;
      if (!isUuid(id)) fail(404, "not_found", "Listing not found");
      await withTransaction(pool, async (db) => {
        // The single conditional UPDATE is the whole concurrency story: Postgres row locking
        // lets exactly one transaction move the row out of 'available'; the rest match 0 rows.
        const { rows } = await db.query<{ id: string; title: string; donor_id: string }>(
          `UPDATE listings
              SET status = 'claimed', claimed_by = $1, claimed_at = now(), updated_at = now()
            WHERE id = $2 AND status = 'available' AND pickup_until >= now()
        RETURNING id, title, donor_id`,
          [u.id, id],
        );
        const l = rows[0];
        if (!l) {
          const exists = await db.query("SELECT 1 FROM listings WHERE id = $1", [id]);
          if (exists.rowCount === 0) fail(404, "not_found", "Listing not found");
          claimConflicts.inc();
          fail(409, "already_claimed", "Someone has already claimed this food");
        }
        await addEvent(db, id, "claimed", u.id);
        const name = await userName(db, u.id);
        await notify(db, {
          userId: l.donor_id,
          kind: "listing_claimed",
          title: "Your food was claimed",
          body: `${name} will pick up ${l.title}.`,
          link: `/listings/${id}`,
        });
      });
      listingsClaimed.inc();
      return view(id, u.id);
    });

    // ------------------------------------------------------------ release (claimer gives it back)
    app.post<IdParams>("/listings/:id/release", async (req) => {
      const u = requireUser(req);
      const id = req.params.id;
      await withTransaction(pool, async (db) => {
        const l = await lockListing(db, id);
        const { note } = parse(NoteInput, { note: (req.body as { note?: unknown } | undefined)?.note });
        if (l.claimed_by !== u.id) fail(403, "forbidden", "Only the person who claimed this can release it");
        if (l.eff_status !== "claimed") fail(409, "invalid_status", "This food can no longer be released");
        await db.query(
          "UPDATE listings SET status = 'available', claimed_by = NULL, claimed_at = NULL, updated_at = now() WHERE id = $1",
          [id],
        );
        await addEvent(db, id, "available", u.id, note ?? null);
        const name = await userName(db, u.id);
        await notify(db, {
          userId: l.donor_id,
          kind: "listing_released",
          title: "Pickup cancelled",
          body: `${name} can't make it. Your food is open again.`,
          link: `/listings/${id}`,
        });
      });
      return view(id, u.id);
    });

    // ------------------------------------------------------------ pickup
    app.post<IdParams>("/listings/:id/pickup", async (req) => {
      const u = requireUser(req);
      const id = req.params.id;
      await withTransaction(pool, async (db) => {
        const l = await lockListing(db, id);
        if (l.claimed_by !== u.id) fail(403, "forbidden", "Only the person who claimed this can mark it picked up");
        if (l.eff_status !== "claimed") fail(409, "invalid_status", "This food is not waiting for pickup");
        await db.query("UPDATE listings SET status = 'picked_up', updated_at = now() WHERE id = $1", [id]);
        await addEvent(db, id, "picked_up", u.id);
        const name = await userName(db, u.id);
        await notify(db, {
          userId: l.donor_id,
          kind: "listing_picked_up",
          title: "Food picked up",
          body: `${name} has picked up ${l.title}.`,
          link: `/listings/${id}`,
        });
      });
      return view(id, u.id);
    });

    // ------------------------------------------------------------ deliver
    app.post<IdParams>("/listings/:id/deliver", async (req) => {
      const u = requireUser(req);
      const id = req.params.id;
      let delivered = 0;
      await withTransaction(pool, async (db) => {
        const l = await lockListing(db, id);
        const data = parse(DeliverInput, req.body);
        if (l.claimed_by !== u.id) fail(403, "forbidden", "Only the person who claimed this can mark it delivered");
        if (l.eff_status !== "picked_up") fail(409, "invalid_status", "Mark the food as picked up first");
        if (data.servingsDelivered > l.servings) {
          throw validationError("More servings than were posted", [
            { path: "servingsDelivered", code: "too_big", message: "More servings than were posted" },
          ]);
        }
        const notes: NewNotification[] = [];
        if (data.requestId !== undefined) {
          const { rows } = isUuid(data.requestId)
            ? await db.query<{ id: string; ngo_id: string; title: string }>(
                `UPDATE requests
                    SET servings_received = servings_received + $2,
                        status = CASE WHEN servings_received + $2 >= servings_needed THEN 'fulfilled' ELSE status END,
                        updated_at = now()
                  WHERE id = $1 AND status = 'open' AND needed_by >= now()
              RETURNING id, ngo_id, title`,
                [data.requestId, data.servingsDelivered],
              )
            : { rows: [] };
          const r = rows[0];
          if (!r) fail(409, "request_closed", "That request is no longer open");
          notes.push({
            userId: r.ngo_id,
            kind: "request_progress",
            title: "Food delivered for your request",
            body: `${data.servingsDelivered} servings: ${r.title}`,
            link: "/requests",
          });
        }
        const photos = data.photo ? [...l.photos, data.photo].slice(0, 4) : l.photos;
        await db.query(
          `UPDATE listings
              SET status = 'delivered', servings_delivered = $2, delivered_to = $3, delivered_at = now(), photos = $4, updated_at = now()
            WHERE id = $1`,
          [id, data.servingsDelivered, data.deliveredTo, photos],
        );
        await addEvent(db, id, "delivered", u.id, `${data.servingsDelivered} servings to ${data.deliveredTo}`);
        notes.push({
          userId: l.donor_id,
          kind: "listing_delivered",
          title: "Delivered!",
          body: `${l.title} reached ${data.servingsDelivered} people.`,
          link: `/listings/${id}`,
        });
        await notify(db, notes);
        delivered = data.servingsDelivered;
      });
      listingsDelivered.inc();
      servingsDelivered.inc(delivered);
      return view(id, u.id);
    });

    // ------------------------------------------------------------ cancel (donor withdraws unclaimed food)
    app.post<IdParams>("/listings/:id/cancel", async (req) => {
      const u = requireUser(req);
      const id = req.params.id;
      await withTransaction(pool, async (db) => {
        const l = await lockListing(db, id);
        const { note } = parse(NoteInput, { note: (req.body as { note?: unknown } | undefined)?.note });
        if (l.donor_id !== u.id) fail(403, "forbidden", "Only the donor can cancel this");
        if (l.eff_status !== "available") fail(409, "invalid_status", "Food that is already claimed can't be cancelled");
        await db.query("UPDATE listings SET status = 'cancelled', updated_at = now() WHERE id = $1", [id]);
        await addEvent(db, id, "cancelled", u.id, note ?? null);
      });
      return view(id, u.id);
    });
  };
