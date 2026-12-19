/**
 * The illustrative neighbourhood behind the home page: a seeded grid of blocks around a river, with the sample
 * pickups, shelters and street routes the 3D scene and the still drawing both use. Pure numbers, no three.js, so
 * the still drawing can use it without loading the 3D chunk. One world unit is 20 m.
 */

export type XZ = readonly [number, number];

export function rngFrom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

export const BLOCK = 10;
export const HALF = 75;
const NB = 15;
const RADIUS = 73;
export const UNIT_KM = 0.02;
export const RIVER_HW = 5;
export const BUCKETS = [1.4, 2.3, 3.3, 4.6, 6.2, 8.4, 11.5] as const;
export const YOU: XZ = [5, -15];
export const PARK = { x0: 25, z0: -55, size: 20 } as const;

export const riverZ = (x: number) => 24 + 8 * Math.sin(x * 0.04 + 0.5);
const snapStreet = (v: number) => Math.round((v + HALF) / BLOCK) * BLOCK - HALF;

export interface Building {
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  /** Index into BUCKETS. */
  b: number;
  used: boolean;
}

const rng = rngFrom(20261219);
const parkBlocks = new Set(["10,2", "11,2", "10,3", "11,3"]);

function makeBuildings(): Building[] {
  const out: Building[] = [];
  for (let i = 0; i < NB; i++) {
    for (let j = 0; j < NB; j++) {
      const cx = -HALF + BLOCK / 2 + i * BLOCK;
      const cz = -HALF + BLOCK / 2 + j * BLOCK;
      const edge = RADIUS + Math.sin(i * 1.7 + j * 0.9) * 5;
      if (Math.hypot(cx, cz) > edge) continue;
      if (parkBlocks.has(`${i},${j}`)) continue;
      const r = rng();
      let lots: [number, number, number, number][];
      if (r < 0.16) lots = [[0, 0, 6.4, 6.4]];
      else if (r < 0.42) lots = [[-1.65, 0, 3.1, 6.4], [1.65, 0, 3.1, 6.4]];
      else if (r < 0.66) lots = [[0, -1.65, 6.4, 3.1], [0, 1.65, 6.4, 3.1]];
      else if (r < 0.88) lots = [[-1.65, -1.65, 3.1, 3.1], [1.65, -1.65, 3.1, 3.1], [-1.65, 1.65, 3.1, 3.1], [1.65, 1.65, 3.1, 3.1]];
      else lots = [[-1.65, 0, 3.1, 6.4], [1.65, -1.65, 3.1, 3.1], [1.65, 1.65, 3.1, 3.1]];
      for (const [ox, oz, w, d] of lots) {
        if (lots.length > 2 && rng() < 0.1) continue;
        const x = cx + ox;
        const z = cz + oz;
        const fw = w - 0.55 - rng() * 0.5;
        const fd = d - 0.55 - rng() * 0.5;
        if (Math.abs(z - riverZ(x)) < RIVER_HW + fd / 2 + 1.2) continue;
        const dist = Math.hypot(x + 8, z + 34);
        let h = 1.3 + 9.5 * Math.exp(-(dist * dist) / (2 * 30 * 30)) * (0.45 + rng()) + rng() * 2.2;
        if (fw * fd > 30) h *= 0.55;
        let b = 0;
        let best = 1e9;
        BUCKETS.forEach((bh, k) => {
          const e = Math.abs(bh - h);
          if (e < best) {
            best = e;
            b = k;
          }
        });
        out.push({ x, z, w: fw, d: fd, h: BUCKETS[b]!, b, used: false });
      }
    }
  }
  return out;
}

export const buildings = makeBuildings();

function takeBuilding(x: number, z: number, minH = 0): Building {
  let best: Building | null = null;
  let bd = 1e9;
  for (const b of buildings) {
    if (b.used || b.h < minH) continue;
    const d = Math.hypot(b.x - x, b.z - z);
    if (d < bd) {
      bd = d;
      best = b;
    }
  }
  if (!best) throw new Error("city: no building left");
  best.used = true;
  return best;
}

