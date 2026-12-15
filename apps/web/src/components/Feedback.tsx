import type { ReactNode } from "react";
import { Link } from "react-router";
import { useI18n } from "../i18n";
import { errorMessage } from "../lib/errors";
import { Icon, type IconName } from "./Icon";

export function Skeleton({ lines = 3, card = false }: { lines?: number; card?: boolean }) {
  const { t } = useI18n();
  return (
    <div className={card ? "card skeleton-card" : "skeleton-block"} aria-busy="true" aria-live="polite">
      <span className="sr-only">{t("common.loading")}</span>
      {Array.from({ length: lines }, (_, i) => (
        <div key={i} className="skeleton" style={{ width: `${90 - i * 15}%` }} />
      ))}
    </div>
  );
}

export function SkeletonList({ count = 3 }: { count?: number }) {
  return (
    <div className="stack">
      {Array.from({ length: count }, (_, i) => (
        <Skeleton key={i} card lines={3} />
      ))}
    </div>
  );
}

export function EmptyState({
  icon = "inbox",
  title,
  children,
  action,
}: {
  icon?: IconName;
  title: string;
  children?: ReactNode;
  action?: { to: string; label: string };
}) {
  return (
    <div className="empty">
      <div className="empty-icon">
        <Icon name={icon} size={32} />
      </div>
      <h2 className="empty-title">{title}</h2>
      {children && <p className="muted">{children}</p>}
      {action && (
        <Link className="btn btn-primary" to={action.to}>
          {action.label}
        </Link>
      )}
    </div>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const { t } = useI18n();
  return (
    <div className="alert alert-error" role="alert">
      <Icon name="info" />
      <div>
        <p className="alert-title">{t("error.title")}</p>
        <p>{errorMessage(error, t)}</p>
        {onRetry && (
          <button type="button" className="btn btn-small btn-outline" onClick={onRetry}>
            {t("common.tryAgain")}
          </button>
        )}
      </div>
    </div>
  );
}

export function Alert({ tone = "info", children }: { tone?: "info" | "success" | "error" | "warn"; children: ReactNode }) {
  return (
    <div className={`alert alert-${tone}`} role={tone === "error" ? "alert" : "status"}>
      <Icon name={tone === "success" ? "check" : "info"} />
      <div>{children}</div>
    </div>
  );
}
