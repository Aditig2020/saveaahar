import { hashPassword } from "../lib/auth.js";
import { withTransaction, type Pool } from "./pool.js";

/*
 * Demo data matching the web app's mock seed (apps/web/src/api/mockSeed.ts): the same people,
 * listings, requests, pending verifications and a month of delivery history around Aligarh.
 * Every demo account uses the password "password123". All names are made up.
 *
 * Re-running replaces the demo data: users with an @demo.saveaahar.in email (and, through
 * ON DELETE CASCADE, everything they own) and impact_history rows with source = 'demo'.
 */

export const DEMO_PASSWORD = "password123";
export const DEMO_DOMAIN = "demo.saveaahar.in";

type Key = "donor" | "hall" | "hostel" | "vol" | "vol2" | "ngo" | "ngo2" | "admin";

interface DemoUser {
  key: Key;
  name: string;
  email: string;
  role: "donor" | "volunteer" | "ngo" | "admin";
  phone: string | null;
  orgName: string | null;
  donorKind: string | null;
  verified: boolean;
  home: [number, number] | null;
}

const USERS: DemoUser[] = [
  { key: "donor", name: "Rakesh Gupta", email: "donor@demo.saveaahar.in", role: "donor", phone: "+91 98765 43210", orgName: "Annapurna Family Restaurant", donorKind: "restaurant", verified: true, home: [27.8891, 78.0868] },
  { key: "hall", name: "Suresh Agarwal", email: "hall@demo.saveaahar.in", role: "donor", phone: "+91 91234 56780", orgName: "Shubh Vivah Marriage Hall", donorKind: "marriage_hall", verified: true, home: [27.9035, 78.1002] },
  { key: "hostel", name: "Meena Sharma", email: "hostel@demo.saveaahar.in", role: "donor", phone: null, orgName: "Green Valley Girls Hostel", donorKind: "hostel_pg", verified: false, home: [27.9152, 78.0771] },
  { key: "vol", name: "Aman Verma", email: "volunteer@demo.saveaahar.in", role: "volunteer", phone: "+91 99887 76655", orgName: null, donorKind: null, verified: false, home: [27.8974, 78.088] },
  { key: "vol2", name: "Neha Khan", email: "volunteer2@demo.saveaahar.in", role: "volunteer", phone: null, orgName: null, donorKind: null, verified: false, home: [27.9101, 78.0805] },
  { key: "ngo", name: "Farhan Ali", email: "ngo@demo.saveaahar.in", role: "ngo", phone: "+91 90000 11122", orgName: "Roti Sewa Trust", donorKind: null, verified: true, home: [27.8842, 78.0731] },
  { key: "ngo2", name: "Kavita Singh", email: "shelter@demo.saveaahar.in", role: "ngo", phone: null, orgName: "Aasra Night Shelter", donorKind: null, verified: false, home: [27.8925, 78.0955] },
  { key: "admin", name: "SaveAahar Admin", email: "admin@demo.saveaahar.in", role: "admin", phone: null, orgName: null, donorKind: null, verified: false, home: null },
];

const MIN = 60_000;
const HR = 60 * MIN;
const DAY = 24 * HR;

export interface SeedResult {
  users: Record<Key, string>;
  listings: Record<"restaurant" | "hall" | "hostel" | "claimed" | "delivered", string>;
  requests: Record<"shelter" | "trust", string>;
}

