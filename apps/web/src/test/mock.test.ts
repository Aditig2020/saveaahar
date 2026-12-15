import { ApiRequestError } from "@saveaahar/shared";
import { describe, expect, it } from "vitest";
import { createMockStore } from "../api/mock";
import { mockClient, signedInAs } from "./utils";

const hours = (h: number) => new Date(Date.now() + h * 3600_000).toISOString();

const validListing = {
  title: "Rajma chawal",
  foodType: "veg" as const,
  category: "cooked" as const,
  servings: 20,
  pickupFrom: hours(0),
  pickupUntil: hours(2),
  bestBefore: hours(4),
  location: { address: "Near Centre Point, Aligarh", lat: 27.8974, lng: 78.088 },
  safety: { preparedAt: hours(-1), keptCovered: true, keptAtSafeTemp: true, noSpoilage: true, hygienicContainers: true },
};

describe("mock API follows the contract", () => {
  it("returns 401 for me.get when signed out", async () => {
    await expect(mockClient().me.get()).rejects.toMatchObject({ status: 401 });
  });

  it("validates input with the shared schemas (cooked food needs every check)", async () => {
    const donor = await signedInAs("donor@demo.saveaahar.in");
    const err = await donor.listings
      .create({ ...validListing, safety: { ...validListing.safety, noSpoilage: false } })
      .catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiRequestError);
    expect(err).toMatchObject({ status: 400, code: "validation_error" });
  });

  it("lets only one of two simultaneous claims win", async () => {
    const store = createMockStore();
    const a = await signedInAs("volunteer@demo.saveaahar.in", store);
    const b = await signedInAs("volunteer2@demo.saveaahar.in", store);
    const results = await Promise.allSettled([a.listings.claim("l_hall"), b.listings.claim("l_hall")]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const lost = results.find((r) => r.status === "rejected") as PromiseRejectedResult;
    expect(lost.reason).toMatchObject({ status: 409 });
  });

  it("moves strictly available → claimed → picked_up → delivered, and counts impact", async () => {
    const store = createMockStore();
    const donor = await signedInAs("donor@demo.saveaahar.in", store);
    const vol = await signedInAs("volunteer@demo.saveaahar.in", store);
    const before = await vol.impact();
    const { listing, matchedRequests } = await donor.listings.create(validListing);
    expect(matchedRequests).toBeGreaterThanOrEqual(1); // the night shelter wants veg food nearby

    await expect(vol.listings.deliver(listing.id, { servingsDelivered: 5, deliveredTo: "Shelter" })).rejects.toMatchObject({ status: 403 });
    await vol.listings.claim(listing.id);
    await expect(vol.listings.deliver(listing.id, { servingsDelivered: 5, deliveredTo: "Shelter" })).rejects.toMatchObject({ status: 409 });
    await expect(donor.listings.cancel(listing.id)).rejects.toMatchObject({ status: 409 });

    const claimed = await vol.listings.get(listing.id);
    expect(claimed.listing.donor.phone).toBe("+91 98765 43210");
    await vol.listings.pickup(listing.id);
    const done = await vol.listings.deliver(listing.id, { servingsDelivered: 20, deliveredTo: "Aasra Night Shelter", requestId: "r_shelter" });
    expect(done.listing.status).toBe("delivered");
    expect(done.listing.timeline.map((e) => e.status)).toEqual(["available", "claimed", "picked_up", "delivered"]);

    const after = await vol.impact();
    expect(after.mealsDelivered).toBe(before.mealsDelivered + 20);
    expect(after.foodSavedKg).toBe(Math.round(after.mealsDelivered * 0.4));
    const shelter = await signedInAs("shelter@demo.saveaahar.in", store);
    const reqs = await shelter.me.requests();
    expect(reqs.requests.find((r) => r.id === "r_shelter")?.servingsReceived).toBe(20);
  });

  it("signs out and marks notifications read", async () => {
    const donor = await signedInAs("donor@demo.saveaahar.in");
    await donor.me.markNotificationsRead();
    expect((await donor.me.notifications()).unread).toBe(0);
    await donor.auth.logout();
    await expect(donor.me.get()).rejects.toMatchObject({ status: 401 });
  });

  it("hides the donor's phone from anyone but the claimer", async () => {
    const vol = await signedInAs("volunteer2@demo.saveaahar.in");
    const { listing } = await vol.listings.get("l_claimed");
    expect(listing.donor.phone).toBeNull();
  });
});
