/** What the home page tells the live neighbourhood every frame. The page writes it; the 3D scene only reads it. */
export type CityTheme = "light" | "dark";

/** Document scroll positions (px) where the camera changes pose; `how` is the pinned story's range. */
export interface CityMarks {
  why0: number;
  why1: number;
  why2: number;
  how: [number, number];
  live0: number;
  live1: number;
  trust0: number;
  trust1: number;
  ngo0: number;
  ngo1: number;
  end: number;
}

export interface CityControl {
  scrollY: number;
  /** Scroll speed in px per frame, signed. */
  velocity: number;
  marks: CityMarks | null;
  /** The followed donation: 0 posted, 1 claimed, 2 picked up, 3 delivered (fractions in between). */
  story: number;
  /** Index of the sample listing lit on the map, or -1. */
  hover: number;
  heroVisible: boolean;
  /** Pointer position, -1 to 1 on both axes. */
  pointer: [number, number];
  phone: boolean;
  reduced: boolean;
  /** Phones: vertical bands (viewport px) where the map shows between blocks of text. */
  holes: [number, number][];
  /** Frames left to draw when nothing animates (reduced motion). */
  dirty: number;
}

export function createControl(): CityControl {
  const w = typeof window === "undefined" ? 1024 : window.innerWidth;
  return {
    scrollY: 0,
    velocity: 0,
    marks: null,
    story: 0,
    hover: -1,
    heroVisible: true,
    pointer: [0, 0],
    phone: w < 760,
    reduced: false,
    holes: [],
    dirty: 3,
  };
}

/** Maps the pinned section's scroll progress (0 to 1) onto the story, with pauses on each stage. */
export function storyFromProgress(p: number): number {
  const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
  if (p < 0.08) return 0;
  if (p < 0.3) return lerp(0, 1, (p - 0.08) / 0.22);
  if (p < 0.38) return 1;
  if (p < 0.58) return lerp(1, 2, (p - 0.38) / 0.2);
  if (p < 0.64) return 2;
  if (p < 0.88) return lerp(2, 3, (p - 0.64) / 0.24);
  return 3;
}
