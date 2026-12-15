import { Link } from "react-router";
import { useNotifications } from "../hooks/useNotifications";
import { useI18n } from "../i18n";
import { Icon } from "./Icon";

export function NotificationBell() {
  const { t } = useI18n();
  const { unread } = useNotifications();
  const label = unread > 0 ? t("notif.bellUnread", { n: unread }) : t("notif.bell");
  return (
    <Link to="/notifications" className="icon-btn bell" aria-label={label} title={label}>
      <Icon name="bell" size={22} />
      {unread > 0 && (
        <span className="bell-count" aria-hidden="true">
          {unread > 9 ? "9+" : unread}
        </span>
      )}
    </Link>
  );
}
