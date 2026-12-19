/** One requestAnimationFrame loop shared by everything that moves on the home page (the 3D map and the page motion). */
type Tick = (nowMs: number) => void;

const ticks = new Set<Tick>();
let raf = 0;

function loop(now: number) {
  raf = ticks.size ? requestAnimationFrame(loop) : 0;
  for (const t of ticks) t(now);
}

export function addTick(t: Tick): () => void {
  ticks.add(t);
  if (!raf && typeof requestAnimationFrame === "function") raf = requestAnimationFrame(loop);
  return () => {
    ticks.delete(t);
    if (!ticks.size && raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  };
}
