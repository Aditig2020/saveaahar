import { useApi } from "../api/context";
import { useAuth } from "../hooks/useAuth";
import { useI18n, type Lang } from "../i18n";

const OPTIONS: { lang: Lang; short: string; name: string }[] = [
  { lang: "en", short: "EN", name: "English" },
  { lang: "hi", short: "हिं", name: "हिंदी" },
];

/** EN / हिं toggle. Remembered on this device, and saved to the profile when signed in. */
export function LangSwitch() {
  const { lang, setLang, t } = useI18n();
  const { user, setUser } = useAuth();
  const api = useApi();
  return (
    <div className="lang-switch" role="group" aria-label={t("header.language")}>
      {OPTIONS.map((o) => (
        <button
          key={o.lang}
          type="button"
          lang={o.lang}
          className={lang === o.lang ? "is-active" : undefined}
          aria-pressed={lang === o.lang}
          title={o.name}
          onClick={() => {
            setLang(o.lang);
            if (user && user.lang !== o.lang) {
              api.me.update({ lang: o.lang }).then((r) => setUser(r.user), () => undefined);
            }
          }}
        >
          <span aria-hidden="true">{o.short}</span>
          <span className="sr-only">{o.name}</span>
        </button>
      ))}
    </div>
  );
}
