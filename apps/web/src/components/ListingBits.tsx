import type { FoodType, Listing, ListingStatus } from "@saveaahar/shared";
import { useI18n } from "../i18n";
import { formatDuration, formatTime } from "../i18n/format";
import { useNow } from "../hooks/useNow";
import { Icon } from "./Icon";
import { pickupState } from "../lib/pickup";
import "../styles/parts/listing.css";

export function StatusChip({ status }: { status: ListingStatus }) {
  const { t } = useI18n();
  return <span className={`chip chip-status chip-${status}`}>{t(`status.${status}`)}</span>;
}

/** The familiar Indian food mark: green square with dot for veg, brown triangle for non-veg. */
export function FoodTypeMark({ type, withLabel = true }: { type: FoodType; withLabel?: boolean }) {
  const { t } = useI18n();
  return (
    <span className={`foodmark foodmark-${type}`}>
      <span className="foodmark-box" aria-hidden="true">
        <span className="foodmark-dot" />
      </span>
      {withLabel ? <span>{t(`foodType.${type}`)}</span> : <span className="sr-only">{t(`foodType.${type}`)}</span>}
    </span>
  );
}

export function VerifiedBadge({ verified }: { verified: boolean }) {
  const { t } = useI18n();
  if (!verified) return null;
  return (
    <span className="badge-verified" title={t("common.verifiedHint")}>
      <Icon name="shield" size={14} />
      {t("common.verified")}
    </span>
  );
}

/** "Pickup ends in 45 min", ticking every 30 s. */
export function PickupCountdown({ listing, compact = false }: { listing: Pick<Listing, "pickupFrom" | "pickupUntil">; compact?: boolean }) {
  const { t, lang } = useI18n();
  const now = useNow(30_000);
  const s = pickupState(listing, now);
  const tone = s.phase === "over" ? "over" : s.phase === "open" && s.ms < 30 * 60_000 ? "urgent" : s.phase;
  const text =
    s.phase === "soon"
      ? t("pickup.startsIn", { d: formatDuration(s.ms, lang) })
      : s.phase === "open"
        ? t("pickup.endsIn", { d: formatDuration(s.ms, lang) })
        : t("pickup.over");
  return (
    <span className={`countdown countdown-${tone}`}>
      <Icon name="clock" size={16} />
      <span>{text}</span>
      {!compact && (
        <span className="muted countdown-window">
          {" · "}
          {formatTime(listing.pickupFrom, lang)}–{formatTime(listing.pickupUntil, lang)}
        </span>
      )}
    </span>
  );
}

/** A thin bar for the time left in the pickup window. Decoration: the countdown says the same in words. */
export function PickupBar({ listing }: { listing: Pick<Listing, "pickupFrom" | "pickupUntil"> }) {
  const now = useNow(30_000);
  const s = pickupState(listing, now);
  const span = new Date(listing.pickupUntil).getTime() - new Date(listing.pickupFrom).getTime();
  const left = s.phase === "open" ? Math.min(1, s.ms / Math.max(1, span)) : s.phase === "soon" ? 1 : 0;
  const tone = s.phase === "open" && s.ms < 30 * 60_000 ? "urgent" : s.phase;
  return (
    <span className={`pickup-bar pickup-bar-${tone}`} aria-hidden="true">
      <span style={{ ["--left" as string]: left.toFixed(3) }} />
    </span>
  );
}

export function ProgressBar({ value, max, label }: { value: number; max: number; label: string }) {
  const pct = Math.max(0, Math.min(100, max > 0 ? (value / max) * 100 : 0));
  return (
    <div className="progress">
      <div
        className="progress-track"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={Math.min(value, max)}
        aria-label={label}
      >
        <div className="progress-fill" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
