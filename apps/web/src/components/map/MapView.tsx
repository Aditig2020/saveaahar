import { useEffect } from "react";
import { MapContainer, Marker, Popup, TileLayer, Circle, useMap } from "react-leaflet";
import type { LatLng } from "../../lib/geo";
import { OSM_ATTRIBUTION, OSM_TILES, pinIcon } from "./leafletSetup";

export interface MapMarker {
  id: string;
  lat: number;
  lng: number;
  kind: "food" | "request";
  title: string;
  subtitle?: string;
  href?: string;
}

function Recenter({ center, zoom }: { center: LatLng; zoom: number }) {
  const map = useMap();
  useEffect(() => {
    map.setView([center.lat, center.lng], zoom);
  }, [map, center.lat, center.lng, zoom]);
  return null;
}

export default function MapView({
  center,
  markers,
  radiusKm,
  label,
  openLabel = "Open",
  onOpen,
}: {
  center: LatLng;
  markers: MapMarker[];
  radiusKm?: number;
  label: string;
  openLabel?: string;
  onOpen?: (m: MapMarker) => void;
}) {
  const zoom = radiusKm ? Math.max(10, Math.min(15, Math.round(14 - Math.log2(radiusKm / 2)))) : 14;
  return (
    <div className="map" role="region" aria-label={label}>
      <MapContainer center={[center.lat, center.lng]} zoom={zoom} scrollWheelZoom={false} style={{ height: "100%", width: "100%" }}>
        <TileLayer url={OSM_TILES} attribution={OSM_ATTRIBUTION} />
        <Recenter center={center} zoom={zoom} />
        {radiusKm && <Circle center={[center.lat, center.lng]} radius={radiusKm * 1000} className="map-radius" pathOptions={{ weight: 1.5, fillOpacity: 0.05 }} />}
        <Marker position={[center.lat, center.lng]} icon={pinIcon("me")} keyboard={false} />
        {markers.map((m) => (
          <Marker key={m.id} position={[m.lat, m.lng]} icon={pinIcon(m.kind)} title={m.title} alt={m.title}>
            <Popup>
              <strong>{m.title}</strong>
              {m.subtitle && <div>{m.subtitle}</div>}
              {onOpen && (
                <button type="button" className="btn btn-small btn-primary map-popup-btn" onClick={() => onOpen(m)}>
                  {openLabel}
                </button>
              )}
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
}
