import { useEffect, useState } from "react";
import type { Listing, ListingStatus } from "@saveaahar/shared";
import { useI18n } from "../i18n";
import { formatDateTime } from "../i18n/format";
import { Icon, type IconName } from "./Icon";
import "../styles/parts/timeline.css";

const STEPS: { status: ListingStatus; icon: IconName }[] = [
  { status: "available", icon: "bag" },
  { status: "claimed", icon: "hands" },
  { status: "picked_up", icon: "truck" },
  { status: "delivered", icon: "heart" },
];

/** Food's journey: posted → claimed → picked up → delivered. The bar fills as it moves. */
export function Timeline({ listing }: { listing: Listing }) {
  const { t, lang } = useI18n();
  const stopped = listing.status === "cancelled" || listing.status === "expired";
  const current = stopped ? 0 : STEPS.findIndex((s) => s.status === listing.status);
  const lastAt = (status: ListingStatus) => [...listing.timeline].reverse().find((e) => e.status === status)?.at;
  const fill = Math.max(0, current) / (STEPS.length - 1);
  // Start empty and let CSS grow the bar, so a status change visibly "fills" (instant with reduced motion).
  const [shown, setShown] = useState(0);
  useEffect(() => {
    const id = requestAnimationFrame(() => setShown(fill));
    return () => cancelAnimationFrame(id);
  }, [fill]);

  return (
    <section className="timeline-wrap" aria-labelledby="timeline-title">
      <h2 id="timeline-title" className="section-title">
        {t("timeline.title")}
      </h2>
      {stopped && (
        <p className={`timeline-stopped chip-${listing.status}`}>
          {listing.status === "cancelled" ? t("timeline.cancelled") : t("timeline.expired")}
        </p>
      )}
      <ol className={stopped ? "timeline is-stopped" : "timeline"} style={{ ["--fill" as string]: String(shown) }}>
        {STEPS.map((step, i) => {
          const done = !stopped && i <= current;
          const at = done ? lastAt(step.status) : undefined;
          return (
            <li
              key={step.status}
              className={`timeline-step${done ? " is-done" : ""}${i === current && !stopped ? " is-current" : ""}`}
              aria-current={i === current && !stopped ? "step" : undefined}
            >
              <span className="timeline-dot">
                <Icon name={done ? (i === current ? step.icon : "check") : step.icon} size={18} />
              </span>
              <span className="timeline-label">{t(`timeline.${step.status}`)}</span>
              <span className="timeline-time">{at ? formatDateTime(at, lang) : done ? "" : t("timeline.waiting")}</span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
