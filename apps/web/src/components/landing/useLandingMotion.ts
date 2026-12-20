import { useEffect, type RefObject } from "react";
import { storyFromProgress, type CityControl, type CityMarks } from "../city/control";
import { addTick } from "../../lib/ticker";
import { motionAllowed } from "../../lib/motion";

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const PHONE = 760;

/** Stepped skyline edge: blocks rise one after another as the band arrives (p 0 to 1). */
function drawEdge(svg: SVGSVGElement, p: number, vw = window.innerWidth) {
  const N = vw < PHONE ? 16 : 30;
  const W = 1200;
  const H = 140;
  let d = `M0 ${H} `;
  let l = "";
  let dotY = H;
  for (let i = 0; i < N; i++) {
    const prof = 0.35 + 0.65 * Math.abs(Math.sin(i * 1.93 + 0.4) * Math.cos(i * 0.71));
    const x0 = (i / N) * W;
    const x1 = ((i + 1) / N) * W;
    const rise = smooth(0, 1, p * 1.7 - (i / N) * 0.7);
    const y = H - H * rise * lerp(prof, 1, smooth(0.55, 1, p));
    d += `L${x0.toFixed(1)} ${y.toFixed(1)} L${x1.toFixed(1)} ${y.toFixed(1)} `;
    l += `${i ? "L" : "M"}${x0.toFixed(1)} ${y.toFixed(1)} L${x1.toFixed(1)} ${y.toFixed(1)} `;
    if (p * W >= x0 && p * W < x1) dotY = y;
  }
  svg.querySelector(".lp-edge-fill")?.setAttribute("d", `${d}L${W} ${H} Z`);
  svg.querySelector(".lp-edge-line")?.setAttribute("d", l);
  const dot = svg.querySelector<SVGCircleElement>(".lp-edge-dot");
  if (dot) {
    dot.setAttribute("cx", (clamp(p, 0, 0.999) * W).toFixed(1));
    dot.setAttribute("cy", dotY.toFixed(1));
    dot.style.opacity = p > 0.02 && p < 0.98 ? "1" : "0";
  }
}

/**
 * Scroll-driven motion for the home page, on one shared animation frame: it feeds the 3D map (scroll, speed,
 * story progress, pointer), pins the "How it works" story, lights the statement word by word, runs the marquee at
 * scroll speed, raises the stepped edges, drifts the ghost numerals and opens map windows on phones.
 * Each frame reads every rect first and only then writes, and skips both when nothing has moved.
 * With reduced motion (or no IntersectionObserver, as in tests) it only draws final states.
 */