export async function seedDemo(pool: Pool, now = Date.now()): Promise<SeedResult> {
  const iso = (ms: number) => new Date(ms).toISOString();
  const hash = await hashPassword(DEMO_PASSWORD, 10);

  return withTransaction(pool, async (db) => {
    await db.query("DELETE FROM users WHERE email LIKE $1", [`%@${DEMO_DOMAIN}`]);
    await db.query("DELETE FROM impact_history WHERE source = 'demo'");

    const users = {} as Record<Key, string>;
    for (const u of USERS) {
      const { rows } = await db.query<{ id: string }>(
        `INSERT INTO users (name, email, password_hash, role, phone, city, org_name, donor_kind, verified, lang, home_lat, home_lng, notify_radius_km, created_at, email_verified_at)
         VALUES ($1, $2, $3, $4, $5, 'Aligarh', $6, $7, $8, 'en', $9, $10, 10, $11, $11) RETURNING id`,
        [u.name, u.email, hash, u.role, u.phone, u.orgName, u.donorKind, u.verified, u.home?.[0] ?? null, u.home?.[1] ?? null, iso(now - 40 * DAY)],
      );
      users[u.key] = rows[0]!.id;
    }

    const safety = (preparedAt: number, allergens: string[] = [], keptAtSafeTemp = true) =>
      JSON.stringify({ preparedAt: iso(preparedAt), keptCovered: true, keptAtSafeTemp, noSpoilage: true, hygienicContainers: true, allergens });

    interface L {
      key: keyof SeedResult["listings"];
      donor: Key;
      title: string;
      description: string;
      foodType: string;
      category: string;
      servings: number;
      from: number;
      until: number;
      bestBefore: number;
      address: string;
      lat: number;
      lng: number;
      safety: string;
      status: string;
      claimedBy?: Key;
      claimedAt?: number;
      delivered?: { servings: number; to: string; at: number };
      createdAt: number;
      events: [string, number, Key, string | null][];
    }
    const restaurantAddr = "Annapurna Family Restaurant, Marris Road, Aligarh";
    const listingsData: L[] = [
      {
        key: "restaurant", donor: "donor", title: "Dal makhani, jeera rice and rotis",
        description: "Lunch buffet leftovers, untouched. Packed in foil trays.", foodType: "veg", category: "cooked", servings: 25,
        from: now - 20 * MIN, until: now + 95 * MIN, bestBefore: now + 4 * HR, address: restaurantAddr, lat: 27.8891, lng: 78.0868,
        safety: safety(now - 90 * MIN, ["milk"]), status: "available", createdAt: now - 25 * MIN,
        events: [["available", now - 25 * MIN, "donor", null]],
      },
      {
        key: "hall", donor: "hall", title: "Wedding dinner: paneer, pulao, puri and halwa",
        description: "Extra food from last night's reception, kept in the cold room. Bring your own containers if you can.",
        foodType: "veg", category: "cooked", servings: 120, from: now - 10 * MIN, until: now + 3 * HR, bestBefore: now + 5 * HR,
        address: "Shubh Vivah Marriage Hall, Ramghat Road, Aligarh", lat: 27.9035, lng: 78.1002,
        safety: safety(now - 3 * HR, ["milk", "gluten"]), status: "available", createdAt: now - 15 * MIN,
        events: [["available", now - 15 * MIN, "hall", null]],
      },
      {
        key: "hostel", donor: "hostel", title: "Packed bread loaves and bananas",
        description: "Breakfast surplus from the hostel mess. Sealed bread, fresh bananas.", foodType: "vegan", category: "bakery",
        servings: 30, from: now + 30 * MIN, until: now + 6 * HR, bestBefore: now + 30 * HR,
        address: "Green Valley Girls Hostel, Civil Lines, Aligarh", lat: 27.9152, lng: 78.0771,
        safety: safety(now - 2 * HR, ["gluten"], false), status: "available", createdAt: now - 5 * MIN,
        events: [["available", now - 5 * MIN, "hostel", null]],
      },
      {
        key: "claimed", donor: "donor", title: "Chicken biryani", description: "Catering order that was over-made. Sealed handi.",
        foodType: "nonveg", category: "cooked", servings: 40, from: now - 60 * MIN, until: now + 60 * MIN, bestBefore: now + 3 * HR,
        address: restaurantAddr, lat: 27.8891, lng: 78.0868, safety: safety(now - 2 * HR), status: "claimed",
        claimedBy: "vol", claimedAt: now - 30 * MIN, createdAt: now - 70 * MIN,
        events: [["available", now - 70 * MIN, "donor", null], ["claimed", now - 30 * MIN, "vol", null]],
      },
      {
        key: "delivered", donor: "donor", title: "Veg thali packets", description: "Office lunch order cancelled at the last minute.",
        foodType: "veg", category: "cooked", servings: 18, from: now - DAY - 3 * HR, until: now - DAY - HR, bestBefore: now - DAY + HR,
        address: restaurantAddr, lat: 27.8891, lng: 78.0868, safety: safety(now - DAY - 4 * HR), status: "delivered",
        claimedBy: "ngo", claimedAt: now - DAY - 170 * MIN,
        delivered: { servings: 18, to: "Roti Sewa Trust community kitchen, Sasni Gate", at: now - DAY - 90 * MIN },
        createdAt: now - DAY - 3 * HR,
        events: [
          ["available", now - DAY - 3 * HR, "donor", null],
          ["claimed", now - DAY - 170 * MIN, "ngo", null],
          ["picked_up", now - DAY - 130 * MIN, "ngo", null],
          ["delivered", now - DAY - 90 * MIN, "ngo", "18 servings to Roti Sewa Trust community kitchen, Sasni Gate"],
        ],
      },
    ];

    const listings = {} as SeedResult["listings"];
    for (const l of listingsData) {
      const { rows } = await db.query<{ id: string }>(
        `INSERT INTO listings (donor_id, title, description, food_type, category, servings, pickup_from, pickup_until, best_before,
                               address, lat, lng, photos, safety, show_phone, status, claimed_by, claimed_at,
                               servings_delivered, delivered_to, delivered_at, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, '{}', $13, true, $14, $15, $16, $17, $18, $19, $20, $20)
         RETURNING id`,
        [
          users[l.donor], l.title, l.description, l.foodType, l.category, l.servings, iso(l.from), iso(l.until), iso(l.bestBefore),
          l.address, l.lat, l.lng, l.safety, l.status, l.claimedBy ? users[l.claimedBy] : null, l.claimedAt ? iso(l.claimedAt) : null,
          l.delivered?.servings ?? null, l.delivered?.to ?? null, l.delivered ? iso(l.delivered.at) : null, iso(l.createdAt),
        ],
      );
      const id = rows[0]!.id;
      listings[l.key] = id;
      for (const [status, at, by, note] of l.events) {
        await db.query("INSERT INTO listing_events (listing_id, status, at, by_user, note) VALUES ($1, $2, $3, $4, $5)", [id, status, iso(at), users[by], note]);
      }
    }

    const requests = {} as SeedResult["requests"];
    const requestData = [
      { key: "shelter" as const, ngo: "ngo2" as const, title: "Dinner for 50 people at the night shelter", needed: 50, received: 0, neededBy: now + 4 * HR, foodType: "veg", address: "Aasra Night Shelter, near Railway Road, Aligarh", lat: 27.8925, lng: 78.0955, notes: "Soft food please, many elderly guests.", createdAt: now - 2 * HR },
      { key: "trust" as const, ngo: "ngo" as const, title: "Lunch for 80 children", needed: 80, received: 18, neededBy: now + 20 * HR, foodType: null, address: "Roti Sewa Trust community kitchen, Sasni Gate, Aligarh", lat: 27.8842, lng: 78.0731, notes: "", createdAt: now - 26 * HR },
    ];
    for (const r of requestData) {
      const { rows } = await db.query<{ id: string }>(
        `INSERT INTO requests (ngo_id, title, servings_needed, servings_received, needed_by, food_type, address, lat, lng, notes, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) RETURNING id`,
        [users[r.ngo], r.title, r.needed, r.received, iso(r.neededBy), r.foodType, r.address, r.lat, r.lng, r.notes, iso(r.createdAt)],
      );
      requests[r.key] = rows[0]!.id;
    }

    await db.query(
      `INSERT INTO verifications (user_id, registration_number, fssai_number, website, note, created_at) VALUES
         ($1, 'UP/2021/0281734', NULL, NULL, 'Registered trust running a 40-bed night shelter.', $3),
         ($2, 'HOSTEL-ALG-1142', '12722999000123', NULL, '', $4)`,
      [users.ngo2, users.hostel, iso(now - 5 * HR), iso(now - 3 * HR)],
    );

    const notes: [Key, string, string, string, string, boolean, number][] = [
      ["vol", "listing_nearby", "New food near you", "Wedding dinner: paneer, pulao, puri and halwa · 120 servings", `/listings/${listings.hall}`, false, now - 15 * MIN],
      ["donor", "listing_claimed", "Your food was claimed", "Aman Verma will pick up Chicken biryani.", `/listings/${listings.claimed}`, false, now - 30 * MIN],
      ["donor", "listing_delivered", "Delivered!", "Veg thali packets reached 18 people.", `/listings/${listings.delivered}`, true, now - DAY],
    ];
    for (const [user, kind, title, body, link, read, at] of notes) {
      // Seeded notifications are in-app only; no outbox rows, so the worker does not email demo addresses.
      await db.query("INSERT INTO notifications (user_id, kind, title, body, link, read, created_at) VALUES ($1, $2, $3, $4, $5, $6, $7)", [users[user], kind, title, body, link, read, iso(at)]);
    }

    // A month of earlier deliveries for the impact chart (same formula as the mock).
    const days: string[] = [];
    const meals: number[] = [];
    const cities: string[] = [];
    for (let i = 29; i >= 2; i--) {
      days.push(new Date(now - i * DAY).toISOString().slice(0, 10));
      meals.push(20 + ((i * 37) % 55));
      cities.push(i % 5 === 0 ? "Hathras" : "Aligarh");
    }
    await db.query(
      "INSERT INTO impact_history (day, meals, city, source) SELECT d, m, c, 'demo' FROM unnest($1::date[], $2::int[], $3::text[]) AS t(d, m, c)",
      [days, meals, cities],
    );

    return { users, listings, requests };
  });
}
