import type { FoodType } from "@saveaahar/shared";
import type { MessageKey } from "../../i18n";

/** The demo's four sample pickups. Shown only to signed-out visitors, always labelled "Sample". */
export const SAMPLE_LISTINGS: { dish: MessageKey; type: FoodType; kind: MessageKey; servings: number; until: [number, number]; left: number }[] = [
  { dish: "landing.sample.dish1", type: "veg", kind: "donorKind.restaurant", servings: 40, until: [22, 30], left: 0.72 },
  { dish: "landing.sample.dish2", type: "veg", kind: "donorKind.marriage_hall", servings: 120, until: [23, 45], left: 0.9 },
  { dish: "landing.sample.dish3", type: "nonveg", kind: "donorKind.hostel_pg", servings: 25, until: [21, 15], left: 0.34 },
  { dish: "landing.sample.dish4", type: "veg", kind: "donorKind.household", servings: 6, until: [21, 0], left: 0.2 },
];

/** Today at hh:mm, as ISO, so sample times format like real ones. */
export function todayAt([h, m]: readonly [number, number]): string {
  const d = new Date();
  d.setHours(h, m, 0, 0);
  return d.toISOString();
}

export function formatKm(km: number, lang: "en" | "hi"): string {
  return new Intl.NumberFormat(lang === "hi" ? "hi-IN" : "en-IN", { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(km);
}

