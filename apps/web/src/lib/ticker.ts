/** One requestAnimationFrame loop shared by everything that moves on the home page (smooth scroll, page motion, 3D map). */
type Tick = (nowMs: number) => void;

// Early ticks (smooth scroll) run before the rest, so page motion and the map read this frame's scroll position.
const early = new Set<Tick>();
const ticks = new Set<Tick>();
let raf = 0;

function loop(now: number) {
  raf = early.size || ticks.size ? requestAnimationFrame(loop) : 0;
  for (const t of early) t(now);
  for (const t of ticks) t(now);
}

export function addTick(t: Tick, opts: { early?: boolean } = {}): () => void {
  const set = opts.early ? early : ticks;
  set.add(t);
  if (!raf && typeof requestAnimationFrame === "function") raf = requestAnimationFrame(loop);
  return () => {
    set.delete(t);
    if (!early.size && !ticks.size && raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  };
}
