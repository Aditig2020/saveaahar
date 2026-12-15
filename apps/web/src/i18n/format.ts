import type { Lang } from "./index";

const locale = (lang: Lang) => (lang === "hi" ? "hi-IN" : "en-IN");

/** Clock time in the browser's own time zone, e.g. "8:30 pm". */
export function formatTime(iso: string, lang: Lang): string {
  return new Intl.DateTimeFormat(locale(lang), { hour: "numeric", minute: "2-digit" }).format(new Date(iso));
}

/** Day and time, e.g. "14 Dec, 8:30 pm". Today shows the time only. */
export function formatDateTime(iso: string, lang: Lang, now = Date.now()): string {
  const d = new Date(iso);
  const sameDay = new Date(now).toDateString() === d.toDateString();
  if (sameDay) return formatTime(iso, lang);
  return new Intl.DateTimeFormat(locale(lang), { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }).format(d);
}

export function formatDay(isoDay: string, lang: Lang): string {
  return new Intl.DateTimeFormat(locale(lang), { day: "numeric", month: "short" }).format(new Date(`${isoDay}T12:00:00`));
}

export function formatNumber(n: number, lang: Lang): string {
  return new Intl.NumberFormat(locale(lang)).format(n);
}

/** A short duration such as "45 min" or "2 hr 10 min" (Hindi: "45 मिनट", "2 घंटे 10 मिनट"). */
export function formatDuration(ms: number, lang: Lang): string {
  const totalMin = Math.max(1, Math.round(Math.abs(ms) / 60_000));
  const days = Math.floor(totalMin / 1440);
  const hours = Math.floor((totalMin % 1440) / 60);
  const mins = totalMin % 60;
  if (lang === "hi") {
    if (days > 0) return `${days} दिन${hours ? ` ${hours} घंटे` : ""}`;
    if (hours > 0) return `${hours} ${hours === 1 ? "घंटा" : "घंटे"}${mins ? ` ${mins} मिनट` : ""}`;
    return `${mins} मिनट`;
  }
  if (days > 0) return `${days} ${days === 1 ? "day" : "days"}${hours ? ` ${hours} hr` : ""}`;
  if (hours > 0) return `${hours} hr${mins ? ` ${mins} min` : ""}`;
  return `${mins} min`;
}

/** "5 min ago" / "5 मिनट पहले". */
export function formatAgo(iso: string, lang: Lang, now = Date.now()): string {
  const diff = now - new Date(iso).getTime();
  if (diff < 60_000) return lang === "hi" ? "अभी" : "just now";
  const d = formatDuration(diff, lang);
  return lang === "hi" ? `${d} पहले` : `${d} ago`;
}

/** Convert an ISO time to the value a <input type="datetime-local"> expects, in local time. */
export function toLocalInput(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Convert a datetime-local value (local time) to an ISO string, or "" if empty or invalid. */
export function fromLocalInput(v: string): string {
  if (!v) return "";
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? "" : d.toISOString();
}
