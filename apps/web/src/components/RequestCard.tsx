import type { ReactNode } from "react";
import type { FoodRequest } from "@saveaahar/shared";
import { useNow } from "../hooks/useNow";
import { useI18n } from "../i18n";
import { formatDateTime, formatDuration } from "../i18n/format";
import { Icon } from "./Icon";
import { FoodTypeMark, ProgressBar, VerifiedBadge } from "./ListingBits";

export function RequestCard({ request, children }: { request: FoodRequest; children?: ReactNode }) {
  const { t, lang } = useI18n();
  const now = useNow(30_000);
  const left = new Date(request.neededBy).getTime() - now;
  const progressLabel = t("request.progress", { got: request.servingsReceived, need: request.servingsNeeded });
  return (
    <article className="card request-card">
      <div className="listing-top">
        <h3 className="listing-title">{request.title}</h3>
        <span className={`chip chip-req-${request.status}`}>{t(`requestStatus.${request.status}`)}</span>
      </div>
      <p className="listing-meta">
        <span>{request.ngo.orgName ?? request.ngo.name}</span>
        <VerifiedBadge verified={request.ngo.verified} />
        {request.distanceKm !== null && (
          <>
            <span className="dot" aria-hidden="true">·</span>
            <span className="distance">
              <Icon name="pin" size={14} /> {t("listing.kmAway", { km: request.distanceKm.toFixed(1) })}
            </span>
          </>
        )}
        {request.foodType && (
          <>
            <span className="dot" aria-hidden="true">·</span>
            <FoodTypeMark type={request.foodType} />
          </>
        )}
      </p>
      <ProgressBar value={request.servingsReceived} max={request.servingsNeeded} label={progressLabel} />
      <p className="small">{progressLabel}</p>
      <p className={left > 0 && left < 2 * 3600_000 ? "countdown countdown-urgent" : "countdown"}>
        <Icon name="clock" size={16} />
        <span>
          {request.status === "open" && left > 0
            ? t("request.neededIn", { d: formatDuration(left, lang), at: formatDateTime(request.neededBy, lang) })
            : t("request.neededBy", { at: formatDateTime(request.neededBy, lang) })}
        </span>
      </p>
      <p className="small muted">
        <Icon name="pin" size={14} /> {request.location.address}
      </p>
      {request.notes && <p className="small">{request.notes}</p>}
      {children && <div className="listing-actions">{children}</div>}
    </article>
  );
}
