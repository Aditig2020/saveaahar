import type { CenterSource } from "../hooks/useSearchCenter";
import { useI18n } from "../i18n";
import { DEFAULT_CITY } from "../lib/geo";
import { Icon } from "./Icon";
import "../styles/screens/search.css";


export function CenterLine({ source, geoStatus, onLocate }: { source: CenterSource; geoStatus: string; onLocate: () => void }) {
  const { t } = useI18n();
  return (
    <div className="center-line">
      <p className="small muted" aria-live="polite">
        <Icon name="pin" size={14} />{" "}
        {source === "gps" ? t("near.fromGps") : source === "home" ? t("near.fromHome") : t("near.fromDefault", { city: DEFAULT_CITY })}
        {geoStatus === "denied" && ` · ${t("location.denied")}`}
      </p>
      {source !== "gps" && (
        <button type="button" className="btn btn-small btn-outline" onClick={onLocate} disabled={geoStatus === "asking"}>
          <Icon name="target" size={16} /> {geoStatus === "asking" ? t("location.finding") : t("location.useMine")}
        </button>
      )}
    </div>
  );
}
