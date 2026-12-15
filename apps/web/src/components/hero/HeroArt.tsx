import { Component, lazy, Suspense, useEffect, useState, type ReactNode } from "react";
import { useI18n, type MessageKey } from "../../i18n";
import { chooseHeroMode, hasWebGL, motionAllowed, saveData, type HeroMode } from "../../lib/motion";
import { Icon, type IconName } from "../Icon";
import { HeroStatic } from "./HeroStatic";
import type { Stage } from "./scene";

// Its own chunk: three.js loads only when the 3D hero actually runs.
const HeroScene = lazy(() => import("./HeroScene"));

const STAGES: { key: MessageKey; icon: IconName }[] = [
  { key: "timeline.available", icon: "bag" },
  { key: "timeline.picked_up", icon: "truck" },
  { key: "timeline.delivered", icon: "heart" },
];

/** Any error from the 3D chunk (load failure, no WebGL context) drops back to the drawing. */
class SceneBoundary extends Component<{ onError: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onError();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

export function HeroArt({ initialMode }: { initialMode?: HeroMode }) {
  const { t } = useI18n();
  const [mode, setMode] = useState<HeroMode>(() => initialMode ?? chooseHeroMode({ motion: motionAllowed(), saveData: saveData(), webgl: hasWebGL }));
  const [ready, setReady] = useState(false);
  const [stage, setStage] = useState<Stage | null>(null);
  // Fetch the 3D chunk once the page has painted and gone idle, so it never competes with the text and buttons.
  const [load, setLoad] = useState(false);
  const live = mode === "3d";
  useEffect(() => {
    if (!live || load) return;
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };
    if (w.requestIdleCallback) {
      w.requestIdleCallback(() => setLoad(true), { timeout: 1200 });
    } else {
      setTimeout(() => setLoad(true), 300);
    }
  }, [live, load]);
  const fail = () => {
    setMode("static");
    setReady(false);
    setStage(null);
  };

  return (
    <figure className="hero-art" data-mode={mode} data-ready={live && ready ? "" : undefined}>
      <div className="hero-stage">
        <HeroStatic className="hero-static" />
        {live && load && (
          <SceneBoundary onError={fail}>
            <Suspense fallback={null}>
              <HeroScene onStage={setStage} onReady={() => setReady(true)} onFail={fail} />
            </Suspense>
          </SceneBoundary>
        )}
      </div>
      <figcaption className="sr-only">{t("landing.heroArt")}</figcaption>
      <ol className="hero-steps">
        {STAGES.map((s, i) => {
          const on = !live || !ready || stage === null || stage >= i;
          return (
            <li key={s.key} className="hero-step" data-on={on ? "" : undefined} data-current={live && ready && stage === i ? "" : undefined}>
              <Icon name={s.icon} size={16} /> {t(s.key)}
            </li>
          );
        })}
      </ol>
    </figure>
  );
}
