import Lenis from "lenis";
import "lenis/dist/lenis.css";
import { useEffect } from "react";
import { addTick } from "../../lib/ticker";
import { motionAllowed } from "../../lib/motion";

/**
 * Lenis smooth scrolling for the home page only, driven by the shared ticker. It smooths wheel input on the
 * window's own scroll, so sticky pins, keyboard scrolling, hash links and focus scrolling stay native.
 * Off with reduced motion (and in tests, where motion is off).
 */
export function useSmoothScroll() {
  useEffect(() => {
    if (!motionAllowed()) return;
    const lenis = new Lenis({
      lerp: 0.1,
      wheelMultiplier: 1,
      smoothWheel: true,
      syncTouch: false,
      autoRaf: false,
      anchors: false,
      smoothKeyboard: false,
      stopInertiaOnNavigate: true,
    });
    const off = addTick((now) => lenis.raf(now), { early: true });
    return () => {
      off();
      lenis.destroy();
    };
  }, []);
}
