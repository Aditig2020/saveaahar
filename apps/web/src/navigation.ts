import type { Role } from "@saveaahar/shared";
import type { IconName } from "./components/Icon";
import type { MessageKey } from "./i18n";

export interface NavItem {
  to: string;
  labelKey: MessageKey;
  icon: IconName;
  /** Who sees this item. "all" includes signed-out visitors. */
  roles: Role[] | "all";
}

/** Main navigation, by role. The bottom bar on phones shows the same items. */
export const NAV_ITEMS: NavItem[] = [
  { to: "/donate/new", labelKey: "nav.post", icon: "plus", roles: ["donor"] },
  { to: "/donations", labelKey: "nav.myDonations", icon: "list", roles: ["donor"] },
  { to: "/near", labelKey: "nav.near", icon: "pin", roles: ["volunteer", "ngo"] },
  { to: "/pickups", labelKey: "nav.pickups", icon: "truck", roles: ["volunteer", "ngo"] },
  { to: "/needs", labelKey: "nav.needs", icon: "hands", roles: ["volunteer"] },
  { to: "/requests", labelKey: "nav.requests", icon: "hands", roles: ["ngo"] },
  { to: "/admin", labelKey: "nav.admin", icon: "shield", roles: ["admin"] },
  { to: "/impact", labelKey: "nav.impact", icon: "chart", roles: "all" },

  // ---------------------------------------------------------------------------
  // REWARDS: reserved spot. Donor rewards are still being decided; do not build yet.
  // When ready, add a "nav.rewards" string in src/i18n/en.ts and hi.ts and a /rewards route.
  // { to: "/rewards", labelKey: "nav.rewards", icon: "heart", roles: ["donor"] },
  // ---------------------------------------------------------------------------
];

export function navFor(role: Role | null): NavItem[] {
  return NAV_ITEMS.filter((i) => i.roles === "all" || (role !== null && i.roles.includes(role)));
}

/** Where each role lands after signing in. */
export function roleHome(role: Role): string {
  switch (role) {
    case "donor":
      return "/donations";
    case "volunteer":
    case "ngo":
      return "/near";
    case "admin":
      return "/admin";
  }
}
