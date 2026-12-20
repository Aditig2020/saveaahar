import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Link } from "react-router";
import { useApi } from "../api/context";
import { listingKm, storyKm } from "../components/city/cityData";
import { createControl } from "../components/city/control";
import { LiveCity, type PinLabel } from "../components/city/LiveCity";
import { CountUp } from "../components/CountUp";
import { NearPanel } from "../components/landing/NearPanel";
import { formatKm, SAMPLE_LISTINGS, todayAt } from "../components/landing/sample";
import { useLandingMotion } from "../components/landing/useLandingMotion";
import { Words } from "../components/landing/Words";
import { useAuth } from "../hooks/useAuth";
import { useNow } from "../hooks/useNow";
import { useQuery } from "../hooks/useQuery";
import { translate, useI18n, type MessageKey } from "../i18n";
import { formatNumber, formatTime } from "../i18n/format";
import { roleHome } from "../navigation";
// Home-only styles travel with the home chunk, so other routes don't load them.
import "../styles/landing.css";

function Arrow() {
  return (
    <svg className="lp-arrow" viewBox="0 0 20 20" aria-hidden="true">
      <path d="M4 10h11M11 5l5 5-5 5" />
    </svg>
  );
}

function SecKey({ n, label }: { n: string; label: string }) {
  return (
    <p className="lp-key mono">
      <span>{n}</span>
      <span>{label}</span>
    </p>
  );
}

function Edge({ className = "" }: { className?: string }) {
  return (
    <svg className={`lp-edge ${className}`} viewBox="0 0 1200 140" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <path className="lp-edge-fill" d="M0 0 H1200 V140 H0 Z" />
      <path className="lp-edge-line" d="" />
      <circle className="lp-edge-dot" r="3.5" cx="0" cy="140" />
    </svg>
  );
}

const STORY: { status: MessageKey; time: [number, number]; donor: [MessageKey, MessageKey]; vol: [MessageKey, MessageKey]; tone: string }[] = [
  { status: "status.available", time: [19, 42], donor: ["landing.donor1", "landing.donor1b"], vol: ["landing.vol1", "landing.vol1b"], tone: "wait" },
  { status: "status.claimed", time: [19, 49], donor: ["landing.donor2", "landing.donor2b"], vol: ["landing.vol2", "landing.vol2b"], tone: "leaf" },
  { status: "status.delivered", time: [20, 31], donor: ["landing.donor3", "landing.donor3b"], vol: ["landing.vol3", "landing.vol3b"], tone: "steel" },
];

function Counters() {
  const api = useApi();
  const { t, lang } = useI18n();
  const { data, loading, error } = useQuery(() => api.impact(), "impact");
  if (error) return null;
  const items: { label: MessageKey; value?: number; unit?: string }[] = [
    { label: "impact.meals", value: data?.mealsDelivered },
    { label: "impact.donations", value: data?.donationsCompleted },
    { label: "impact.volunteers", value: data?.activeVolunteers },
    { label: "impact.kgSaved", value: data?.foodSavedKg, unit: " kg" },
  ];
  return (
    <section className="lp-live" aria-labelledby="live-title" aria-busy={loading}>
      <Edge />
      <div className="lp-live-band">
        <div className="lp-wrap">
          <SecKey n="03" label={t("landing.key.live")} />
          <h2 id="live-title" className="lp-title" data-reveal="words">
            <Words text={t("landing.liveTitle")} />
          </h2>
          <dl className="lp-counters" data-reveal="stagger">
            {items.map((i) => (
              <div key={i.label} className="lp-counter">
                <dt>{t(i.label)}</dt>
                <dd>
                  {i.value === undefined ? (
                    "…"
                  ) : (
                    <CountUp value={i.value} format={(n) => formatNumber(n, lang)} />
                  )}
                  {i.unit && i.value !== undefined && <span className="lp-unit">{i.unit}</span>}
                </dd>
              </div>
            ))}
          </dl>
          <p className="lp-live-foot mono">
            <span>{t("impact.kgNote")}</span>
            <Link to="/impact" className="lp-ulink">
              {t("landing.seeImpact")}
            </Link>
          </p>
        </div>
      </div>
    </section>
  );
}

