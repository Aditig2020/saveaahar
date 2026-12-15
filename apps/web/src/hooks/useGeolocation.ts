import { useCallback, useState } from "react";
import type { LatLng } from "../lib/geo";

export type GeoStatus = "idle" | "asking" | "ok" | "denied" | "unavailable";

/** Ask the browser for the current position, only when the person taps a button. */
export function useGeolocation() {
  const [status, setStatus] = useState<GeoStatus>("idle");
  const [position, setPosition] = useState<LatLng | null>(null);

  const request = useCallback((): Promise<LatLng | null> => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setStatus("unavailable");
      return Promise.resolve(null);
    }
    setStatus("asking");
    return new Promise((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (p) => {
          const pos = { lat: p.coords.latitude, lng: p.coords.longitude };
          setPosition(pos);
          setStatus("ok");
          resolve(pos);
        },
        (err) => {
          setStatus(err.code === err.PERMISSION_DENIED ? "denied" : "unavailable");
          resolve(null);
        },
        { enableHighAccuracy: true, timeout: 15_000, maximumAge: 60_000 },
      );
    });
  }, []);

  return { status, position, request };
}
