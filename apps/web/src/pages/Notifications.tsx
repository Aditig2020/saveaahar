import { useState } from "react";
import { Link } from "react-router";
import { EmptyState, ErrorState, SkeletonList } from "../components/Feedback";
import { Icon } from "../components/Icon";
import { useNotifications } from "../hooks/useNotifications";
import { useNow } from "../hooks/useNow";
import { useI18n } from "../i18n";
import { formatAgo } from "../i18n/format";
import "../styles/screens/notifications.css";
import { errorMessage } from "../lib/errors";

/** Only follow links that stay inside the app. */
const internal = (link: string | null) => (link && link.startsWith("/") && !link.startsWith("//") ? link : null);

export default function Notifications() {
  const { t, lang } = useI18n();
  const now = useNow(60_000);
  const { notifications, unread, loading, error, reload, markAllRead } = useNotifications();
  const [busy, setBusy] = useState(false);
  const [markError, setMarkError] = useState<string | null>(null);

  return (
    <div className="page page-narrow">
      <div className="page-head">
        <h1>{t("notif.title")}</h1>
        {unread > 0 && (
          <button
            type="button"
            className="btn btn-small btn-outline"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              setMarkError(null);
              try {
                await markAllRead();
              } catch (e) {
                setMarkError(errorMessage(e, t));
              } finally {
                setBusy(false);
              }
            }}
          >
            <Icon name="check" size={16} /> {t("notif.markRead")}
          </button>
        )}
      </div>
      {markError && <p className="field-error" role="alert">{markError}</p>}
      {loading && notifications.length === 0 ? (
        <SkeletonList count={3} />
      ) : error && notifications.length === 0 ? (
        <ErrorState error={error} onRetry={() => reload()} />
      ) : notifications.length === 0 ? (
        <EmptyState icon="bell" title={t("notif.emptyTitle")}>
          {t("notif.emptyBody")}
        </EmptyState>
      ) : (
        <ul className="notif-list">
          {notifications.map((n) => {
            const link = internal(n.link);
            const body = (
              <>
                <span className="notif-title">
                  {!n.read && <span className="unread-dot" aria-label={t("notif.unread")} />}
                  {n.title}
                </span>
                <span className="notif-body">{n.body}</span>
                <span className="notif-time">{formatAgo(n.createdAt, lang, now)}</span>
              </>
            );
            return (
              <li key={n.id} className={n.read ? "notif" : "notif is-unread"}>
                {link ? <Link to={link} className="notif-link">{body}</Link> : <div className="notif-link">{body}</div>}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
