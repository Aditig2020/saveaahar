import { lazy, Suspense, type ComponentProps } from "react";
import { Skeleton } from "./Feedback";
import "../styles/parts/maps.css";

// Leaflet is only loaded when a map is actually shown.
const LazyMapView = lazy(() => import("./map/MapView"));
const LazyPickerMap = lazy(() => import("./map/PickerMap"));

export type { MapMarker } from "./map/MapView";

export function MapView(props: ComponentProps<typeof LazyMapView>) {
  return (
    <Suspense fallback={<div className="map map-loading"><Skeleton lines={2} /></div>}>
      <LazyMapView {...props} />
    </Suspense>
  );
}

export function PickerMap(props: ComponentProps<typeof LazyPickerMap>) {
  return (
    <Suspense fallback={<div className="map map-small map-loading"><Skeleton lines={2} /></div>}>
      <LazyPickerMap {...props} />
    </Suspense>
  );
}