const LISTING_SPOTS: XZ[] = [[15, -9], [-8, -31], [18, -40], [-14, -50]];
export const listingB = LISTING_SPOTS.map(([x, z]) => takeBuilding(x, z, 1.5));
export const storyB = takeBuilding(27, -21, 2);
export const SHELTER_SPOTS: XZ[] = [[50, 4], [-48, -2], [-12, 50], [46, 48], [-33, -60], [-30, -16]];
export const shelterB = SHELTER_SPOTS.map(([x, z]) => takeBuilding(x, z, 1.5));
export const ambientB: Building[] = [];
for (let k = 0; k < 16; k++) {
  const a = rng() * Math.PI * 2;
  const rr = 14 + rng() * 52;
  ambientB.push(takeBuilding(Math.cos(a) * rr, Math.sin(a) * rr, 1.5));
}
/** Per ambient donation: its cycle length and phase, seeded like the rest of the city. */
export const ambientTiming = ambientB.map(() => ({ period: 11 + rng() * 7, offset: rng() * 20 }));

// ---------------------------------------------------------------- street routes
interface StreetPoint {
  p: [number, number];
  horiz: boolean;
}
type Place = { x: number; z: number; isYou?: boolean };

function entryOf(b: Place): StreetPoint {
  const cx = Math.floor((b.x + HALF) / BLOCK) * BLOCK - HALF + BLOCK / 2;
  const cz = Math.floor((b.z + HALF) / BLOCK) * BLOCK - HALF + BLOCK / 2;
  const opts = [
    { d: Math.abs(b.z - (cz - 5)), p: [b.x, cz - 5] as [number, number], horiz: true },
    { d: Math.abs(b.z - (cz + 5)), p: [b.x, cz + 5] as [number, number], horiz: true },
    { d: Math.abs(b.x - (cx - 5)), p: [cx - 5, b.z] as [number, number], horiz: false },
    { d: Math.abs(b.x - (cx + 5)), p: [cx + 5, b.z] as [number, number], horiz: false },
  ].filter((o) => !(o.horiz && Math.abs(o.p[1] - riverZ(o.p[0])) < RIVER_HW + 1));
  opts.sort((a, c) => a.d - c.d);
  return opts[0]!;
}

function streetPath(a: StreetPoint, b: StreetPoint): [number, number][] {
  const pts: [number, number][] = [a.p];
  if (a.horiz && !b.horiz) pts.push([b.p[0], a.p[1]]);
  else if (!a.horiz && b.horiz) pts.push([a.p[0], b.p[1]]);
  else if (a.horiz && b.horiz) {
    const xv = snapStreet((a.p[0] + b.p[0]) / 2);
    pts.push([xv, a.p[1]], [xv, b.p[1]]);
  } else {
    const zv = snapStreet((a.p[1] + b.p[1]) / 2);
    pts.push([a.p[0], zv], [b.p[0], zv]);
  }
  pts.push(b.p);
  return pts;
}

/** Building to building (or "you") along the street grid, as [x, z] corners. */
function routeBetween(from: Place, to: Place): XZ[] {
  const pts: [number, number][] = [[from.x, from.z]];
  const b = entryOf(to);
  // "You" stand on an intersection: take the leg that reaches the target's street directly.
  const a: StreetPoint = from.isYou ? { p: [from.x, from.z], horiz: !b.horiz } : entryOf(from);
  for (const p of streetPath(a, b)) pts.push(p);
  pts.push([to.x, to.z]);
  return pts.filter((p, i) => i === 0 || Math.hypot(p[0] - pts[i - 1]![0], p[1] - pts[i - 1]![1]) > 0.01);
}

export function pathLength(pts: readonly XZ[]): number {
  let total = 0;
  for (let i = 1; i < pts.length; i++) total += Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]);
  return total;
}

const you: Place = { isYou: true, x: YOU[0], z: YOU[1] };
export const listingRoutes = listingB.map((b) => routeBetween(you, b));
export const storyRoute1 = routeBetween(you, storyB);
export const storyRoute2 = routeBetween(storyB, shelterB[0]!);
const toKm = (units: number) => Math.max(0.1, Math.round(units * UNIT_KM * 10) / 10);
/** Street distance from "you" to each sample pickup, in km. */
export const listingKm = listingRoutes.map((r) => toKm(pathLength(r)));
export const storyKm = toKm(pathLength(storyRoute1));
