import type { Listing } from "@saveaahar/shared";

/** Where we are in a listing's pickup window, and how long until the next change. */
export function pickupState(l: Pick<Listing, "pickupFrom" | "pickupUntil">, now: number) {
  const from = new Date(l.pickupFrom).getTime();
  const until = new Date(l.pickupUntil).getTime();
  if (now < from) return { phase: "soon" as const, ms: from - now };
  if (now < until) return { phase: "open" as const, ms: until - now };
  return { phase: "over" as const, ms: 0 };
}
