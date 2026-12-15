import type { Impact as ImpactData } from "@saveaahar/shared";
import { useApi } from "../api/context";
import { CountUp } from "../components/CountUp";
import { ErrorState, Skeleton } from "../components/Feedback";
import { Icon, type IconName } from "../components/Icon";
import { useQuery } from "../hooks/useQuery";
import { useI18n, type MessageKey } from "../i18n";
import { formatDay, formatNumber } from "../i18n/format";

function DailyChart({ days }: { days: ImpactData["last30Days"] }) {
  const { t, lang } = useI18n();
  const max = Math.max(1, ...days.map((d) => d.meals));
  const W = 600;
  const H = 200;
  const pad = { l: 36, r: 8, t: 12, b: 28 };
  const bw = (W - pad.l - pad.r) / Math.max(1, days.length);
  const y = (v: number) => pad.t + (H - pad.t - pad.b) * (1 - v / max);
  const ticks = [0, Math.round(max / 2), max];
  const total = days.reduce((s, d) => s + d.meals, 0);
  return (
    <figure className="chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-labelledby="chart-title" aria-describedby="chart-desc" preserveAspectRatio="none" className="chart-svg">
        <title id="chart-title">{t("impact.chartTitle")}</title>
        <desc id="chart-desc">{t("impact.chartDesc", { n: formatNumber(total, lang) })}</desc>
        {ticks.map((v) => (
          <g key={v}>
            <line x1={pad.l} x2={W - pad.r} y1={y(v)} y2={y(v)} className="chart-grid" />
            <text x={pad.l - 6} y={y(v) + 4} className="chart-axis" textAnchor="end">
              {v}
            </text>
          </g>
        ))}
        {days.map((d, i) => (
          <rect
            key={d.day}
            x={pad.l + i * bw + bw * 0.15}
            width={bw * 0.7}
            y={y(d.meals)}
            height={Math.max(0, H - pad.b - y(d.meals))}
            rx={2}
            className="chart-bar"
          >
            <title>{`${formatDay(d.day, lang)}: ${d.meals}`}</title>
          </rect>
        ))}
        {days.map((d, i) =>
          i % 7 === 0 || i === days.length - 1 ? (
            <text key={`l-${d.day}`} x={pad.l + i * bw + bw / 2} y={H - 8} className="chart-axis" textAnchor="middle">
              {formatDay(d.day, lang)}
            </text>
          ) : null,
        )}
      </svg>
      <details className="chart-table">
        <summary>{t("impact.showTable")}</summary>
        <table>
          <caption className="sr-only">{t("impact.chartTitle")}</caption>
          <thead>
            <tr>
              <th scope="col">{t("impact.day")}</th>
              <th scope="col">{t("impact.meals")}</th>
            </tr>
          </thead>
          <tbody>
            {days.map((d) => (
              <tr key={d.day}>
                <td>{formatDay(d.day, lang)}</td>
                <td>{d.meals}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}

export default function Impact() {
  const api = useApi();
  const { t, lang } = useI18n();
  const { data, error, loading, reload } = useQuery(() => api.impact(), "impact", { pollMs: 120_000 });

  if (loading && !data) return <div className="page"><h1>{t("impact.title")}</h1><Skeleton card lines={5} /></div>;
  if (!data) return <div className="page"><h1>{t("impact.title")}</h1><ErrorState error={error} onRetry={() => reload()} /></div>;

  const plain = (n: number) => formatNumber(n, lang);
  const tiles: { icon: IconName; label: MessageKey; value: number; format: (n: number) => string; note?: string }[] = [
    { icon: "heart", label: "impact.meals", value: data.mealsDelivered, format: plain },
    { icon: "leaf", label: "impact.kgSaved", value: data.foodSavedKg, format: (n) => `≈ ${formatNumber(n, lang)} kg`, note: t("impact.kgNote") },
    { icon: "bag", label: "impact.donations", value: data.donationsCompleted, format: plain },
    { icon: "user", label: "impact.donors", value: data.activeDonors, format: plain },
    { icon: "truck", label: "impact.volunteers", value: data.activeVolunteers, format: plain },
    { icon: "shield", label: "impact.ngos", value: data.ngosVerified, format: plain },
  ];
  const maxCity = Math.max(1, ...data.cities.map((c) => c.meals));

  return (
    <div className="page">
      <h1>{t("impact.title")}</h1>
      <p className="muted">{t("impact.lead")}</p>
      <ul className="tile-grid" data-reveal="stagger">
        {tiles.map((tile) => (
          <li key={tile.label} className="card tile">
            <span className="tile-icon" aria-hidden="true">
              <Icon name={tile.icon} size={22} />
            </span>
            <span className="tile-value">
              <CountUp value={tile.value} format={tile.format} />
            </span>
            <span className="tile-label">{t(tile.label)}</span>
            {tile.note && <span className="tile-note">{tile.note}</span>}
          </li>
        ))}
      </ul>

      <section className="card" aria-labelledby="days-h" data-reveal>
        <h2 id="days-h" className="section-title">
          {t("impact.chartTitle")}
        </h2>
        <DailyChart days={data.last30Days} />
      </section>

      <section className="card" aria-labelledby="cities-h" data-reveal>
        <h2 id="cities-h" className="section-title">
          {t("impact.byCity")}
        </h2>
        {data.cities.length === 0 ? (
          <p className="muted">{t("impact.noCities")}</p>
        ) : (
          <ul className="city-bars">
            {data.cities.map((c) => (
              <li key={c.city}>
                <span className="city-name">{c.city}</span>
                <span className="city-track" aria-hidden="true">
                  <span className="city-fill" style={{ width: `${(c.meals / maxCity) * 100}%` }} />
                </span>
                <span className="city-value">{t("impact.mealsN", { n: formatNumber(c.meals, lang) })}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
