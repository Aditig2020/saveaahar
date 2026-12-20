import type { FoodType, Listing } from "@saveaahar/shared";
import type { CSSProperties } from "react";
import { Link } from "react-router";
import { useApi } from "../../api/context";
import { useAuth } from "../../hooks/useAuth";
import { useNow } from "../../hooks/useNow";
import { useQuery } from "../../hooks/useQuery";
import { useI18n } from "../../i18n";
import { formatNumber, formatTime } from "../../i18n/format";
import { DEFAULT_CENTER } from "../../lib/geo";

function formatKm(km: number, lang: "en" | "hi"): string {
  return new Intl.NumberFormat(lang === "hi" ? "hi-IN" : "en-IN", { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(km);
}

function FoodMark({ type }: { type: FoodType }) {
  const { t } = useI18n();
  const nonveg = type === "nonveg" || type === "mixed";
  return (
    <span className={`lp-ftype ${nonveg ? "is-nonveg" : "is-veg"}`}>
      <i aria-hidden="true" />
      {t(`foodType.${type}`)}
    </span>
  );
}

function Bar({ left }: { left: number }) {
  return (
    <span className="lp-l-bar" aria-hidden="true">
      <span style={{ "--left": Math.max(0, Math.min(1, left)).toFixed(3) } as CSSProperties} />
    </span>
  );
}

function RealList({ listings }: { listings: Listing[] }) {
  const { t, lang } = useI18n();
  const now = useNow(60_000);
  return (
    <ul className="lp-near-list">
      {listings.map((l) => {
        const from = Date.parse(l.pickupFrom);
        const until = Date.parse(l.pickupUntil);
        const left = until > from ? (until - now) / (until - from) : 0;
        const kind = l.donor.donorKind ? t(`donorKind.${l.donor.donorKind}`) : (l.donor.orgName ?? l.donor.name);
        return (
          <li key={l.id}>
            <Link className="lp-listing" to={`/listings/${l.id}`}>
              <span className="lp-l-top">
                <span className="lp-l-dish">{l.title}</span>
                <FoodMark type={l.foodType} />
              </span>
              <span className="lp-l-meta">
                <span>{kind}</span>
                <span aria-hidden="true">·</span>
                <span className="lp-num">{t("listing.servings", { n: formatNumber(l.servings, lang) })}</span>
              </span>
              <span className="lp-l-foot mono">
                <span>
                  {t("post.pickupUntil")} {formatTime(l.pickupUntil, lang)}
                </span>
                {l.distanceKm != null && <span className="lp-l-km">{t("listing.kmAway", { km: formatKm(l.distanceKm, lang) })}</span>}
              </span>
              <Bar left={left} />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** Signed out: what the panel is for and the two ways in. No listings, and no call to the protected endpoint. */
function SignedOut() {
  const { t } = useI18n();
  return (
    <div className="lp-near-intro">
      <p className="lp-near-lead">{t("landing.near.lead")}</p>
      <p className="lp-near-who">{t("landing.near.who")}</p>
      <div className="lp-near-actions">
        <Link to="/signin" className="lp-btn lp-btn-solid lp-btn-sm">
          <span>{t("auth.signIn")}</span>
        </Link>
        <Link to="/signup" className="lp-btn lp-btn-line lp-btn-sm">
          <span>{t("landing.near.join")}</span>
        </Link>
      </div>
    </div>
  );
}

/**
 * "Food near me" beside the map. Signed in: the four closest real listings from the API, with loading, error and
 * empty states. Signed out: a short invitation to sign in or join; the map stays an illustration and says so.
 */
export function NearPanel() {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const api = useApi();
  const center = user?.homeLat != null && user?.homeLng != null ? { lat: user.homeLat, lng: user.homeLng } : DEFAULT_CENTER;
  const radiusKm = user?.notifyRadiusKm ?? 10;
  const { data, error, loading, reload } = useQuery(
    () => api.listings.nearby({ lat: center.lat, lng: center.lng, radiusKm, limit: 4 }),
    `${user?.id ?? ""},${center.lat},${center.lng},${radiusKm}`,
    { enabled: Boolean(user) },
  );
  const real = Boolean(user);
  const listings = data?.listings ?? [];
  const canSeeAll = user?.role === "volunteer" || user?.role === "ngo";

  return (
    <aside className="lp-near" aria-labelledby="near-title" aria-busy={real && loading}>
      <div className="lp-near-head">
        <h2 id="near-title" className="lp-near-title">
          {t("near.title")}
        </h2>
      </div>
      {real && data && (
        <p className="lp-near-sub mono">
          <span>{t("near.count", { n: formatNumber(listings.length, lang) })}</span>
          <span aria-hidden="true">·</span>
          <span>{t("landing.near.closest")}</span>
        </p>
      )}
      {!real ? (
        <SignedOut />
      ) : loading && !data ? (
        <div className="lp-near-state" aria-hidden="true">
          <span className="skeleton" />
          <span className="skeleton" />
          <span className="skeleton" />
        </div>
      ) : error && !data ? (
        <div className="lp-near-state">
          <p>{t("landing.near.error")}</p>
          <button type="button" className="link-btn" onClick={() => void reload()}>
            {t("common.tryAgain")}
          </button>
        </div>
      ) : listings.length === 0 ? (
        <div className="lp-near-state">
          <p>{t("near.emptyTitle")}</p>
        </div>
      ) : (
        <RealList listings={listings} />
      )}
      <div className="lp-near-hint mono">
        {real ? t("landing.near.realNote") : t("landing.near.mapNote")}
        {real && canSeeAll && (
          <Link to="/near" className="lp-near-all">
            {t("landing.near.all")}
          </Link>
        )}
      </div>
    </aside>
  );
}
