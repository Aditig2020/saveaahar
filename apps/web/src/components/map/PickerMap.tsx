import { useEffect, useMemo } from "react";
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from "react-leaflet";
import type { LeafletEvent, Marker as LMarker } from "leaflet";
import type { LatLng } from "../../lib/geo";
import { OSM_ATTRIBUTION, OSM_TILES, pinIcon } from "./leafletSetup";

function Follow({ value }: { value: LatLng }) {
  const map = useMap();
  useEffect(() => {
    map.panTo([value.lat, value.lng]);
  }, [map, value.lat, value.lng]);
  return null;
}

function ClickToMove({ onChange }: { onChange: (p: LatLng) => void }) {
  useMapEvents({ click: (e) => onChange({ lat: e.latlng.lat, lng: e.latlng.lng }) });
  return null;
}

/** Map with a pin you can drag (or tap the map to move it). */
export default function PickerMap({ value, onChange, label }: { value: LatLng; onChange: (p: LatLng) => void; label: string }) {
  const handlers = useMemo(
    () => ({
      dragend: (e: LeafletEvent) => {
        const ll = (e.target as LMarker).getLatLng();
        onChange({ lat: ll.lat, lng: ll.lng });
      },
    }),
    [onChange],
  );
  return (
    <div className="map map-small" role="region" aria-label={label}>
      <MapContainer center={[value.lat, value.lng]} zoom={15} scrollWheelZoom={false} style={{ height: "100%", width: "100%" }}>
        <TileLayer url={OSM_TILES} attribution={OSM_ATTRIBUTION} />
        <Follow value={value} />
        <ClickToMove onChange={onChange} />
        <Marker position={[value.lat, value.lng]} draggable icon={pinIcon("pick")} eventHandlers={handlers} title={label} alt={label} />
      </MapContainer>
    </div>
  );
}
