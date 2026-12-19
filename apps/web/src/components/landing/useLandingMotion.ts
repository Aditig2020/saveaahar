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
function drawEdge(svg: SVGSVGElement, p: number) {
  const N = window.innerWidth < PHONE ? 16 : 30;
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
 * With reduced motion (or no IntersectionObserver, as in tests) it only draws final states.
 */
export function useLandingMotion(root: RefObject<HTMLElement | null>, ctl: CityControl, veil: RefObject<HTMLDivElement | null>, onStage: (i: 0 | 1 | 2) => void) {
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const motion = motionAllowed();
    ctl.reduced = !motion;
    const q = <T extends Element = HTMLElement>(s: string) => el.querySelector<T>(s);
    const edges = [...el.querySelectorAll<SVGSVGElement>(".lp-edge")];
    if (!motion) {
      edges.forEach((s) => drawEdge(s, 1));
      ctl.story = 3;
      return;
    }

    const hero = q(".lp-hero");
    const why = q(".lp-why");
    const how = q(".lp-how");
    const rail = q(".lp-rail");
    const live = q(".lp-live");
    const trust = q(".lp-trust");
    const ngo = q(".lp-ngo");
    const statement = q(".lp-statement");
    const meter = q(".lp-meter");
    const track = q(".lp-marquee-track");
    const ghosts = [...el.querySelectorAll<HTMLElement>("[data-parallax]")];
    const mapWindow = q(".lp-map-window");
    const magnets = [...el.querySelectorAll<HTMLElement>("[data-magnetic]")];
    const cursor = q(".lp-cursor");
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

    let marks: CityMarks | null = null;
    const docTop = (n: Element) => n.getBoundingClientRect().top + window.scrollY;
    const measure = () => {
      const vh = window.innerHeight;
      const phone = window.innerWidth < PHONE;
      ctl.phone = phone;
      if (!why || !how || !live || !trust || !ngo) return;
      const box = (n: HTMLElement) => ({ top: docTop(n), bottom: docTop(n) + n.offsetHeight });
      const w = box(why);
      const h = box(how);
      const l = box(live);
      const tr = box(trust);
      const n = box(ngo);
      let range: [number, number];
      if (!phone) range = [h.top, h.bottom - vh];
      else if (rail) {
        const r = box(rail);
        range = [r.top - vh * 0.7, r.bottom - vh * 0.75];
      } else range = [h.top, h.bottom];
      const camRange: [number, number] = phone ? [range[0] - vh * 0.25, range[1] + vh * 0.15] : range;
      marks = {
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
    let storyRange: [number, number] = [0, 1];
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
    let lastY = window.scrollY;
    let lastT = -1;
    let stage = -1;
    const edgeP = edges.map(() => -1);
    const mag = magnets.map(() => ({ x: 0, y: 0, tx: 0, ty: 0 }));
    let cx = -100;
    let cy = -100;
    let tcx = -100;
    let tcy = -100;

    const tick = (now: number) => {
      const dt = lastT < 0 ? 1 / 60 : Math.min(0.1, (now - lastT) / 1000);
      lastT = now;
      const y = window.scrollY;
      const vh = window.innerHeight;
      const vel = y - lastY;
      lastY = y;
      ctl.scrollY = y;
      ctl.velocity = lerp(ctl.velocity, vel, 0.2);

      // pinned story
      const p = clamp((y - storyRange[0]) / Math.max(1, storyRange[1] - storyRange[0]), 0, 1);
      ctl.story = storyFromProgress(p);
      const idx = ctl.story < 0.98 ? 0 : ctl.story < 1.98 ? 1 : 2;
      if (idx !== stage) {
        stage = idx;
        onStage(idx as 0 | 1 | 2);
      }
      meter?.style.setProperty("--p", clamp(ctl.story / 3, 0, 1).toFixed(3));
      if (hero) ctl.heroVisible = hero.getBoundingClientRect().bottom > vh * 0.2;

      // statement: words go from dim to full between 82% and 42% of the screen
      if (statement) {
        const r = statement.getBoundingClientRect();
        const f = clamp((vh * 0.82 - r.top) / Math.max(1, r.height + vh * 0.4), 0, 1);
        statement.style.setProperty("--fill", f.toFixed(3));
      }

      // marquee speed and skew follow the scroll
      if (track) {
        const sv = clamp(ctl.velocity, -40, 40);
        if (Math.abs(sv) > 0.5) mqDir = sv > 0 ? -1 : 1;
        mqX += mqDir * (60 + Math.abs(sv) * 16) * dt;
        const w = track.scrollWidth / 2;
        if (w > 0) {
          if (mqX <= -w) mqX += w;
          if (mqX > 0) mqX -= w;
        }
        mqSkew = lerp(mqSkew, clamp(-sv * 0.35, -10, 10), 0.1);
        track.style.transform = `translate3d(${mqX.toFixed(1)}px,0,0) skewX(${mqSkew.toFixed(2)}deg)`;
      }

      // stepped edges rise as each band arrives
      edges.forEach((svg, i) => {
        const r = svg.getBoundingClientRect();
        const endAt = i === 1 ? 0.55 : 0.35;
        const ep = clamp((vh - r.top) / (vh * (1 - endAt)), 0, 1);
        if (Math.abs(ep - edgeP[i]!) > 0.002) {
          edgeP[i] = ep;
          drawEdge(svg, ep);
        }
      });

      // ghost numerals drift slower than the page
      for (const g of ghosts) {
        const parent = g.parentElement;
        if (!parent) continue;
        const r = parent.getBoundingClientRect();
        const gp = clamp((vh - r.top) / (vh + r.height), 0, 1);
        const sp = Number(g.dataset.parallax ?? 0.35);
        g.style.transform = `translate3d(0, ${lerp(60 * sp, -60 * sp, gp).toFixed(1)}%, 0)`;
      }

      // phones: open the veil over the gaps between text, so the city shows through
      if (veil.current) updateVeil(veil.current);

      // magnetic buttons and the reticle
      magnets.forEach((m, i) => {
        const s = mag[i]!;
        s.x = lerp(s.x, s.tx, 1 - Math.pow(0.002, dt));
        s.y = lerp(s.y, s.ty, 1 - Math.pow(0.002, dt));
        if (Math.abs(s.x) > 0.05 || Math.abs(s.y) > 0.05 || s.tx || s.ty) m.style.transform = `translate3d(${s.x.toFixed(2)}px, ${s.y.toFixed(2)}px, 0)`;
        else m.style.transform = "";
      });
      if (cursor && fine) {
        cx = lerp(cx, tcx, 1 - Math.pow(0.0005, dt));
        cy = lerp(cy, tcy, 1 - Math.pow(0.0005, dt));
        cursor.style.transform = `translate3d(${cx.toFixed(1)}px, ${cy.toFixed(1)}px, 0)`;
      }
    };

    let lastMask = "";
    const updateVeil = (v: HTMLDivElement) => {
      const holes: [number, number][] = [];
      if (window.innerWidth >= PHONE) {
        ctl.holes = holes;
        if (lastMask) {
          v.style.maskImage = v.style.webkitMaskImage = "";
          lastMask = "";
        }
        return;
      }
      const H = window.innerHeight;
      const rects: { top: number; bottom: number }[] = [];
      if (mapWindow) rects.push(mapWindow.getBoundingClientRect());
      const steps = [...el.querySelectorAll(".lp-step")];
      for (let i = 0; i < steps.length - 1; i++) {
        const a = steps[i]!.getBoundingClientRect();
        const b = steps[i + 1]!.getBoundingClientRect();
        rects.push({ top: a.bottom + 12, bottom: b.top - 12 });
      }
      const band = q(".lp-live-band");
      if (live && band) rects.push({ top: live.getBoundingClientRect().top + 40, bottom: band.getBoundingClientRect().top + 20 });
      const stops: string[] = [];
      for (const r of rects) {
        if (r.bottom < 0 || r.top > H || r.bottom - r.top < 60) continue;
        holes.push([r.top, r.bottom]);
        const a = Math.max(-40, r.top);
        const b = Math.min(H + 40, r.bottom);
        stops.push(`#000 ${(a - 30).toFixed(0)}px`, `rgba(0,0,0,.18) ${(a + 30).toFixed(0)}px`, `rgba(0,0,0,.18) ${(b - 30).toFixed(0)}px`, `#000 ${(b + 30).toFixed(0)}px`);
      }
      ctl.holes = holes;
      const m = stops.length ? `linear-gradient(to bottom, ${stops.join(", ")})` : "";
      if (m !== lastMask) {
        v.style.maskImage = v.style.webkitMaskImage = m;
        lastMask = m;
      }
    };

    const onPointer = (e: PointerEvent) => {
      ctl.pointer = [(e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1];
      tcx = e.clientX;
      tcy = e.clientY;
      if (cursor && fine) {
        const hot = (e.target as Element | null)?.closest?.("a, button");
        cursor.classList.toggle("is-hot", Boolean(hot));
      }
    };
    window.addEventListener("pointermove", onPointer, { passive: true });

    const magnetOff: (() => void)[] = [];
    if (fine) {
      document.documentElement.classList.add("lp-has-cursor");
      magnets.forEach((m, i) => {
        const move = (e: PointerEvent) => {
          const r = m.getBoundingClientRect();
          const s = mag[i]!;
          s.tx = (e.clientX - (r.left + r.width / 2 - s.x)) * 0.3;
          s.ty = (e.clientY - (r.top + r.height / 2 - s.y)) * 0.3;
        };
        const leave = () => {
          mag[i]!.tx = 0;
          mag[i]!.ty = 0;
        };
        m.addEventListener("pointermove", move);
        m.addEventListener("pointerleave", leave);
        magnetOff.push(() => {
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
      document.documentElement.classList.remove("lp-has-cursor");
      ctl.marks = null;
    };
    // Built once per mount; the page's structure does not change while it is open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
