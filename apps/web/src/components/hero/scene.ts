/** Shared layout and colours for the hero scene, so the 3D version and the static drawing match. No three.js here. */
export type Stage = 0 | 1 | 2;

export const COLORS = {
  // From tokens.css
  saffron: "#e07b12",
  saffronSoft: "#fde7c8",
  saffronDeep: "#92400e",
  green: "#2f6b3a",
  cream: "#fff9f0",
  ink: "#2b2118",
  // Scene-only shades of the same palette
  creamEdge: "#f3dcc0",
  road: "#c9b192",
  plate: "#fbeedb",
  water: "#9cc7d8",
  grass: "#e3f0e1",
  leaf: "#3f7f45",
  leafLight: "#5f9a52",
  trunk: "#8a5a32",
  white: "#fffdf8",
  glass: "#bfd6e6",
  box: "#f29a2e",
  glow: "#ffb24d",
  sky: "#fff6e8",
  ground: "#f2d2a8",
} as const;

export type TreeSpot = { at: readonly [number, number]; s: number; round?: boolean };

/** Positions are [x, z] on the plate (radius 2.7); the plate's top is at y = SCENE.top. */
export const SCENE = {
  radius: 2.7,
  top: 0.15,
  restaurant: [-1.6, -0.75] as const,
  shelter: [1.62, -0.7] as const,
  trees: [
    { at: [-0.35, -1.55] as const, s: 1.1 },
    { at: [0.3, -1.85] as const, s: 0.85, round: true },
    { at: [-2.15, 0.55] as const, s: 0.9, round: true },
    { at: [1.05, 1.3] as const, s: 1 },
    { at: [1.55, 1.0] as const, s: 0.75, round: true },
    { at: [-0.85, 1.75] as const, s: 0.8 },
    { at: [2.25, 0.2] as const, s: 0.8 },
  ] as readonly TreeSpot[],
  bushes: [
    [-0.55, 0.3],
    [-0.4, 0.42],
    [-1.85, 1.25],
    [1.9, 0.95],
    [-1.2, -1.45],
  ] as readonly (readonly [number, number])[],
  pond: { at: [0.35, 1.85] as const, r: 0.38 },
} as const;

/** The road, from the restaurant's door to the shelter's door. */
export const ROAD_POINTS: readonly (readonly [number, number])[] = [
  [-1.4, -0.1],
  [-1.15, 0.85],
  [-0.25, 1.2],
  [0.35, 0.5],
  [0.95, 0.05],
  [1.42, -0.08],
];
