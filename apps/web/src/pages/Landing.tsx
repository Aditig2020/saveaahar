import { Link } from "react-router";
import { useApi } from "../api/context";
import { CountUp } from "../components/CountUp";
import { HeroArt } from "../components/hero/HeroArt";
import { Icon, type IconName } from "../components/Icon";
import { useAuth } from "../hooks/useAuth";
import { useQuery } from "../hooks/useQuery";
import { useI18n, type MessageKey } from "../i18n";
import { formatNumber } from "../i18n/format";
import { roleHome } from "../navigation";

const DONOR_STEPS: { icon: IconName; title: MessageKey; body: MessageKey }[] = [
  { icon: "plus", title: "landing.donor1", body: "landing.donor1b" },
  { icon: "hands", title: "landing.donor2", body: "landing.donor2b" },
  { icon: "heart", title: "landing.donor3", body: "landing.donor3b" },
];
const VOL_STEPS: { icon: IconName; title: MessageKey; body: MessageKey }[] = [
  { icon: "pin", title: "landing.vol1", body: "landing.vol1b" },
  { icon: "route", title: "landing.vol2", body: "landing.vol2b" },
  { icon: "truck", title: "landing.vol3", body: "landing.vol3b" },
];

function Counters() {
  const api = useApi();
  const { t, lang } = useI18n();
  const { data, loading, error } = useQuery(() => api.impact(), "impact");
  if (error) return null;
  const items: { label: MessageKey; value?: number; suffix?: string }[] = [
    { label: "impact.meals", value: data?.mealsDelivered },
    { label: "impact.donations", value: data?.donationsCompleted },
    { label: "impact.volunteers", value: data?.activeVolunteers },
    { label: "impact.kgSaved", value: data?.foodSavedKg, suffix: " kg" },
  ];
  return (
    <section className="counters" aria-labelledby="live-title" aria-busy={loading}>
      <h2 id="live-title" className="section-title">
        {t("landing.liveTitle")}
      </h2>
      <ul className="counter-grid" data-reveal="stagger">
        {items.map((i) => (
          <li key={i.label} className="counter">
            <span className="counter-value">
              {i.value === undefined ? "…" : <CountUp value={i.value} format={(n) => `${formatNumber(n, lang)}${i.suffix ?? ""}`} />}
            </span>
            <span className="counter-label">{t(i.label)}</span>
          </li>
        ))}
      </ul>
      <p className="muted small">
        {t("impact.kgNote")} · <Link to="/impact">{t("landing.seeImpact")}</Link>
      </p>
    </section>
  );
}

function Steps({ title, steps, tone }: { title: string; steps: typeof DONOR_STEPS; tone: "saffron" | "green" }) {
  const { t } = useI18n();
  return (
    <section className={`how how-${tone}`}>
      <h3 className="how-title">{title}</h3>
      <ol className="how-steps">
        {steps.map((s, i) => (
          <li key={s.title} className="how-step">
            <span className="how-num" aria-hidden="true">
              {i + 1}
            </span>
            <span className="how-icon" aria-hidden="true">
              <Icon name={s.icon} size={22} />
            </span>
            <div>
              <p className="how-step-title">{t(s.title)}</p>
              <p className="muted">{t(s.body)}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function Landing() {
  const { t } = useI18n();
  const { user } = useAuth();
  const donateTo = user ? (user.role === "donor" ? "/donate/new" : roleHome(user.role)) : "/signup?role=donor";
  const helpTo = user ? (user.role === "volunteer" || user.role === "ngo" ? "/near" : roleHome(user.role)) : "/signup?role=volunteer";

  return (
    <div className="landing">
      <section className="hero">
        <div className="hero-text">
          <p className="eyebrow">{t("landing.eyebrow")}</p>
          <h1 className="hero-title">{t("landing.title")}</h1>
          <p className="hero-lead">{t("landing.lead")}</p>
          <div className="hero-ctas">
            <Link to={donateTo} className="btn btn-primary btn-big">
              <Icon name="bag" /> {t("landing.ctaDonate")}
            </Link>
            <Link to={helpTo} className="btn btn-green btn-big">
              <Icon name="truck" /> {t("landing.ctaHelp")}
            </Link>
          </div>
          <p className="muted small">
            {t("landing.ngoLine")} <Link to="/signup?role=ngo">{t("landing.ngoLink")}</Link>
          </p>
        </div>
        <HeroArt />
      </section>

      <section className="problem" aria-labelledby="problem-title" data-reveal>
        <h2 id="problem-title" className="section-title">
          {t("landing.problemTitle")}
        </h2>
        <blockquote className="fact">
          <p>{t("landing.fao")}</p>
          <footer>{t("landing.faoSource")}</footer>
        </blockquote>
        <p>{t("landing.problemBody")}</p>
      </section>

      <section aria-labelledby="how-title">
        <h2 id="how-title" className="section-title">
          {t("landing.howTitle")}
        </h2>
        <div className="how-grid" data-reveal="stagger">
          <Steps title={t("landing.forDonors")} steps={DONOR_STEPS} tone="saffron" />
          <Steps title={t("landing.forVolunteers")} steps={VOL_STEPS} tone="green" />
        </div>
      </section>

      <Counters />

      <section className="trust" aria-labelledby="trust-title">
        <h2 id="trust-title" className="section-title">
          {t("landing.trustTitle")}
        </h2>
        <ul className="trust-list" data-reveal="stagger">
          <li>
            <Icon name="shield" /> {t("landing.trust1")}
          </li>
          <li>
            <Icon name="check" /> {t("landing.trust2")}
          </li>
          <li>
            <Icon name="hands" /> {t("landing.trust3")}
          </li>
        </ul>
      </section>
    </div>
  );
}
