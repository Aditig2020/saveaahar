import L from "leaflet";
import "leaflet/dist/leaflet.css";
import "../../styles/parts/maps.css";

export const OSM_TILES = "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";
export const OSM_ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

/** CSS-drawn pins, so we never depend on Leaflet's image paths. */
export function pinIcon(kind: "food" | "request" | "me" | "pick", label?: string): L.DivIcon {
  return L.divIcon({
    className: `map-pin map-pin-${kind}`,
    html: `<span class="map-pin-shape">${label ? `<span class="map-pin-label">${label}</span>` : ""}</span>`,
    iconSize: [30, 40],
    iconAnchor: [15, 38],
    popupAnchor: [0, -34],
  });
}
