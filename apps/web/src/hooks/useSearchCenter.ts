import { useState } from "react";
import { DEFAULT_CENTER, type LatLng } from "../lib/geo";
import { useAuth } from "./useAuth";
import { useGeolocation } from "./useGeolocation";

export const RADII = [2, 5, 10, 25, 50] as const;

export type CenterSource = "gps" | "home" | "default";

/** Where we search from: GPS (after a tap), else the person's saved home, else Aligarh. */
export function useSearchCenter() {
  const { user } = useAuth();
  const geo = useGeolocation();
  const home = user?.homeLat != null && user?.homeLng != null ? { lat: user.homeLat, lng: user.homeLng } : null;
  const [gps, setGps] = useState<LatLng | null>(null);
  const center = gps ?? home ?? DEFAULT_CENTER;
  const source: CenterSource = gps ? "gps" : home ? "home" : "default";
  const initialRadius = RADII.find((r) => r >= (user?.notifyRadiusKm ?? 10)) ?? 10;
  return {
    center,
    source,
    geoStatus: geo.status,
    initialRadius,
    locate: async () => {
      const p = await geo.request();
      if (p) setGps(p);
    },
  };
}
