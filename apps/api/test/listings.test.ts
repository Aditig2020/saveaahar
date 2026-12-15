import { Listing } from "@saveaahar/shared";
import { describe, expect, it } from "vitest";
import { ALIGARH, DEMO, at, call, listingInput, login, useApp } from "./helpers.js";

const ctx = useApp();

async function notificationsOf(email: string) {
  const token = await login(ctx.app, email);
  return (await call(ctx.app, "GET", "/api/v1/me/notifications", { token })).json() as {
    notifications: { kind: string; title: string; body: string; link: string | null; read: boolean }[];
    unread: number;
  };
}

describe("nearby listings", () => {
  it("returns available food within the radius, nearest first, distance rounded to 0.1 km", async () => {
    const res = await call(ctx.app, "GET", "/api/v1/listings", { query: { ...ALIGARH, radiusKm: 10 } });
    expect(res.statusCode).toBe(200);
    const { listings } = res.json() as { listings: Listing[] };
    expect(listings.map((l) => l.id)).toEqual([ctx.seed.listings.restaurant, ctx.seed.listings.hall, ctx.seed.listings.hostel]);
    for (const l of listings) {
      expect(Listing.parse(l)).toBeTruthy();
      expect(l.status).toBe("available");
      expect(Math.round(l.distanceKm! * 10) / 10).toBe(l.distanceKm);
      expect(l.donor.phone).toBeNull(); // anonymous viewer
      expect(l).not.toHaveProperty("showPhoneToVolunteer");
    }
    expect(listings[0]!.distanceKm).toBeCloseTo(0.9, 5);
    expect(listings[1]!.distanceKm).toBeCloseTo(1.4, 5);
    expect(listings[2]!.distanceKm).toBeCloseTo(2.3, 5);
  });

  it("respects the radius and limit", async () => {
    const one = (await call(ctx.app, "GET", "/api/v1/listings", { query: { ...ALIGARH, radiusKm: 1 } })).json().listings;
    expect(one.map((l: Listing) => l.id)).toEqual([ctx.seed.listings.restaurant]);
    const two = (await call(ctx.app, "GET", "/api/v1/listings", { query: { ...ALIGARH, radiusKm: 2 } })).json().listings;
    expect(two).toHaveLength(2);
    const limited = (await call(ctx.app, "GET", "/api/v1/listings", { query: { ...ALIGARH, radiusKm: 10, limit: 1 } })).json().listings;
    expect(limited).toHaveLength(1);
    const far = (await call(ctx.app, "GET", "/api/v1/listings", { query: { lat: 28.6139, lng: 77.209, radiusKm: 50 } })).json().listings;
    expect(far).toEqual([]); // Delhi is ~120 km away
  });

  it("filters by foodType and vegOnly (veg + vegan)", async () => {
    const token = await login(ctx.app, DEMO.donor);
    const created = await call(ctx.app, "POST", "/api/v1/listings", { token, body: listingInput({ title: "Chicken curry", foodType: "nonveg" }) });
    expect(created.statusCode).toBe(201);
    const all = (await call(ctx.app, "GET", "/api/v1/listings", { query: { ...ALIGARH } })).json().listings as Listing[];
    expect(all.map((l) => l.foodType)).toEqual(["nonveg", "veg", "veg", "vegan"]);
    expect(all[0]!.distanceKm).toBe(0);
    const veg = (await call(ctx.app, "GET", "/api/v1/listings", { query: { ...ALIGARH, vegOnly: "true" } })).json().listings as Listing[];
    expect(veg.map((l) => l.foodType).sort()).toEqual(["veg", "veg", "vegan"]);
    const nonveg = (await call(ctx.app, "GET", "/api/v1/listings", { query: { ...ALIGARH, foodType: "nonveg" } })).json().listings as Listing[];
    expect(nonveg.map((l) => l.title)).toEqual(["Chicken curry"]);
  });

  it("hides listings whose pickup window has ended, even before the worker runs", async () => {
    await ctx.pool.query("UPDATE listings SET pickup_from = now() - interval '3 hours', pickup_until = now() - interval '1 minute' WHERE id = $1", [
      ctx.seed.listings.restaurant,
    ]);
    const ids = (await call(ctx.app, "GET", "/api/v1/listings", { query: ALIGARH })).json().listings.map((l: Listing) => l.id);
    expect(ids).not.toContain(ctx.seed.listings.restaurant);
    const one = (await call(ctx.app, "GET", `/api/v1/listings/${ctx.seed.listings.restaurant}`)).json().listing as Listing;
    expect(one.status).toBe("expired");
    expect(one.timeline.at(-1)).toMatchObject({ status: "expired", by: null });
  });

  it("validates the query", async () => {
    const res = await call(ctx.app, "GET", "/api/v1/listings", { query: { lat: 95, lng: 78, radiusKm: 100 } });
    expect(res.statusCode).toBe(400);
    expect(res.json().details.issues.map((i: { path: string }) => i.path).sort()).toEqual(["lat", "radiusKm"]);
  });
});

