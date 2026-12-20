import { useId, useState } from "react";
import { useApi } from "../api/context";
import { photoUrl } from "../api/client";
import { useI18n } from "../i18n";
import { errorMessage } from "../lib/errors";
import { PhotoError, preparePhoto } from "../lib/image";
import { Icon } from "./Icon";
import "../styles/parts/photos.css";

/** Optional photos: checked, shrunk in the browser, then uploaded one by one. */
export function PhotoPicker({
  photos,
  onChange,
  max = 4,
  label,
}: {
  photos: string[];
  onChange: (p: string[]) => void;
  max?: number;
  label?: string;
}) {
  const api = useApi();
  const { t } = useI18n();
  const id = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onFiles(files: FileList | null) {
    if (!files?.length) return;
    setError(null);
    setBusy(true);
    const next = [...photos];
    try {
      for (const file of Array.from(files)) {
        if (next.length >= max) {
          setError(t("photo.max", { n: max }));
          break;
        }
        const blob = await preparePhoto(file);
        const { path } = await api.uploads.photo(blob);
        next.push(path);
      }
    } catch (e) {
      if (e instanceof PhotoError) setError(e.reason === "type" ? t("photo.wrongType") : e.reason === "size" ? t("photo.tooBig") : t("photo.cantRead"));
      else setError(errorMessage(e, t));
    } finally {
      onChange(next);
      setBusy(false);
    }
  }

  return (
    <div className="field">
      <span className="field-label" id={`${id}-label`}>
        {label ?? t("photo.label")} <span className="field-optional">({t("common.optional")})</span>
      </span>
      <p className="field-hint" id={`${id}-hint`}>
        {t("photo.hint")}
      </p>
      <div className="photo-grid">
        {photos.map((p, i) => (
          <div className="photo-thumb" key={p}>
            <img src={photoUrl(p)} alt={t("photo.alt", { n: i + 1 })} />
            <button type="button" className="photo-remove" aria-label={t("photo.remove", { n: i + 1 })} onClick={() => onChange(photos.filter((x) => x !== p))}>
              <Icon name="x" size={16} />
            </button>
          </div>
        ))}
        {photos.length < max && (
          <label className={busy ? "photo-add is-busy" : "photo-add"} htmlFor={id}>
            <Icon name="camera" size={24} />
            <span>{busy ? t("photo.uploading") : t("photo.add")}</span>
            <input
              id={id}
              className="sr-only"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple={max > 1}
              disabled={busy}
              aria-describedby={`${id}-hint`}
              onChange={(e) => {
                void onFiles(e.target.files);
                e.target.value = "";
              }}
            />
          </label>
        )}
      </div>
      {error && <p className="field-error" role="alert">{error}</p>}
    </div>
  );
}
