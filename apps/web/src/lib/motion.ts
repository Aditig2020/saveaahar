/**
 * Small motion helpers. Motion is on only when the browser can do it and the person hasn't asked for less:
 * no IntersectionObserver or matchMedia (old browsers, jsdom in tests) or prefers-reduced-motion → off,
 * and everything renders in its final state.
 */
export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return true;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function motionAllowed(): boolean {
  return typeof window !== "undefined" && typeof window.IntersectionObserver === "function" && !prefersReducedMotion();
}

/** Cheap WebGL probe. Only called when motion is allowed, so tests never touch canvas. */
export function hasWebGL(): boolean {
  try {
    const c = document.createElement("canvas");
    return Boolean(c.getContext("webgl2") ?? c.getContext("webgl"));
  } catch {
    return false;
  }
}

export type HeroMode = "3d" | "static";

/** True when the person has asked their browser to save data. */
export function saveData(): boolean {
  if (typeof navigator === "undefined") return false;
  const c = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  return Boolean(c?.saveData);
}

/**
 * The 3D hero runs only with motion allowed, data saver off and WebGL present;
 * otherwise the static drawing of the same scene.
 */
export function chooseHeroMode(env: { motion: boolean; saveData?: boolean; webgl: () => boolean }): HeroMode {
  if (!env.motion || env.saveData) return "static";
  return env.webgl() ? "3d" : "static";
}

export const easeOutCubic = (x: number) => 1 - Math.pow(1 - x, 3);