describe("open requests nearby", () => {
  it("lists open requests by distance; a request with no food type matches any foodType", async () => {
    const res = await call(ctx.app, "GET", "/api/v1/requests", { query: { ...ALIGARH, radiusKm: 10 } });
    const { requests } = res.json();
    expect(requests.map((r: { id: string }) => r.id)).toEqual([ctx.seed.requests.shelter, ctx.seed.requests.trust]);
    expect(requests[0].distanceKm).toBeGreaterThan(0);
    const nonveg = (await call(ctx.app, "GET", "/api/v1/requests", { query: { ...ALIGARH, foodType: "nonveg" } })).json().requests;
    expect(nonveg.map((r: { id: string }) => r.id)).toEqual([ctx.seed.requests.trust]);
  });

  it("lets an NGO post and close requests; others get 403", async () => {
    const ngo = await login(ctx.app, DEMO.ngo);
    const vol = await login(ctx.app, DEMO.volunteer);
    const body = { title: "Breakfast for 30", servingsNeeded: 30, neededBy: at(300), location: { address: "Sasni Gate, Aligarh", ...ALIGARH } };
    expect((await call(ctx.app, "POST", "/api/v1/requests", { token: vol, body })).statusCode).toBe(403);
    const created = await call(ctx.app, "POST", "/api/v1/requests", { token: ngo, body });
    expect(created.statusCode).toBe(201);
    const id = created.json().request.id;
    expect(created.json().request).toMatchObject({ status: "open", servingsReceived: 0, foodType: null, notes: "" });
    expect((await call(ctx.app, "POST", `/api/v1/requests/${id}/close`, { token: vol })).statusCode).toBe(403);
    const closed = await call(ctx.app, "POST", `/api/v1/requests/${id}/close`, { token: ngo });
    expect(closed.json().request.status).toBe("closed");
    expect((await call(ctx.app, "POST", "/api/v1/requests/nope/close", { token: ngo })).statusCode).toBe(404);
  });
});

