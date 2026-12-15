import { Link } from "react-router";
import { Icon } from "../components/Icon";
import { useI18n } from "../i18n";

export function NotFound() {
  const { t } = useI18n();
  return (
    <div className="page page-narrow center">
      <div className="empty">
        <div className="empty-icon">
          <Icon name="map" size={36} />
        </div>
        <h1>{t("notFound.title")}</h1>
        <p className="muted">{t("notFound.body")}</p>
        <Link className="btn btn-primary" to="/">
          {t("notFound.home")}
        </Link>
      </div>
    </div>
  );
}
