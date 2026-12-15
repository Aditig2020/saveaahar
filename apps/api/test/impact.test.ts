import { Impact } from "@saveaahar/shared";
import { describe, expect, it } from "vitest";
import { DEMO, call, listingInput, login, useApp } from "./helpers.js";

const ctx = useApp();

describe("impact", () => {
  it("adds delivered servings to the history and estimates 0.4 kg per serving", async () => {
    const before = (await call(ctx.app, "GET", "/api/v1/impact")).json() as Impact;
    expect(Impact.parse(before)).toBeTruthy();
    // Seed: 18 delivered servings + 28 days of history (same formula as the web mock).
    let history = 0;
    for (let i = 29; i >= 2; i--) history += 20 + ((i * 37) % 55);
    expect(before.mealsDelivered).toBe(history + 18);
    expect(before.donationsCompleted).toBe(28 + 1);
    expect(before.foodSavedKg).toBe(Math.round(before.mealsDelivered * 0.4));
    expect(before.activeDonors).toBe(3);
    expect(before.activeVolunteers).toBe(2); // Aman (claimed) and Roti Sewa Trust (delivered)
    expect(before.ngosVerified).toBe(1);
    expect(before.last30Days).toHaveLength(30);
    expect(before.last30Days.at(-1)!.day).toBe(new Date().toISOString().slice(0, 10));
    expect(before.cities.map((c) => c.city)).toEqual(["Aligarh", "Hathras"]);
    expect(before.cities.reduce((s, c) => s + c.meals, 0)).toBe(before.mealsDelivered);

    const donor = await login(ctx.app, DEMO.hall);
    const vol = await login(ctx.app, DEMO.volunteer2);
    const { listing } = (await call(ctx.app, "POST", "/api/v1/listings", { token: donor, body: listingInput({ servings: 30 }) })).json();
    await call(ctx.app, "POST", `/api/v1/listings/${listing.id}/claim`, { token: vol });
    await call(ctx.app, "POST", `/api/v1/listings/${listing.id}/pickup`, { token: vol, body: {} });
    await call(ctx.app, "POST", `/api/v1/listings/${listing.id}/deliver`, { token: vol, body: { servingsDelivered: 25, deliveredTo: "Station shelter" } });

    const after = (await call(ctx.app, "GET", "/api/v1/impact")).json() as Impact;
    expect(after.mealsDelivered).toBe(before.mealsDelivered + 25);
    expect(after.donationsCompleted).toBe(before.donationsCompleted + 1);
    expect(after.foodSavedKg).toBe(Math.round(after.mealsDelivered * 0.4));
    expect(after.activeVolunteers).toBe(3);
    expect(after.last30Days.at(-1)!.meals).toBe(before.last30Days.at(-1)!.meals + 25);
  });
});