describe("creating a listing", () => {
  it("returns the listing and the number of matched requests, and notifies NGOs and nearby people", async () => {
    const token = await login(ctx.app, DEMO.donor);
    const res = await call(ctx.app, "POST", "/api/v1/listings", { token, body: listingInput() });
    expect(res.statusCode).toBe(201);
    const { listing, matchedRequests } = res.json();
    expect(Listing.parse(listing)).toBeTruthy();
    // Shelter (veg, ~0.9 km) and the trust (any food, ~2 km) both match.
    expect(matchedRequests).toBe(2);
    expect(listing).toMatchObject({ status: "available", showPhoneToVolunteer: true, claimedBy: null, distanceKm: null, description: "", photos: [] });
    expect(listing.donor.phone).toBe("+91 98765 43210"); // the donor sees their own phone
    expect(listing.timeline).toHaveLength(1);
    expect(listing.safety.allergens).toEqual([]);

    const shelter = await notificationsOf(DEMO.shelter);
    expect(shelter.notifications[0]).toMatchObject({ kind: "request_match", title: "Food posted near your request", body: "Rajma chawal · 20", link: `/listings/${listing.id}` });
    const vol = await notificationsOf(DEMO.volunteer);
    expect(vol.notifications[0]).toMatchObject({ kind: "listing_nearby", title: "New food near you" });
    // NGOs already told about a matching request don't get a second "nearby" notification.
    const trust = await notificationsOf(DEMO.ngo);
    expect(trust.notifications.filter((n) => n.link === `/listings/${listing.id}`).map((n) => n.kind)).toEqual(["request_match"]);
    // Every in-app notification gets an email outbox row for the worker.
    const { rows } = await ctx.pool.query("SELECT count(*)::int AS n FROM outbox WHERE channel = 'email'");
    expect(rows[0].n).toBe(4);
  });

  it("applies the food-type and time rules for matching", async () => {
    const token = await login(ctx.app, DEMO.donor);
    // Non-veg food only matches the trust's request (any food type).
    const nonveg = await call(ctx.app, "POST", "/api/v1/listings", { token, body: listingInput({ foodType: "nonveg" }) });
    expect(nonveg.json().matchedRequests).toBe(1);
    // Vegan food serves a veg request too.
    const vegan = await call(ctx.app, "POST", "/api/v1/listings", { token, body: listingInput({ foodType: "vegan" }) });
    expect(vegan.json().matchedRequests).toBe(2);
    // Food available only after the shelter's neededBy (4 h) does not match it.
    const late = await call(ctx.app, "POST", "/api/v1/listings", {
      token,
      body: listingInput({ pickupFrom: at(300), pickupUntil: at(400), bestBefore: at(500) }),
    });
    expect(late.json().matchedRequests).toBe(1);
  });

  it("enforces role and the shared schema's rules", async () => {
    const vol = await login(ctx.app, DEMO.volunteer);
    const forbidden = await call(ctx.app, "POST", "/api/v1/listings", { token: vol, body: listingInput() });
    expect(forbidden.statusCode).toBe(403);
    expect(forbidden.json()).toEqual({ error: "forbidden", message: "This action is not available for your account" });
    expect((await call(ctx.app, "POST", "/api/v1/listings", { body: listingInput() })).statusCode).toBe(401);

    const token = await login(ctx.app, DEMO.donor);
    const unsafe = await call(ctx.app, "POST", "/api/v1/listings", {
      token,
      body: listingInput({ safety: { ...listingInput().safety, noSpoilage: false } }),
    });
    expect(unsafe.statusCode).toBe(400);
    expect(unsafe.json().details.issues[0]).toMatchObject({ path: "safety", message: "Cooked food needs every safety check ticked" });

    const past = await call(ctx.app, "POST", "/api/v1/listings", {
      token,
      body: listingInput({ pickupFrom: at(-120), pickupUntil: at(-60), bestBefore: at(-30) }),
    });
    expect(past.statusCode).toBe(400);
    expect(past.json()).toMatchObject({ error: "validation_error", details: { issues: [{ path: "pickupUntil", code: "custom" }] } });
  });
});

