import { useI18n } from "../i18n";
import { useTheme } from "../lib/theme";
import { Icon } from "./Icon";

/** Sun / moon button that switches between the day and night themes. */
export function ThemeToggle() {
  const { t } = useI18n();
  const [theme, setTheme] = useTheme();
  const dark = theme === "dark";
  const label = dark ? t("theme.toLight") : t("theme.toDark");
  return (
    <button type="button" className="theme-toggle" aria-label={label} title={label} onClick={() => setTheme(dark ? "light" : "dark")}>
      <Icon name={dark ? "sun" : "moon"} size={20} />
    </button>
  );
}
