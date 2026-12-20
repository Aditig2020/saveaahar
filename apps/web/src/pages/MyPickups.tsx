import { Link } from "react-router";
import { useApi } from "../api/context";
import { EmptyState, ErrorState, SkeletonList } from "../components/Feedback";
import { ListingCard } from "../components/ListingCard";
import { useQuery } from "../hooks/useQuery";
import { useI18n } from "../i18n";
import "../styles/screens/pickups.css";

export default function MyPickups() {
  const api = useApi();
  const { t } = useI18n();
  const { data, error, loading, reload } = useQuery(() => api.me.claims(), "my-claims", { pollMs: 30_000 });
  const all = data?.listings ?? [];
  const current = all.filter((l) => l.status === "claimed" || l.status === "picked_up");
  const done = all.filter((l) => l.status !== "claimed" && l.status !== "picked_up");

  return (
    <div className="page">
      <h1>{t("pickups.title")}</h1>
      {loading && !data ? (
        <SkeletonList />
      ) : error && !data ? (
        <ErrorState error={error} onRetry={() => reload()} />
      ) : all.length === 0 ? (
        <EmptyState icon="truck" title={t("pickups.emptyTitle")} action={{ to: "/near", label: t("nav.near") }}>
          {t("pickups.emptyBody")}
        </EmptyState>
      ) : (
        <>
          <section aria-labelledby="now-h">
            <h2 id="now-h" className="section-title">
              {t("pickups.now")} <span className="count">{current.length}</span>
            </h2>
            {current.length === 0 ? (
              <p className="muted">{t("pickups.noneNow")}</p>
            ) : (
              <div className="card-list">
                {current.map((l) => (
                  <ListingCard key={l.id} listing={l} showStatus>
                    <Link className="btn btn-small btn-primary" to={`/listings/${l.id}`}>
                      {l.status === "claimed" ? t("pickups.openPick") : t("pickups.openDeliver")}
                    </Link>
                  </ListingCard>
                ))}
              </div>
            )}
          </section>
          {done.length > 0 && (
            <section aria-labelledby="done-h">
              <h2 id="done-h" className="section-title">
                {t("pickups.done")} <span className="count">{done.length}</span>
              </h2>
              <div className="card-list">
                {done.map((l) => (
                  <ListingCard key={l.id} listing={l} showStatus showCountdown={false} />
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