describe("claiming", () => {
  it("lets exactly one of many concurrent claims win", async () => {
    const N = 20;
    const ids: string[] = [];
    for (let i = 0; i < N; i++) {
      const { rows } = await ctx.pool.query<{ id: string }>(
        "INSERT INTO users (name, email, password_hash, role, city) VALUES ($1, $2, 'x', 'volunteer', 'Aligarh') RETURNING id",
        [`Racer ${i}`, `racer${i}@example.test`],
      );
      ids.push(rows[0]!.id);
    }
    const listingId = ctx.seed.listings.hall;
    const results = await Promise.all(
      ids.map((id) => call(ctx.app, "POST", `/api/v1/listings/${listingId}/claim`, { token: ctx.app.deps.tokens.sign({ id, role: "volunteer" }) })),
    );
    const codes = results.map((r) => r.statusCode);
    expect(codes.filter((c) => c === 200)).toHaveLength(1);
    expect(codes.filter((c) => c === 409)).toHaveLength(N - 1);
    for (const r of results.filter((x) => x.statusCode === 409)) {
      expect(r.json()).toEqual({ error: "already_claimed", message: "Someone has already claimed this food" });
    }
    const winner = results.find((r) => r.statusCode === 200)!.json().listing as Listing;
    const { rows } = await ctx.pool.query("SELECT claimed_by, status FROM listings WHERE id = $1", [listingId]);
    expect(rows[0]).toEqual({ claimed_by: winner.claimedBy!.id, status: "claimed" });
    const events = await ctx.pool.query("SELECT count(*)::int AS n FROM listing_events WHERE listing_id = $1 AND status = 'claimed'", [listingId]);
    expect(events.rows[0].n).toBe(1);
    const donorNotes = await ctx.pool.query("SELECT count(*)::int AS n FROM notifications WHERE kind = 'listing_claimed' AND link = $1", [`/listings/${listingId}`]);
    expect(donorNotes.rows[0].n).toBe(1);
    const metrics = await call(ctx.app, "GET", "/metrics");
    expect(metrics.body).toMatch(/saveaahar_claim_conflicts_total \d+/);
  });

  it("returns 404 for unknown or malformed ids and 403 for donors", async () => {
    const vol = await login(ctx.app, DEMO.volunteer2);
    expect((await call(ctx.app, "POST", "/api/v1/listings/00000000-0000-0000-0000-000000000000/claim", { token: vol })).statusCode).toBe(404);
    expect((await call(ctx.app, "POST", "/api/v1/listings/l_hall/claim", { token: vol })).json()).toEqual({ error: "not_found", message: "Listing not found" });
    expect((await call(ctx.app, "GET", "/api/v1/listings/l_hall")).statusCode).toBe(404);
    const donor = await login(ctx.app, DEMO.hall);
    expect((await call(ctx.app, "POST", `/api/v1/listings/${ctx.seed.listings.hall}/claim`, { token: donor })).statusCode).toBe(403);
  });

  it("can't claim food whose pickup window has ended", async () => {
    await ctx.pool.query("UPDATE listings SET pickup_from = now() - interval '3 hours', pickup_until = now() - interval '1 minute' WHERE id = $1", [
      ctx.seed.listings.hall,
    ]);
    const vol = await login(ctx.app, DEMO.volunteer2);
    expect((await call(ctx.app, "POST", `/api/v1/listings/${ctx.seed.listings.hall}/claim`, { token: vol })).statusCode).toBe(409);
  });
});