export function useLandingMotion(root: RefObject<HTMLElement | null>, ctl: CityControl, veil: RefObject<HTMLDivElement | null>, onStage: (i: 0 | 1 | 2) => void) {
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const motion = motionAllowed();
    ctl.reduced = !motion;
    const q = <T extends Element = HTMLElement>(s: string) => el.querySelector<T>(s);
    let edges = [...el.querySelectorAll<SVGSVGElement>(".lp-edge")];
    if (!motion) {
      edges.forEach((s) => drawEdge(s, 1));
      ctl.story = 3;
      return;
    }

    const hero = q(".lp-hero");
    const why = q(".lp-why");
    const how = q(".lp-how");
    const rail = q(".lp-rail");
    // The counters band leaves the page if its figures fail to load, so it is looked up again on every measure.
    let live = q(".lp-live");
    let band = q(".lp-live-band");
    const trust = q(".lp-trust");
    const ngo = q(".lp-ngo");
    const statement = q(".lp-statement");
    const meter = q(".lp-meter");
    const track = q(".lp-marquee-track");
    const ghosts = [...el.querySelectorAll<HTMLElement>("[data-parallax]")].map((g) => ({ g, parent: g.parentElement, sp: Number(g.dataset.parallax ?? 0.35) }));
    const mapWindow = q(".lp-map-window");
    const steps = [...el.querySelectorAll<HTMLElement>(".lp-step")];
    const magnets = [...el.querySelectorAll<HTMLElement>("[data-magnetic]")];
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

    let edgeP = edges.map(() => -1);
    let edgeTop = edges.map(() => 0);

    // Viewport and layout facts, refreshed on resize, never read inside the frame.
    let vw = window.innerWidth;
    let vh = window.innerHeight;
    let mqWidth = 0;
    let layoutDirty = 2;
    let storyRange: [number, number] = [0, 1];
    const measure = () => {
      vw = window.innerWidth;
      vh = window.innerHeight;
      const phone = vw < PHONE;
      ctl.phone = phone;
      mqWidth = track ? track.scrollWidth / 2 : 0;
      layoutDirty = 2;
      live = q(".lp-live");
      band = q(".lp-live-band");
      const nowEdges = [...el.querySelectorAll<SVGSVGElement>(".lp-edge")];
      if (nowEdges.length !== edges.length || nowEdges.some((e, i) => e !== edges[i])) {
        edges = nowEdges;
        edgeP = edges.map(() => -1);
        edgeTop = edges.map(() => 0);
      }
      if (!why || !how || !trust || !ngo) return;
      const sy = window.scrollY;
      const box = (n: HTMLElement) => {
        const r = n.getBoundingClientRect();
        return { top: r.top + sy, bottom: r.bottom + sy };
      };
      const w = box(why);
      const h = box(how);
      const tr = box(trust);
      const l = live ? box(live) : { top: tr.top, bottom: tr.top };
      const n = box(ngo);
      let range: [number, number];
      if (!phone) range = [h.top, h.bottom - vh];
      else if (rail) {
        const r = box(rail);
        range = [r.top - vh * 0.7, r.bottom - vh * 0.75];
      } else range = [h.top, h.bottom];
      const camRange: [number, number] = phone ? [range[0] - vh * 0.25, range[1] + vh * 0.15] : range;
      const marks: CityMarks = {
        why0: w.top - vh * 0.9,
        why1: w.top - vh * 0.3,
        why2: w.bottom - vh * 0.7,
        how: camRange,
        live0: l.top - vh * 0.45,
        live1: l.bottom - vh * 0.85,
        trust0: tr.top - vh * 0.45,
        trust1: tr.bottom - vh * 0.8,
        ngo0: n.top - vh * 0.45,
        ngo1: n.bottom - vh * 0.8,
        end: Math.max(0, document.documentElement.scrollHeight - vh),
      };
      storyRange = range;
      ctl.marks = marks;
      ctl.dirty = 3;
    };
    measure();
    const ro = typeof ResizeObserver === "function" ? new ResizeObserver(() => measure()) : null;
    ro?.observe(el);
    ro?.observe(document.body);
    window.addEventListener("resize", measure);
    void document.fonts?.ready.then(measure);

    // marquee: the track holds two copies, so it loops seamlessly
    let mqX = 0;
    let mqSkew = 0;
    let mqDir = -1;
    let lastY = -1;
    let lastT = -1;
    let stage = -1;
    const mag = magnets.map(() => ({ x: 0, y: 0, tx: 0, ty: 0, cx: 0, cy: 0, on: false }));
    let lastMask = "";

    // Style writes only when the value changes, so a still page restyles nothing.
    const written = new WeakMap<HTMLElement, Record<string, string>>();
    const set = (n: HTMLElement | null, prop: string, v: string) => {
      if (!n) return;
      let w = written.get(n);
      if (!w) written.set(n, (w = {}));
      if (w[prop] === v) return;
      w[prop] = v;
      n.style.setProperty(prop, v);
    };

    // Reused every frame, so the frame allocates little.
    const ghostRect = ghosts.map(() => ({ top: 0, height: 0 }));
    const holes: [number, number][] = [];

    const tick = (now: number) => {
      const dt = lastT < 0 ? 1 / 60 : Math.min(0.1, (now - lastT) / 1000);
      lastT = now;

      // ---- read: the scroll position, then every rect the frame needs (one layout at most) ----
      const y = window.scrollY;
      const moved = y !== lastY || layoutDirty > 0;
      const vel = lastY < 0 ? 0 : y - lastY;
      lastY = y;
      let heroBottom = 0;
      let st: DOMRect | null = null;
      let veilRects: { top: number; bottom: number }[] | null = null;
      if (moved) {
        if (hero) heroBottom = hero.getBoundingClientRect().bottom;
        if (statement) st = statement.getBoundingClientRect();
        for (let i = 0; i < edges.length; i++) edgeTop[i] = edges[i]!.getBoundingClientRect().top;
        for (let i = 0; i < ghosts.length; i++) {
          const r = ghosts[i]!.parent?.getBoundingClientRect();
          ghostRect[i]!.top = r?.top ?? 0;
          ghostRect[i]!.height = r?.height ?? 0;
        }
        if (veil.current && vw < PHONE) veilRects = readVeil();
      }

      // ---- write ----
      ctl.scrollY = y;
      ctl.velocity = lerp(ctl.velocity, vel, 0.2);
      if (Math.abs(ctl.velocity) < 0.01) ctl.velocity = 0;

      if (moved) {
        if (layoutDirty > 0) layoutDirty--;
        // pinned story
        const p = clamp((y - storyRange[0]) / Math.max(1, storyRange[1] - storyRange[0]), 0, 1);
        ctl.story = storyFromProgress(p);
        const idx = ctl.story < 0.98 ? 0 : ctl.story < 1.98 ? 1 : 2;
        if (idx !== stage) {
          stage = idx;
          onStage(idx as 0 | 1 | 2);
        }
        set(meter, "--p", clamp(ctl.story / 3, 0, 1).toFixed(3));
        if (hero) ctl.heroVisible = heroBottom > vh * 0.2;

        // statement: words go from dim to full between 82% and 42% of the screen
        if (statement && st) {
          const f = clamp((vh * 0.82 - st.top) / Math.max(1, st.height + vh * 0.4), 0, 1);
          set(statement, "--fill", f.toFixed(3));
        }

        // stepped edges rise as each band arrives
        for (let i = 0; i < edges.length; i++) {
          const endAt = edges[i]!.classList.contains("lp-edge-foot") ? 0.55 : 0.35;
          const ep = clamp((vh - edgeTop[i]!) / (vh * (1 - endAt)), 0, 1);
          if (Math.abs(ep - edgeP[i]!) > 0.002) {
            edgeP[i] = ep;
            drawEdge(edges[i]!, ep, vw);
          }
        }

        // ghost numerals drift slower than the page
        for (let i = 0; i < ghosts.length; i++) {
          const { g, sp } = ghosts[i]!;
          const r = ghostRect[i]!;
          const gp = clamp((vh - r.top) / (vh + r.height), 0, 1);
          set(g, "transform", `translate3d(0, ${lerp(60 * sp, -60 * sp, gp).toFixed(1)}%, 0)`);
        }

        // phones: open the veil over the gaps between text, so the city shows through
        if (veil.current) writeVeil(veil.current, veilRects);
      }

      // marquee speed and skew follow the scroll; it is the one thing that moves on its own
      if (track) {
        const sv = clamp(ctl.velocity, -40, 40);
        if (Math.abs(sv) > 0.5) mqDir = sv > 0 ? -1 : 1;
        mqX += mqDir * (60 + Math.abs(sv) * 16) * dt;
        if (mqWidth > 0) {
          if (mqX <= -mqWidth) mqX += mqWidth;
          if (mqX > 0) mqX -= mqWidth;
        }
        mqSkew = lerp(mqSkew, clamp(-sv * 0.35, -10, 10), 0.1);
        track.style.transform = `translate3d(${mqX.toFixed(1)}px,0,0) skewX(${mqSkew.toFixed(2)}deg)`;
      }

      // magnetic buttons: a small, quick pull toward the pointer
      const k = 1 - Math.exp(-dt * 22);
      for (let i = 0; i < magnets.length; i++) {
        const s = mag[i]!;
        if (!s.on && !s.x && !s.y) continue;
        s.x = lerp(s.x, s.tx, k);
        s.y = lerp(s.y, s.ty, k);
        if (!s.tx && !s.ty && Math.abs(s.x) < 0.05 && Math.abs(s.y) < 0.05) {
          s.x = s.y = 0;
          s.on = false;
          magnets[i]!.style.transform = "";
        } else magnets[i]!.style.transform = `translate3d(${s.x.toFixed(2)}px, ${s.y.toFixed(2)}px, 0)`;
      }
    };

    const readVeil = () => {
      const rects: { top: number; bottom: number }[] = [];
      if (mapWindow) rects.push(mapWindow.getBoundingClientRect());
      let prev: DOMRect | null = null;
      for (const s of steps) {
        const r = s.getBoundingClientRect();
        if (prev) rects.push({ top: prev.bottom + 12, bottom: r.top - 12 });
        prev = r;
      }
      if (live && band) rects.push({ top: live.getBoundingClientRect().top + 40, bottom: band.getBoundingClientRect().top + 20 });
      return rects;
    };
    const writeVeil = (v: HTMLDivElement, rects: { top: number; bottom: number }[] | null) => {
      holes.length = 0;
      if (!rects) {
        ctl.holes = [];
        if (lastMask) {
          v.style.maskImage = v.style.webkitMaskImage = "";
          lastMask = "";
        }
        return;
      }
      const H = vh;
      const stops: string[] = [];
      for (const r of rects) {
        if (r.bottom < 0 || r.top > H || r.bottom - r.top < 60) continue;
        holes.push([r.top, r.bottom]);
        const a = Math.max(-40, r.top);
        const b = Math.min(H + 40, r.bottom);
        stops.push(`#000 ${(a - 30).toFixed(0)}px`, `rgba(0,0,0,.18) ${(a + 30).toFixed(0)}px`, `rgba(0,0,0,.18) ${(b - 30).toFixed(0)}px`, `#000 ${(b + 30).toFixed(0)}px`);
      }
      ctl.holes = holes.slice();
      const m = stops.length ? `linear-gradient(to bottom, ${stops.join(", ")})` : "";
      if (m !== lastMask) {
        v.style.maskImage = v.style.webkitMaskImage = m;
        lastMask = m;
      }
    };

    const onPointer = (e: PointerEvent) => {
      ctl.pointer = [(e.clientX / vw) * 2 - 1, (e.clientY / vh) * 2 - 1];
    };
    window.addEventListener("pointermove", onPointer, { passive: true });

    // Magnets measure their rest position once on entry, so moving over them reads no layout.
    const magnetOff: (() => void)[] = [];
    if (fine) {
      magnets.forEach((m, i) => {
        const s = mag[i]!;
        const enter = () => {
          const r = m.getBoundingClientRect();
          s.cx = r.left + r.width / 2 - s.x;
          s.cy = r.top + r.height / 2 - s.y;
        };
        const move = (e: PointerEvent) => {
          s.tx = clamp((e.clientX - s.cx) * 0.14, -6, 6);
          s.ty = clamp((e.clientY - s.cy) * 0.14, -4, 4);
          s.on = true;
        };
        const leave = () => {
          s.tx = 0;
          s.ty = 0;
        };
        m.addEventListener("pointerenter", enter);
        m.addEventListener("pointermove", move);
        m.addEventListener("pointerleave", leave);
        magnetOff.push(() => {
          m.removeEventListener("pointerenter", enter);
          m.removeEventListener("pointermove", move);
          m.removeEventListener("pointerleave", leave);
          m.style.transform = "";
        });
      });
    }

    const off = addTick(tick);
    return () => {
      off();
      ro?.disconnect();
      window.removeEventListener("resize", measure);
      window.removeEventListener("pointermove", onPointer);
      magnetOff.forEach((f) => f());
      ctl.marks = null;
    };
    // Built once per mount; the page's structure does not change while it is open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
