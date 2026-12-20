import { useState } from "react";
import { Link } from "react-router";
import { useApi } from "../api/context";
import { EmptyState, ErrorState, SkeletonList } from "../components/Feedback";
import { Icon } from "../components/Icon";
import { RequestCard } from "../components/RequestCard";
import { CenterLine } from "../components/SearchBar";
import { RADII, useSearchCenter } from "../hooks/useSearchCenter";
import { useQuery } from "../hooks/useQuery";
import { useI18n } from "../i18n";
import { directionsUrl } from "../lib/geo";
import "../styles/screens/needs.css";

/** Open requests from NGOs and shelters nearby, so volunteers know where food is needed. */
export default function NeedsNearby() {
  const api = useApi();
  const { t } = useI18n();
  const search = useSearchCenter();
  const [radius, setRadius] = useState<number>(Math.max(10, search.initialRadius));
  const { center } = search;
  const { data, error, loading, reload } = useQuery(
    () => api.requests.nearby({ lat: center.lat, lng: center.lng, radiusKm: radius }),
    `${center.lat},${center.lng},${radius}`,
    { pollMs: 60_000 },
  );
  const requests = data?.requests ?? [];

  return (
    <div className="page">
      <h1>{t("needs.title")}</h1>
      <p className="muted">{t("needs.lead")}</p>
      <div className="filters card">
        <CenterLine source={search.source} geoStatus={search.geoStatus} onLocate={search.locate} />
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
      </div>
      {loading && !data ? (
        <SkeletonList count={2} />
      ) : error && !data ? (
        <ErrorState error={error} onRetry={() => reload()} />
      ) : requests.length === 0 ? (
        <EmptyState icon="hands" title={t("needs.emptyTitle")}>
          {t("needs.emptyBody")}
        </EmptyState>
      ) : (
        <div className="card-list">
          {requests.map((r) => (
            <RequestCard key={r.id} request={r}>
              <Link to="/near" className="btn btn-small btn-green">
                <Icon name="bag" size={16} /> {t("needs.findFood")}
              </Link>
              <a className="btn btn-small btn-outline" href={directionsUrl(r.location)} target="_blank" rel="noopener noreferrer">
                <Icon name="route" size={16} /> {t("pickup.directions")}
                <span className="sr-only"> ({t("common.newTab")})</span>
              </a>
            </RequestCard>
          ))}
        </div>
      )}
    </div>
  );
}