describe("listing lifecycle", () => {
  it("moves available → claimed → picked_up → delivered with permission checks, and fulfils a request", async () => {
    const donor = await login(ctx.app, DEMO.donor);
    const vol = await login(ctx.app, DEMO.volunteer);
    const other = await login(ctx.app, DEMO.volunteer2);
    const shelter = await login(ctx.app, DEMO.shelter);
    const { listing } = (await call(ctx.app, "POST", "/api/v1/listings", { token: donor, body: listingInput({ servings: 60 }) })).json();
    const url = (action: string) => `/api/v1/listings/${listing.id}/${action}`;
    const deliverBody = { servingsDelivered: 50, deliveredTo: "Aasra Night Shelter", requestId: ctx.seed.requests.shelter };

    // Nobody has claimed it yet.
    expect((await call(ctx.app, "POST", url("deliver"), { token: vol, body: deliverBody })).statusCode).toBe(403);
    expect((await call(ctx.app, "POST", url("pickup"), { token: vol, body: {} })).statusCode).toBe(403);
    expect((await call(ctx.app, "POST", url("release"), { token: vol, body: {} })).statusCode).toBe(403);

    const claimed = await call(ctx.app, "POST", url("claim"), { token: vol });
    expect(claimed.statusCode).toBe(200);
    expect(claimed.json().listing).toMatchObject({ status: "claimed", claimedBy: { name: "Aman Verma", verified: false } });
    expect((await call(ctx.app, "POST", url("claim"), { token: other })).statusCode).toBe(409);

    // Wrong order and wrong people.
    const early = await call(ctx.app, "POST", url("deliver"), { token: vol, body: deliverBody });
    expect(early.statusCode).toBe(409);
    expect(early.json()).toEqual({ error: "invalid_status", message: "Mark the food as picked up first" });
    expect((await call(ctx.app, "POST", url("pickup"), { token: other, body: {} })).statusCode).toBe(403);
    const cancel = await call(ctx.app, "POST", url("cancel"), { token: donor, body: {} });
    expect(cancel.statusCode).toBe(409);
    expect(cancel.json().message).toBe("Food that is already claimed can't be cancelled");
    expect((await call(ctx.app, "POST", url("cancel"), { token: vol, body: {} })).statusCode).toBe(403);

    const picked = await call(ctx.app, "POST", url("pickup"), { token: vol, body: {} });
    expect(picked.json().listing.status).toBe("picked_up");
    expect((await call(ctx.app, "POST", url("pickup"), { token: vol, body: {} })).statusCode).toBe(409);
    expect((await call(ctx.app, "POST", url("release"), { token: vol, body: {} })).json()).toEqual({
      error: "invalid_status",
      message: "This food can no longer be released",
    });

    const tooMany = await call(ctx.app, "POST", url("deliver"), { token: vol, body: { ...deliverBody, servingsDelivered: 61 } });
    expect(tooMany.statusCode).toBe(400);
    expect(tooMany.json().details.issues[0]).toMatchObject({ path: "servingsDelivered", code: "too_big" });
    const badReq = await call(ctx.app, "POST", url("deliver"), { token: vol, body: { ...deliverBody, requestId: "r_missing" } });
    expect(badReq.statusCode).toBe(409);
    expect(badReq.json().error).toBe("request_closed");

    const done = await call(ctx.app, "POST", url("deliver"), { token: vol, body: { ...deliverBody, photo: "/uploads/proof.jpg" } });
    expect(done.statusCode).toBe(200);
    const delivered = done.json().listing as Listing;
    expect(delivered).toMatchObject({ status: "delivered", servingsDelivered: 50, deliveredTo: "Aasra Night Shelter", photos: ["/uploads/proof.jpg"] });
    expect(delivered.timeline.map((e) => e.status)).toEqual(["available", "claimed", "picked_up", "delivered"]);
    expect(delivered.timeline.at(-1)!.note).toBe("50 servings to Aasra Night Shelter");
    // After delivery the claimer no longer sees the donor's phone.
    expect(delivered.donor.phone).toBeNull();

    // The shelter asked for 50 servings: its request is now fulfilled.
    const reqs = (await call(ctx.app, "GET", "/api/v1/me/requests", { token: shelter })).json().requests;
    expect(reqs.find((r: { id: string }) => r.id === ctx.seed.requests.shelter)).toMatchObject({ servingsReceived: 50, status: "fulfilled" });
    const shelterNotes = await notificationsOf(DEMO.shelter);
    expect(shelterNotes.notifications[0]).toMatchObject({ kind: "request_progress", body: "50 servings: Dinner for 50 people at the night shelter", link: "/requests" });
    const donorNotes = await notificationsOf(DEMO.donor);
    expect(donorNotes.notifications.slice(0, 3).map((n) => n.kind)).toEqual(["listing_delivered", "listing_picked_up", "listing_claimed"]);
    expect(donorNotes.notifications[0]!.body).toBe(`Rajma chawal reached 50 people.`);

    // A fulfilled request can't take more deliveries.
    const second = (await call(ctx.app, "POST", "/api/v1/listings", { token: donor, body: listingInput() })).json().listing;
    await call(ctx.app, "POST", `/api/v1/listings/${second.id}/claim`, { token: vol });
    await call(ctx.app, "POST", `/api/v1/listings/${second.id}/pickup`, { token: vol, body: {} });
    const closed = await call(ctx.app, "POST", `/api/v1/listings/${second.id}/deliver`, { token: vol, body: { ...deliverBody, servingsDelivered: 5 } });
    expect(closed.statusCode).toBe(409);
    expect(closed.json()).toEqual({ error: "request_closed", message: "That request is no longer open" });
  });

  it("lets the claimer release food back to available, and the donor cancel unclaimed food", async () => {
    const donor = await login(ctx.app, DEMO.donor);
    const vol = await login(ctx.app, DEMO.volunteer);
    const id = ctx.seed.listings.claimed;
    const released = await call(ctx.app, "POST", `/api/v1/listings/${id}/release`, { token: vol, body: { note: "Bike broke down" } });
    expect(released.statusCode).toBe(200);
    expect(released.json().listing).toMatchObject({ status: "available", claimedBy: null });
    expect(released.json().listing.timeline.at(-1)).toMatchObject({ status: "available", note: "Bike broke down" });
    const notes = await notificationsOf(DEMO.donor);
    expect(notes.notifications[0]).toMatchObject({ kind: "listing_released", body: "Aman Verma can't make it. Your food is open again." });

    const cancelled = await call(ctx.app, "POST", `/api/v1/listings/${id}/cancel`, { token: donor, body: { note: "Served to staff" } });
    expect(cancelled.json().listing).toMatchObject({ status: "cancelled" });
    expect((await call(ctx.app, "POST", `/api/v1/listings/${id}/claim`, { token: vol })).statusCode).toBe(409);
    const tooLong = await call(ctx.app, "POST", `/api/v1/listings/${ctx.seed.listings.hall}/cancel`, {
      token: await login(ctx.app, DEMO.hall),
      body: { note: "x".repeat(301) },
    });
    expect(tooLong.statusCode).toBe(400);
  });

  it("lists my donations and my claims", async () => {
    const donor = await login(ctx.app, DEMO.donor);
    const vol = await login(ctx.app, DEMO.volunteer);
    const mine = (await call(ctx.app, "GET", "/api/v1/me/listings", { token: donor })).json().listings as Listing[];
    expect(mine.map((l) => l.id)).toEqual([ctx.seed.listings.restaurant, ctx.seed.listings.claimed, ctx.seed.listings.delivered]);
    expect(mine.every((l) => l.showPhoneToVolunteer === true)).toBe(true);
    const claims = (await call(ctx.app, "GET", "/api/v1/me/claims", { token: vol })).json().listings as Listing[];
    expect(claims.map((l) => l.id)).toEqual([ctx.seed.listings.claimed]);
  });
});

