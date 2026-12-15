import { useSyncExternalStore } from "react";

/** Day or night theme. Follows the phone's setting until the user picks one, then remembers the pick on this device. */
export type Theme = "light" | "dark";

const KEY = "saveaahar.theme";
const BAR: Record<Theme, string> = { light: "#2F6B3A", dark: "#15110D" };
const listeners = new Set<() => void>();

function stored(): Theme | null {
  try {
    const v = localStorage.getItem(KEY);
    return v === "light" || v === "dark" ? v : null;
  } catch {
    return null;
  }
}

function system(): Theme {
  return typeof window !== "undefined" && window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function currentTheme(): Theme {
  return stored() ?? system();
}

/** Puts the theme on <html> and the browser's address bar colour. */
export function applyTheme(theme: Theme = currentTheme()) {
  const root = document.documentElement;
  root.dataset.theme = theme;
  root.style.colorScheme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", BAR[theme]);
}

export function setTheme(theme: Theme) {
  try {
    localStorage.setItem(KEY, theme);
  } catch {
    // Private mode: the pick lasts for this visit only.
  }
  applyTheme(theme);
  listeners.forEach((l) => l());
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  const mq = window.matchMedia?.("(prefers-color-scheme: dark)");
  const onSystem = () => {
    if (!stored()) {
      applyTheme();
      cb();
    }
  };
  mq?.addEventListener?.("change", onSystem);
  return () => {
    listeners.delete(cb);
    mq?.removeEventListener?.("change", onSystem);
  };
}

export function useTheme(): [Theme, (t: Theme) => void] {
  const theme = useSyncExternalStore(subscribe, currentTheme, () => "light" as Theme);
  return [theme, setTheme];
}
