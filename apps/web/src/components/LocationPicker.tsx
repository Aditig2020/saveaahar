import { useCallback } from "react";
import { useI18n } from "../i18n";
import { useGeolocation } from "../hooks/useGeolocation";
import { Field } from "./Field";
import { Icon } from "./Icon";
import { PickerMap } from "./Maps";

export interface PickedLocation {
  address: string;
  lat: number;
  lng: number;
}

/** Address field + "use my location" + a draggable pin. */
export function LocationPicker({
  value,
  onChange,
  addressError,
  pinError,
  addressLabel,
}: {
  value: PickedLocation;
  onChange: (v: PickedLocation) => void;
  addressError?: string;
  pinError?: string;
  addressLabel?: string;
}) {
  const { t } = useI18n();
  const geo = useGeolocation();
  const { address } = value;
  const movePin = useCallback((p: { lat: number; lng: number }) => onChange({ address, ...p }), [address, onChange]);

  return (
    <div className="stack-sm">
      <Field label={addressLabel ?? t("location.address")} hint={t("location.addressHint")} error={addressError}>
        {(p) => (
          <textarea
            {...p}
            rows={2}
            value={value.address}
            autoComplete="street-address"
            onChange={(e) => onChange({ ...value, address: e.target.value })}
          />
        )}
      </Field>
      <div className="btn-row">
        <button
          type="button"
          className="btn btn-outline"
          onClick={async () => {
            const pos = await geo.request();
            if (pos) onChange({ ...value, ...pos });
          }}
          disabled={geo.status === "asking"}
        >
          <Icon name="target" /> {geo.status === "asking" ? t("location.finding") : t("location.useMine")}
        </button>
      </div>
      <p className="field-hint" aria-live="polite">
        {geo.status === "denied" && t("location.denied")}
        {geo.status === "unavailable" && t("location.unavailable")}
        {geo.status === "ok" && t("location.found")}
      </p>
      <p className="field-hint">{t("location.dragHint")}</p>
      <PickerMap value={value} onChange={movePin} label={t("location.mapLabel")} />
      {pinError && <p className="field-error">{pinError}</p>}
    </div>
  );
}