describe("donor phone visibility", () => {
  it("shows the phone only to the donor and the active claimer, if the donor allows it", async () => {
    const id = ctx.seed.listings.claimed;
    const get = async (token?: string) => (await call(ctx.app, "GET", `/api/v1/listings/${id}`, { token })).json().listing as Listing;
    const claimer = await get(await login(ctx.app, DEMO.volunteer));
    expect(claimer.donor.phone).toBe("+91 98765 43210");
    expect(claimer).not.toHaveProperty("showPhoneToVolunteer");
    expect((await get(await login(ctx.app, DEMO.volunteer2))).donor.phone).toBeNull();
    expect((await get()).donor.phone).toBeNull();
    const donorView = await get(await login(ctx.app, DEMO.donor));
    expect(donorView.donor.phone).toBe("+91 98765 43210");
    expect(donorView.showPhoneToVolunteer).toBe(true);
  });

  it("keeps the phone from the claimer when the donor opts out", async () => {
    const donor = await login(ctx.app, DEMO.donor);
    const vol = await login(ctx.app, DEMO.volunteer2);
    const { listing } = (await call(ctx.app, "POST", "/api/v1/listings", { token: donor, body: listingInput({ showPhoneToVolunteer: false }) })).json();
    expect(listing.showPhoneToVolunteer).toBe(false);
    const claimed = (await call(ctx.app, "POST", `/api/v1/listings/${listing.id}/claim`, { token: vol })).json().listing as Listing;
    expect(claimed.donor.phone).toBeNull();
    expect(claimed).not.toHaveProperty("showPhoneToVolunteer");
  });
});
