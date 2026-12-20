import { useState } from "react";
import { useNavigate } from "react-router";
import { useApi } from "../api/context";
import { ClaimButton } from "../components/ClaimButton";
import { Alert, EmptyState, ErrorState, SkeletonList } from "../components/Feedback";
import { Icon } from "../components/Icon";
import { ListingCard } from "../components/ListingCard";
import { MapView } from "../components/Maps";
import { CenterLine } from "../components/SearchBar";
import { RADII, useSearchCenter } from "../hooks/useSearchCenter";
import { useQuery } from "../hooks/useQuery";
import { useI18n } from "../i18n";
import "../styles/screens/near.css";

export default function FoodNearMe() {
  const api = useApi();
  const { t } = useI18n();
  const navigate = useNavigate();
  const search = useSearchCenter();
  const [radius, setRadius] = useState<number>(search.initialRadius);
  const [vegOnly, setVegOnly] = useState(false);
  const [view, setView] = useState<"list" | "map">("list");
  const [conflict, setConflict] = useState<string | null>(null);
  const { center } = search;
  const key = `${center.lat.toFixed(4)},${center.lng.toFixed(4)},${radius},${vegOnly ? "veg" : "all"}`;
  const { data, error, loading, reload } = useQuery(
    () => api.listings.nearby({ lat: center.lat, lng: center.lng, radiusKm: radius, vegOnly }),
    key,
    { pollMs: 30_000 },
  );
  const listings = data?.listings ?? [];

  return (
    <div className="page">
      <div className="page-head">
        <h1>{t("near.title")}</h1>
        <div className="seg" role="group" aria-label={t("near.view")}>
          <button type="button" aria-pressed={view === "list"} className={view === "list" ? "is-active" : undefined} onClick={() => setView("list")}>
            <Icon name="list" size={18} /> {t("near.list")}
          </button>
          <button type="button" aria-pressed={view === "map"} className={view === "map" ? "is-active" : undefined} onClick={() => setView("map")}>
            <Icon name="map" size={18} /> {t("near.map")}
          </button>
        </div>
      </div>

      <div className="filters card">
        <CenterLine source={search.source} geoStatus={search.geoStatus} onLocate={search.locate} />
        <div className="filter-row">
          <label className="filter">
            <span>{t("near.radius")}</span>
            <select value={radius} onChange={(e) => setRadius(Number(e.target.value))}>
              {RADII.map((r) => (
                <option key={r} value={r}>
                  {t("near.km", { n: r })}
                </option>
              ))}
            </select>
          </label>
          <label className="switch">
            <input type="checkbox" checked={vegOnly} onChange={(e) => setVegOnly(e.target.checked)} />
            <span className="switch-track" aria-hidden="true" />
            <span>{t("near.vegOnly")}</span>
          </label>
        </div>
      </div>

      {conflict && <Alert tone="warn">{conflict}</Alert>}

      {loading && !data ? (
        <SkeletonList />
      ) : error && !data ? (
        <ErrorState error={error} onRetry={() => reload()} />
      ) : (
        <>
          <p className="result-count" aria-live="polite">
            {t("near.count", { n: listings.length })}
          </p>
          {view === "map" && (
            <MapView
              center={center}
              radiusKm={radius}
              label={t("near.mapLabel")}
              openLabel={t("near.open")}
              markers={listings.map((l) => ({
                id: l.id,
                lat: l.location.lat,
                lng: l.location.lng,
                kind: "food" as const,
                title: l.title,
                subtitle: `${t("listing.servings", { n: l.servings })} · ${l.donor.orgName ?? l.donor.name}`,
              }))}
              onOpen={(m) => navigate(`/listings/${m.id}`)}
            />
          )}
          {listings.length === 0 ? (
            <EmptyState icon="pin" title={t("near.emptyTitle")}>
              {t("near.emptyBody")}
            </EmptyState>
          ) : (
            <div className="card-list" data-reveal="stagger">
              {listings.map((l) => (
                <ListingCard key={l.id} listing={l}>
                  <ClaimButton
                    listing={l}
                    onClaimed={(cl) => navigate(`/listings/${cl.id}`)}
                    onConflict={(msg) => {
                      setConflict(msg);
                      void reload(true);
                    }}
                  />
                </ListingCard>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
