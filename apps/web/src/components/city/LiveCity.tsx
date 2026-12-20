import { useEffect, useRef, useState, type RefObject } from "react";
import { useI18n } from "../../i18n";
import { addTick } from "../../lib/ticker";
import { chooseHeroMode, hasWebGL, motionAllowed, saveData, type HeroMode } from "../../lib/motion";
import { useTheme } from "../../lib/theme";
import { CityStill } from "./CityStill";
import type { CityControl } from "./control";

export interface PinLabel {
  text: string;
  tone: "wait" | "leaf" | "steel";
}

/**
 * The live neighbourhood behind the home page: one fixed WebGL canvas for the whole page, under a veil that keeps
 * text readable. Runs only with motion allowed, data saver off and WebGL present; otherwise (and while the 3D chunk
 * loads, or if it fails) the still plan drawing shows instead.
 */
export function LiveCity({
  ctl,
  veilRef,
  storyLabel,
  hoverLabel,
  initialMode,
}: {
  ctl: CityControl;
  veilRef?: RefObject<HTMLDivElement | null>;
  storyLabel?: PinLabel;
  hoverLabel?: PinLabel;
  initialMode?: HeroMode;
}) {
  const { t } = useI18n();
  const [theme] = useTheme();
  const [mode, setMode] = useState<HeroMode>(() => initialMode ?? chooseHeroMode({ motion: motionAllowed(), saveData: saveData(), webgl: hasWebGL }));
  const [ready, setReady] = useState(false);
  const [load, setLoad] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const storyRef = useRef<HTMLDivElement>(null);
  const hoverRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<{ setTheme: (t: "light" | "dark") => void } | null>(null);
  const themeRef = useRef(theme);
  themeRef.current = theme;
  const live = mode === "3d";

  // Fetch the 3D chunk once the page has painted and gone idle, so it never competes with the text and buttons.
  useEffect(() => {
    if (!live || load) return;
    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };
    if (w.requestIdleCallback) w.requestIdleCallback(() => setLoad(true), { timeout: 900 });
    else setTimeout(() => setLoad(true), 300);
  }, [live, load]);

  useEffect(() => {
    if (!live || !load) return;
    let cancelled = false;
    let stop: (() => void) | null = null;
    let dispose: (() => void) | null = null;
    const fail = () => {
      if (cancelled) return;
      stop?.();
      dispose?.();
      sceneRef.current = null;
      setReady(false);
      setMode("static");
    };
    const canvas = canvasRef.current;
    const onLost = (e: Event) => {
      e.preventDefault();
      fail();
    };
    import("./cityScene")
      .then(({ createCityScene }) => {
        if (cancelled || !canvas || !storyRef.current || !hoverRef.current) return;
        const scene = createCityScene(canvas, ctl, { story: storyRef.current, hover: hoverRef.current }, themeRef.current);
        sceneRef.current = scene;
        dispose = () => scene.dispose();
        const onResize = () => scene.resize();
        window.addEventListener("resize", onResize);
        canvas.addEventListener("webglcontextlost", onLost);
        const off = addTick((now) => scene.frame(now));
        stop = () => {
          off();
          window.removeEventListener("resize", onResize);
          canvas.removeEventListener("webglcontextlost", onLost);
        };
        // Reveal after the first frames are on screen, so the still drawing never flashes to an empty canvas.
        requestAnimationFrame(() => requestAnimationFrame(() => !cancelled && setReady(true)));
      })
      .catch(fail);
    return () => {
      cancelled = true;
      stop?.();
      dispose?.();
      sceneRef.current = null;
    };
  }, [live, load, ctl]);

  useEffect(() => {
    sceneRef.current?.setTheme(theme);
  }, [theme]);

  return (
    <figure className="city" data-mode={mode} data-ready={live && ready ? "" : undefined}>
      {!(live && ready) && <CityStill className="city-still" />}
      {live && <canvas ref={canvasRef} className="city-canvas" aria-hidden="true" />}
      <div className="city-veil" ref={veilRef} aria-hidden="true" />
      <div className="pin-labels" aria-hidden="true">
        <div className="pin-label" ref={storyRef} data-tone={storyLabel?.tone ?? "wait"}>
          <span className="pl-dot" />
          <span className="pl-text">{storyLabel?.text}</span>
        </div>
        <div className="pin-label" ref={hoverRef} data-tone={hoverLabel?.tone ?? "wait"}>
          <span className="pl-dot" />
          <span className="pl-text">{hoverLabel?.text}</span>
        </div>
      </div>
      <figcaption className="sr-only">{t("landing.heroArt")}</figcaption>
    </figure>
  );
}
