import type { ReactNode } from "react";
import { Link } from "react-router";
import type { FoodCategory, Listing } from "@saveaahar/shared";
import { photoUrl } from "../api/client";
import { useI18n } from "../i18n";
import { formatNumber } from "../i18n/format";
import { Icon, type IconName } from "./Icon";
import { FoodTypeMark, PickupBar, PickupCountdown, StatusChip, VerifiedBadge } from "./ListingBits";

const CATEGORY_ICON: Record<FoodCategory, IconName> = {
  cooked: "heart",
  packaged: "bag",
  raw: "leaf",
  bakery: "bag",
  fruits: "leaf",
};

export function FoodPhoto({ listing, large = false }: { listing: Pick<Listing, "photos" | "category" | "title">; large?: boolean }) {
  const first = listing.photos[0];
  if (first) {
    return <img className={large ? "food-photo food-photo-large" : "food-photo"} src={photoUrl(first)} alt="" loading="lazy" decoding="async" />;
  }
  return (
    <div className={`food-photo food-photo-empty cat-${listing.category}${large ? " food-photo-large" : ""}`} aria-hidden="true">
      <Icon name={CATEGORY_ICON[listing.category]} size={large ? 48 : 30} />
    </div>
  );
}

export function ListingCard({
  listing,
  showStatus = false,
  showCountdown = true,
  children,
}: {
  listing: Listing;
  showStatus?: boolean;
  showCountdown?: boolean;
  children?: ReactNode;
}) {
  const { t, lang } = useI18n();
  const donorName = listing.donor.orgName ?? listing.donor.name;
  const live = showCountdown && listing.status === "available";
  return (
    <article className="card listing-card">
      <FoodPhoto listing={listing} />
      <div className="listing-body">
        <div className="listing-top">
          <h3 className="listing-title">
            <Link to={`/listings/${listing.id}`}>{listing.title}</Link>
          </h3>
          {showStatus ? <StatusChip status={listing.status} /> : <FoodTypeMark type={listing.foodType} />}
        </div>
        <p className="listing-meta">
          <span>{donorName}</span>
          <VerifiedBadge verified={listing.donor.verified} />
          <span className="dot" aria-hidden="true">·</span>
          <span className="num">{t("listing.servings", { n: formatNumber(listing.servings, lang) })}</span>
          <span className="dot" aria-hidden="true">·</span>
          <span>{t(`category.${listing.category}`)}</span>
          {showStatus && (
            <>
              <span className="dot" aria-hidden="true">·</span>
              <FoodTypeMark type={listing.foodType} />
            </>
          )}
        </p>
        {(live || listing.distanceKm !== null) && (
          <p className="listing-foot">
            {live ? <PickupCountdown listing={listing} compact /> : <span />}
            {listing.distanceKm !== null && (
              <span className="distance">
                <Icon name="pin" size={13} /> {t("listing.kmAway", { km: listing.distanceKm.toFixed(1) })}
              </span>
            )}
          </p>
        )}
        {live && <PickupBar listing={listing} />}
        {children && <div className="listing-actions">{children}</div>}
      </div>
    </article>
  );
}