export function Landing() {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const donateTo = user ? (user.role === "donor" ? "/donate/new" : roleHome(user.role)) : "/signup?role=donor";
  const helpTo = user ? (user.role === "volunteer" || user.role === "ngo" ? "/near" : roleHome(user.role)) : "/signup?role=volunteer";
  const ctl = useMemo(() => createControl(), []);
  const rootRef = useRef<HTMLDivElement>(null);
  const veilRef = useRef<HTMLDivElement>(null);
  const [stage, setStage] = useState<0 | 1 | 2>(0);
  const [hover, setHover] = useState(-1);
  const [pinned, setPinned] = useState(-1);
  const now = useNow(15_000);
  useLandingMotion(rootRef, ctl, veilRef, setStage);

  const lit = hover >= 0 ? hover : pinned;
  useEffect(() => {
    // Real listings (signed in) are not on the illustrative map, so only the samples light a pin.
    ctl.hover = user ? -1 : lit;
  }, [ctl, lit, user]);

  const plates = t("listing.servings", { n: formatNumber(40, lang) });
  const storyLabel: PinLabel =
    stage === 0
      ? { tone: "wait", text: `${t("landing.sample.story")} · ${plates} · ${t("status.available")}` }
      : stage === 1
        ? { tone: "leaf", text: `${t("status.claimed")} · ${t("listing.kmAway", { km: formatKm(storyKm, lang) })}` }
        : { tone: "steel", text: `${t("status.delivered")} · ${plates}` };
  const hoverSample = SAMPLE_LISTINGS[Math.max(0, lit)]!;
  const hoverLabel: PinLabel = {
    tone: "wait",
    text: `${t(hoverSample.dish)} · ${t("listing.kmAway", { km: formatKm(listingKm[Math.max(0, lit)]!, lang) })}`,
  };
  const marquee = (["status.available", "status.claimed", "status.picked_up", "status.delivered"] as const).flatMap((k) => [translate("en", k), translate("hi", k)]);

  return (
    <div className="landing" ref={rootRef}>
      <LiveCity ctl={ctl} veilRef={veilRef} storyLabel={storyLabel} hoverLabel={hoverLabel} />
      <div className="lp-cursor" aria-hidden="true">
        <span className="lp-cursor-ring" />
      </div>

      {/* ---------------- hero ---------------- */}
      <section className="lp-hero" aria-labelledby="hero-title">
        <div className="lp-hero-copy">
          <p className="lp-eyebrow mono">
            <span className="lp-live-dot" aria-hidden="true" />
            <span>{t("landing.eyebrow")}</span>
          </p>
          <h1 id="hero-title" className="lp-hero-title" data-reveal="words">
            <Words text={t("landing.title")} />
          </h1>
          <p className="lp-lead">{t("landing.lead")}</p>
          <div className="lp-ctas">
            <Link to={donateTo} className="lp-btn lp-btn-solid" data-magnetic>
              <span>{t("landing.ctaDonate")}</span>
              <Arrow />
            </Link>
            <Link to={helpTo} className="lp-btn lp-btn-line" data-magnetic>
              <span>{t("landing.ctaHelp")}</span>
              <Arrow />
            </Link>
          </div>
          <p className="lp-ngo-inline">
            {t("landing.ngoLine")}{" "}
            <Link to="/signup?role=ngo" className="lp-ulink">
              {t("landing.ngoLink")}
            </Link>
          </p>
        </div>

        <div className="lp-map-window" aria-hidden="true" />

        <NearPanel hover={hover} pinned={pinned} onHover={setHover} onPin={setPinned} />

        <div className="lp-hud mono">
          <ul className="lp-legend">
            <li>
              <i className="lp-lg lp-lg-wait" aria-hidden="true" />
              {t("status.available")}
            </li>
            <li>
              <i className="lp-lg lp-lg-claim" aria-hidden="true" />
              {t("status.claimed")}
            </li>
            <li>
              <i className="lp-lg lp-lg-shelter" aria-hidden="true" />
              {t("landing.hud.shelter")}
            </li>
          </ul>
          <p className="lp-hud-right">
            <span className="lp-clock">{formatTime(new Date(now).toISOString(), lang)}</span>
            <span>{t("landing.hud.illustrative")}</span>
          </p>
        </div>
      </section>

      {/* ---------------- why it matters ---------------- */}
      <section className="lp-why" aria-labelledby="why-title">
        <div className="lp-ghost" aria-hidden="true" data-parallax="0.35">
          <span>1</span>
          <span className="lp-ghost-s">/</span>
          <span>3</span>
        </div>
        <div className="lp-why-inner">
          <SecKey n="01" label={t("landing.problemTitle")} />
          <h2 id="why-title" className="lp-title" data-reveal="words">
            <Words text={t("landing.problemTitle")} />
          </h2>
          <blockquote className="lp-statement">
            <p style={{ "--n": t("landing.fao").split(" ").length } as CSSProperties}>
              <Words text={t("landing.fao")} />
            </p>
            <footer className="lp-source mono">
              {t("landing.source")} <cite>{t("landing.faoSource")}</cite>
            </footer>
          </blockquote>
          <p className="lp-body" data-reveal>
            {t("landing.problemBody")}
          </p>
          <p className="lp-caption mono" data-reveal>
            <span className="lp-cap-mark" aria-hidden="true" />
            {t("landing.whyCaption")}
          </p>
        </div>
      </section>

      <div className="lp-marquee" aria-hidden="true">
        <div className="lp-marquee-track">
          {[0, 1].map((copy) =>
            marquee.map((w, i) => (
              <span key={`${copy}-${i}`} className="lp-mq-item">
                <span lang={i % 2 ? "hi" : "en"}>{w}</span>
                <i className={`lp-mq-dot lp-mq-${Math.floor(i / 2)}`} />
              </span>
            )),
          )}
        </div>
      </div>

      {/* ---------------- how it works (pinned story) ---------------- */}
      <section className="lp-how" aria-labelledby="how-title">
        <div className="lp-how-pin">
          <div className="lp-how-col">
            <SecKey n="02" label={t("landing.key.how")} />
            <h2 id="how-title" className="lp-title" data-reveal="words">
              <Words text={t("landing.howTitle")} />
            </h2>
            <p className="lp-paths mono" aria-hidden="true">
              <span className="lp-p-donor">{t("landing.forDonors")}</span>
              <span className="lp-p-vol">{t("landing.forVolunteers")}</span>
            </p>
            <ol className="lp-rail">
              {STORY.map((s, i) => (
                <li
                  key={s.status}
                  className={`lp-step${i === stage ? " is-active" : ""}${i < stage ? " is-done" : ""}`}
                  style={{ "--st": `var(--lp-${s.tone})` } as CSSProperties}
                >
                  <div className="lp-step-head mono">
                    <span className="lp-step-num">0{i + 1}</span>
                    <span className="lp-step-status">{t(s.status)}</span>
                    <span className="lp-step-time">{formatTime(todayAt(s.time), lang)}</span>
                  </div>
                  <div className="lp-step-body">
                    <div className="lp-step-pair">
                      <div className="lp-side lp-side-donor">
                        <span className="lp-side-k mono">{t("landing.forDonors")}</span>
                        <h3>{t(s.donor[0])}</h3>
                        <p>{t(s.donor[1])}</p>
                      </div>
                      <div className="lp-side lp-side-vol">
                        <span className="lp-side-k mono">{t("landing.forVolunteers")}</span>
                        <h3>{t(s.vol[0])}</h3>
                        <p>{t(s.vol[1])}</p>
                      </div>
                    </div>
                  </div>
                </li>
              ))}
            </ol>
            <p className="lp-rail-note mono">{t("landing.railNote")}</p>
          </div>
          <div className="lp-meter mono" aria-hidden="true">
            <span className="lp-meter-fill" />
            <span>{t("timeline.available")}</span>
            <span>{t("status.claimed")}</span>
            <span>{t("status.delivered")}</span>
          </div>
        </div>
      </section>

      <Counters />

      {/* ---------------- trust ---------------- */}
      <section className="lp-trust" aria-labelledby="trust-title">
        <div className="lp-trust-inner">
          <SecKey n="04" label={t("landing.key.trust")} />
          <h2 id="trust-title" className="lp-title" data-reveal="words">
            <Words text={t("landing.trustTitle")} />
          </h2>
          <ul className="lp-trust-rows" data-reveal="stagger">
            <li className="lp-trow">
              <span className="lp-t-idx mono">A</span>
              <svg className="lp-t-ico" viewBox="0 0 32 32" aria-hidden="true">
                <path d="M16 3l10 4v8c0 7-4.5 11.5-10 14C10.5 26.5 6 22 6 15V7z" />
                <path d="M11.5 16l3 3 6-6.5" />
              </svg>
              <p>{t("landing.trust1")}</p>
            </li>
            <li className="lp-trow">
              <span className="lp-t-idx mono">B</span>
              <svg className="lp-t-ico" viewBox="0 0 32 32" aria-hidden="true">
                <rect x="7" y="5" width="18" height="23" rx="2.5" />
                <path d="M11 12l2 2 3.5-3.5M11 20l2 2 3.5-3.5M19.5 12.5h2M19.5 20.5h2" />
              </svg>
              <p>{t("landing.trust2")}</p>
            </li>
            <li className="lp-trow">
              <span className="lp-t-idx mono">C</span>
              <svg className="lp-t-ico" viewBox="0 0 32 32" aria-hidden="true">
                <circle cx="16" cy="11" r="4.5" />
                <path d="M7.5 27c1-5 4.5-7.5 8.5-7.5s7.5 2.5 8.5 7.5" />
                <path d="M25 5.5l1.6 1.6L29.5 4" />
              </svg>
              <p>{t("landing.trust3")}</p>
            </li>
          </ul>
        </div>
      </section>

      {/* ---------------- NGOs ---------------- */}
      <section className="lp-ngo" aria-labelledby="ngo-title">
        <div className="lp-ngo-inner">
          <SecKey n="05" label={t("landing.key.ngo")} />
          <h2 id="ngo-title" className="lp-ngo-title" data-reveal="words">
            <Words text={t("landing.ngoLine")} />
          </h2>
          <Link className="lp-ngo-link" to="/signup?role=ngo" data-magnetic>
            <span className="lp-ngo-link-t">{t("landing.ngoLink")}</span>
            <span className="lp-ngo-link-ic" aria-hidden="true">
              <Arrow />
            </span>
          </Link>
          <p className="lp-ngo-cap mono">
            <i className="lp-lg lp-lg-shelter" aria-hidden="true" />
            {t("landing.ngoCaption")}
          </p>
        </div>
      </section>
      <Edge className="lp-edge-foot" />
    </div>
  );
}

export default Landing;
