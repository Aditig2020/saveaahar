import { describe, expect, it } from "vitest";
import { CreateListingInput, SignupInput } from "./schemas.js";

const now = Date.now();
const iso = (mins: number) => new Date(now + mins * 60_000).toISOString();

const base = {
  title: "Paneer and rice for 40",
  foodType: "veg",
  category: "cooked",
  servings: 40,
  pickupFrom: iso(0),
  pickupUntil: iso(90),
  bestBefore: iso(240),
  location: { address: "Marris Road, Aligarh", lat: 27.89, lng: 78.08 },
  safety: { preparedAt: iso(-60), keptCovered: true, keptAtSafeTemp: true, noSpoilage: true, hygienicContainers: true },
};

describe("CreateListingInput", () => {
  it("accepts a valid cooked listing and fills defaults", () => {
    const v = CreateListingInput.parse(base);
    expect(v.photos).toEqual([]);
    expect(v.safety.allergens).toEqual([]);
    expect(v.showPhoneToVolunteer).toBe(true);
  });

  it("rejects cooked food without every safety check", () => {
    const r = CreateListingInput.safeParse({ ...base, safety: { ...base.safety, keptCovered: false } });
    expect(r.success).toBe(false);
  });

  it("allows packaged food without the cooked-food checks", () => {
    const r = CreateListingInput.safeParse({ ...base, category: "packaged", safety: { ...base.safety, keptAtSafeTemp: false } });
    expect(r.success).toBe(true);
  });

  it("rejects a pickup window that ends before it starts, or food that spoils before pickup ends", () => {
    expect(CreateListingInput.safeParse({ ...base, pickupUntil: iso(-10) }).success).toBe(false);
    expect(CreateListingInput.safeParse({ ...base, bestBefore: iso(30) }).success).toBe(false);
  });
});

describe("SignupInput", () => {
  it("lower-cases email and only allows public roles", () => {
    const v = SignupInput.parse({ name: "Asha", email: "Asha@Example.COM", password: "longenough", role: "donor", city: "Aligarh" });
    expect(v.email).toBe("asha@example.com");
    expect(SignupInput.safeParse({ name: "X Y", email: "a@b.co", password: "longenough", role: "admin", city: "Agra" }).success).toBe(false);
  });
});
