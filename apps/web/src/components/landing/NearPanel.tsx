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
import { listingKm } from "../city/cityData";
import { formatKm, SAMPLE_LISTINGS, todayAt } from "./sample";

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

function SampleList({ hover, pinned, onHover, onPin }: { hover: number; pinned: number; onHover: (i: number) => void; onPin: (i: number) => void }) {
  const { t, lang } = useI18n();
  return (
    <ul className="lp-near-list">
      {SAMPLE_LISTINGS.map((l, i) => (
        <li key={l.dish}>
          <button
            type="button"
            className={`lp-listing${hover === i ? " is-lit" : ""}`}
            aria-pressed={pinned === i}
            onPointerEnter={(e) => e.pointerType === "mouse" && onHover(i)}
            onPointerLeave={(e) => e.pointerType === "mouse" && onHover(-1)}
            onFocus={() => onHover(i)}
            onBlur={() => onHover(-1)}
            onClick={() => onPin(pinned === i ? -1 : i)}
          >
            <span className="lp-l-top">
              <span className="lp-l-dish">{t(l.dish)}</span>
              <FoodMark type={l.type} />
            </span>
            <span className="lp-l-meta">
              <span>{t(l.kind)}</span>
              <span aria-hidden="true">·</span>
              <span className="lp-num">{t("listing.servings", { n: formatNumber(l.servings, lang) })}</span>
            </span>
            <span className="lp-l-foot mono">
              <span>
                {t("post.pickupUntil")} {formatTime(todayAt(l.until), lang)}
              </span>
              <span className="lp-l-km">{t("listing.kmAway", { km: formatKm(listingKm[i]!, lang) })}</span>
            </span>
            <Bar left={l.left} />
          </button>
        </li>
      ))}
    </ul>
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

/**
 * "Food near me" beside the map. Signed out: the sample pickups, which light their pin and route on the map.
 * Signed in: the four closest real listings from the API (the map stays illustrative and says so).
 */
export function NearPanel({ hover, pinned, onHover, onPin }: { hover: number; pinned: number; onHover: (i: number) => void; onPin: (i: number) => void }) {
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
  const count = real ? listings.length : SAMPLE_LISTINGS.length;

  return (
    <aside className="lp-near" aria-labelledby="near-title" aria-busy={real && loading}>
      <div className="lp-near-head">
        <h2 id="near-title" className="lp-near-title">
          {t("near.title")}
        </h2>
        {!real && <span className="lp-chip mono">{t("landing.near.sample")}</span>}
      </div>
      {(!real || data) && (
        <p className="lp-near-sub mono">
          <span>{t("near.count", { n: formatNumber(count, lang) })}</span>
          <span aria-hidden="true">·</span>
          <span>{t("landing.near.closest")}</span>
        </p>
      )}
      {!real ? (
        <SampleList hover={hover} pinned={pinned} onHover={onHover} onPin={onPin} />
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
        {real ? t("landing.near.realNote") : t("landing.near.hint")}
        {real && canSeeAll && (
          <Link to="/near" className="lp-near-all">
            {t("landing.near.all")}
          </Link>
        )}
      </div>
      {!real && <p className="sr-only">{t("landing.near.sampleNote")}</p>}
    </aside>
  );
}
