import type { FoodRequest, Listing, ListingStatus, TimelineEvent } from "@saveaahar/shared";
import type { Queryable } from "../db/pool.js";

/*
 * Reading listings and requests, and shaping rows into the contract's JSON.
 *
 * "Effective" status: the worker expires listings and closes requests every
 * WORKER_INTERVAL_SECONDS. Between runs, reads already treat an available listing whose pickup
 * window has ended as expired (and an open request past neededBy as closed), the same rule the
 * web app's mock applies, so clients never see stale state and nobody can claim late.
 */

export const KG_PER_SERVING = 0.4;
/** Open requests within this distance of a new listing count as matches (and get notified). */
export const MATCH_RADIUS_KM = 10;

export const LISTING_SELECT = `
  SELECT l.*,
         CASE WHEN l.status = 'available' AND l.pickup_until < now() THEN 'expired' ELSE l.status END AS eff_status,
         d.name AS d_name, d.org_name AS d_org_name, d.donor_kind AS d_donor_kind, d.verified AS d_verified, d.phone AS d_phone,
         c.name AS c_name, c.org_name AS c_org_name, c.verified AS c_verified
    FROM listings l
    JOIN users d ON d.id = l.donor_id
    LEFT JOIN users c ON c.id = l.claimed_by`;

export interface ListingRow {
  id: string;
  donor_id: string;
  title: string;
  description: string;
  food_type: Listing["foodType"];
  category: Listing["category"];
  servings: number;
  pickup_from: Date;
  pickup_until: Date;
  best_before: Date;
  address: string;
  lat: number;
  lng: number;
  photos: string[];
  safety: Listing["safety"];
  show_phone: boolean;
  status: ListingStatus;
  eff_status: ListingStatus;
  claimed_by: string | null;
  claimed_at: Date | null;
  servings_delivered: number | null;
  delivered_to: string | null;
  created_at: Date;
  d_name: string;
  d_org_name: string | null;
  d_donor_kind: Listing["donor"]["donorKind"];
  d_verified: boolean;
  d_phone: string | null;
  c_name: string | null;
  c_org_name: string | null;
  c_verified: boolean | null;
  dist_m?: number;
}

interface EventRow {
  listing_id: string;
  status: ListingStatus;
  at: Date;
  by_user: string | null;
  note: string | null;
}

export async function loadTimelines(db: Queryable, ids: string[]): Promise<Map<string, TimelineEvent[]>> {
  const out = new Map<string, TimelineEvent[]>();
  if (ids.length === 0) return out;
  const { rows } = await db.query<EventRow>(
    "SELECT listing_id, status, at, by_user, note FROM listing_events WHERE listing_id = ANY($1::uuid[]) ORDER BY listing_id, at, id",
    [ids],
  );
  for (const r of rows) {
    const list = out.get(r.listing_id) ?? [];
    list.push({ status: r.status, at: r.at.toISOString(), by: r.by_user, note: r.note });
    out.set(r.listing_id, list);
  }
  return out;
}

export const roundKm = (metres: number) => Math.round(metres / 100) / 10;

/** Shape a row for a given viewer. The donor's phone goes only to the donor, and to the
 *  active claimer if the donor allowed it; showPhoneToVolunteer is only sent to the donor. */
export function toListing(row: ListingRow, timeline: TimelineEvent[], viewerId: string | null): Listing {
  const status = row.eff_status;
  const isDonor = viewerId !== null && viewerId === row.donor_id;
  const isClaimer =
    viewerId !== null && row.claimed_by === viewerId && (status === "claimed" || status === "picked_up");
  const events = [...timeline];
  if (status === "expired" && row.status === "available" && events.at(-1)?.status !== "expired") {
    // The worker has not recorded the expiry yet; show it the way it will be recorded.
    events.push({ status: "expired", at: row.pickup_until.toISOString(), by: null, note: null });
  }
  const listing: Listing = {
    id: row.id,
    title: row.title,
    description: row.description,
    foodType: row.food_type,
    category: row.category,
    servings: row.servings,
    pickupFrom: row.pickup_from.toISOString(),
    pickupUntil: row.pickup_until.toISOString(),
    bestBefore: row.best_before.toISOString(),
    location: { address: row.address, lat: row.lat, lng: row.lng },
    photos: row.photos,
    safety: row.safety,
    status,
    donor: {
      id: row.donor_id,
      name: row.d_name,
      orgName: row.d_org_name,
      donorKind: row.d_donor_kind,
      verified: row.d_verified,
      phone: isDonor || (isClaimer && row.show_phone) ? row.d_phone : null,
    },
    claimedBy:
      row.claimed_by && row.c_name !== null
        ? { id: row.claimed_by, name: row.c_name, orgName: row.c_org_name, verified: Boolean(row.c_verified) }
        : null,
    servingsDelivered: row.servings_delivered,
    deliveredTo: row.delivered_to,
    distanceKm: row.dist_m === undefined ? null : roundKm(row.dist_m),
    timeline: events,
    createdAt: row.created_at.toISOString(),
  };
  if (isDonor) listing.showPhoneToVolunteer = row.show_phone;
  return listing;
}

/** Shape many rows, loading all their timelines in one query. */
export async function toListings(db: Queryable, rows: ListingRow[], viewerId: string | null): Promise<Listing[]> {
  const timelines = await loadTimelines(db, rows.map((r) => r.id));
  return rows.map((r) => toListing(r, timelines.get(r.id) ?? [], viewerId));
}

export async function getListing(db: Queryable, id: string, viewerId: string | null): Promise<Listing | null> {
  const { rows } = await db.query<ListingRow>(`${LISTING_SELECT} WHERE l.id = $1`, [id]);
  const row = rows[0];
  if (!row) return null;
  const [listing] = await toListings(db, [row], viewerId);
  return listing ?? null;
}

/** Record a status change on the listing's timeline. */
export async function addEvent(db: Queryable, listingId: string, status: ListingStatus, by: string | null, note: string | null = null) {
  await db.query("INSERT INTO listing_events (listing_id, status, by_user, note) VALUES ($1, $2, $3, $4)", [listingId, status, by, note]);
}

// ---------------------------------------------------------------- requests

export const REQUEST_SELECT = `
  SELECT r.*,
         CASE WHEN r.status = 'open' AND r.needed_by < now() THEN 'closed' ELSE r.status END AS eff_status,
         u.name AS n_name, u.org_name AS n_org_name, u.verified AS n_verified
    FROM requests r
    JOIN users u ON u.id = r.ngo_id`;

export interface RequestRow {
  id: string;
  ngo_id: string;
  title: string;
  servings_needed: number;
  servings_received: number;
  needed_by: Date;
  food_type: FoodRequest["foodType"];
  address: string;
  lat: number;
  lng: number;
  notes: string;
  eff_status: FoodRequest["status"];
  created_at: Date;
  n_name: string;
  n_org_name: string | null;
  n_verified: boolean;
  dist_m?: number;
}

export function toRequest(row: RequestRow): FoodRequest {
  return {
    id: row.id,
    title: row.title,
    servingsNeeded: row.servings_needed,
    servingsReceived: row.servings_received,
    neededBy: row.needed_by.toISOString(),
    foodType: row.food_type,
    location: { address: row.address, lat: row.lat, lng: row.lng },
    notes: row.notes,
    status: row.eff_status,
    ngo: { id: row.ngo_id, name: row.n_name, orgName: row.n_org_name, verified: row.n_verified },
    distanceKm: row.dist_m === undefined ? null : roundKm(row.dist_m),
    createdAt: row.created_at.toISOString(),
  };
}
