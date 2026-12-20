import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import {
  ambientB,
  ambientTiming,
  BLOCK,
  BUCKETS,
  buildings,
  HALF,
  listingB,
  listingRoutes,
  PARK,
  rngFrom,
  RIVER_HW,
  riverZ,
  SHELTER_SPOTS,
  shelterB,
  storyB,
  storyRoute1,
  storyRoute2,
  YOU,
  type Building,
  type XZ,
} from "./cityData";
import type { CityControl, CityTheme } from "./control";

/*
 * The live neighbourhood: a procedural city drawn with three.js only (no models, photos or textures are fetched).
 * Saffron pins are food waiting for pickup, green routes and arcs are volunteers on the way, blue pins are shelters.
 * The camera follows the page: each section has a pose, and the frame loop eases the rig toward the pose for the
 * current scroll position. Lazy-loaded: none of this is in the first bundle.
 */

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

// ---------------------------------------------------------------- palettes
interface Palette {
  leaf: THREE.Color;
  saffron: THREE.Color;
  steel: THREE.Color;
  building: number;
  bridge: number;
  tree: number;
  bank: number;
  water: number;
  fog: number;
  /** Linear colours for the ground shader. */
  ground: { base: THREE.Vector3; street: THREE.Vector3; curb: THREE.Vector3; dash: THREE.Vector3; park: THREE.Vector3; out: THREE.Vector3 };
  dust: THREE.Vector3;
  haze: THREE.Vector3;
  day: number;
  exposure: number;
  key: number;
  rim: number;
  hemi: number;
  env: number;
}
const v3 = (r: number, g: number, b: number) => new THREE.Vector3(r, g, b);
const PALETTES: Record<CityTheme, Palette> = {
  dark: {
    leaf: new THREE.Color("#7CD992"),
    saffron: new THREE.Color("#F2A24B"),
    steel: new THREE.Color("#7FA7D9"),
    building: 0x2b342f,
    bridge: 0x1b221e,
    tree: 0x1d2b22,
    bank: 0x2a332e,
    water: 0x0b1412,
    fog: 0x0f1311,
    ground: {
      base: v3(0.0085, 0.0118, 0.0102),
      street: v3(0.0062, 0.0082, 0.0072),
      curb: v3(0.0028, 0.0036, 0.0032),
      dash: v3(0.02, 0.026, 0.023),
      park: v3(0.01, 0.019, 0.013),
      out: v3(0.0058, 0.0074, 0.0066),
    },
    dust: v3(0.78, 0.86, 0.8),
    haze: v3(0.75, 0.84, 0.78),
    day: 0,
    exposure: 1.05,
    key: 1.55,
    rim: 1.05,
    hemi: 0.35,
    env: 0.42,
  },
  light: {
    leaf: new THREE.Color("#1F8A46"),
    saffron: new THREE.Color("#D2730F"),
    steel: new THREE.Color("#2F68B0"),
    building: 0xb3ada1,
    bridge: 0x9c968a,
    tree: 0x6f9472,
    bank: 0x9b958a,
    water: 0x93a7a6,
    fog: 0xf1efe9,
    ground: {
      base: v3(0.3, 0.29, 0.265),
      street: v3(0.215, 0.21, 0.195),
      curb: v3(0.05, 0.05, 0.045),
      dash: v3(0.09, 0.09, 0.08),
      park: v3(0.2, 0.27, 0.19),
      out: v3(0.4, 0.39, 0.36),
    },
    dust: v3(0.2, 0.24, 0.22),
    haze: v3(1, 1, 1),
    day: 1,
    exposure: 0.82,
    key: 2.3,
    rim: 0.45,
    hemi: 0.75,
    env: 0.45,
  },
};

// ---------------------------------------------------------------- camera poses
interface Pose {
  tx: number;
  ty: number;
  tz: number;
  dist: number;
  az: number;
  el: number;
  fov: number;
  shx: number;
  shy: number;
  waste: number;
  win: number;
  radar: number;
  ambient: number;
  shelter: number;
  storyVis: number;
  fogNear: number;
  fogFar: number;
  listing: number;
}
const P = (o: Partial<Pose>): Pose => ({
  tx: 0,
  ty: 0,
  tz: 0,
  dist: 150,
  az: 0,
  el: 0.8,
  fov: 36,
  shx: 0,
  shy: 0,
  waste: 0,
  win: 1,
  radar: 0.5,
  ambient: 1,
  shelter: 0,
  storyVis: 0,
  fogNear: 120,
  fogFar: 330,
  listing: 1,
  ...o,
});
const POSE_KEYS = Object.keys(P({})) as (keyof Pose)[];
function mixPose(a: Pose, b: Pose, e: number, out: Pose = P({})): Pose {
  for (const k of POSE_KEYS) out[k] = lerp(a[k], b[k], e);
  return out;
}
type PoseName = "intro" | "hero" | "hero2" | "why" | "s0" | "s05" | "s1" | "s2" | "s3" | "live" | "trust" | "ngo" | "foot";

function poseSet(phone: boolean): Record<PoseName, Pose> {
  const SD = storyB;
  const SH = shelterB[0]!;
  const m1 = { x: (YOU[0] + SD.x) / 2, z: (YOU[1] + SD.z) / 2 };
  const m2 = { x: (SD.x + SH.x) / 2, z: (SD.z + SH.z) / 2 };
  const ngoSpot = SHELTER_SPOTS[1]!;
  if (!phone)
    return {
      intro: P({ tx: 0, tz: 0, dist: 380, az: -0.9, el: 1.38, fogNear: 260, fogFar: 700, radar: 0 }),
      hero: P({ tx: 0, tz: -28, dist: 140, az: 0.2, el: 0.8, shx: 0.035, shy: -0.03, radar: 1 }),
      hero2: P({ tx: 0, tz: -24, dist: 160, az: 0.1, el: 0.88, shx: 0.1, radar: 0.8 }),
      why: P({ tx: 0, tz: 4, dist: 232, az: -0.12, el: 1.12, shx: 0.21, waste: 1, win: 0.65, fogNear: 200, fogFar: 520, ambient: 0.35, listing: 0.2, radar: 0 }),
      s0: P({ tx: SD.x, tz: SD.z, ty: 2, dist: 96, az: 0.25, el: 0.98, shx: 0.2, shy: 0.02, storyVis: 1, listing: 0.25, radar: 0, ambient: 0.4 }),
      s05: P({ tx: SD.x, tz: SD.z, ty: 4, dist: 44, az: 0.62, el: 0.5, shx: 0.2, fov: 40, storyVis: 1, listing: 0.2, radar: 0, ambient: 0.3, fogNear: 60, fogFar: 260 }),
      s1: P({ tx: m1.x, tz: m1.z, ty: 1, dist: 66, az: 0.3, el: 0.72, shx: 0.2, storyVis: 1, listing: 0.2, radar: 0, ambient: 0.3 }),
      s2: P({ tx: SD.x + 3, tz: SD.z + 6, ty: 1, dist: 66, az: 0.1, el: 0.7, shx: 0.2, storyVis: 1, listing: 0.2, radar: 0, ambient: 0.3 }),
      s3: P({ tx: m2.x, tz: m2.z, ty: 2, dist: 92, az: -0.12, el: 0.86, shx: 0.2, storyVis: 1, shelter: 0.6, listing: 0.2, radar: 0, ambient: 0.4 }),
      live: P({ tx: 0, tz: 6, dist: 250, az: 0.3, el: 0.92, shx: 0, shy: -0.2, ambient: 1.7, storyVis: 0, fogNear: 200, fogFar: 560, radar: 0 }),
      trust: P({ tx: -18, ty: 4, tz: -26, dist: 74, az: 1.15, el: 0.3, shx: 0.24, win: 1.6, ambient: 0.8, fogNear: 40, fogFar: 230, radar: 0 }),
      ngo: P({ tx: ngoSpot[0], tz: ngoSpot[1], ty: 2, dist: 96, az: 0.95, el: 0.62, shx: 0.22, shelter: 1, ambient: 0.9, listing: 0.3, radar: 0 }),
      foot: P({ tx: 0, tz: 0, dist: 330, az: 0.5, el: 1.22, shy: 0.3, ambient: 1.2, fogNear: 260, fogFar: 680, radar: 0 }),
    };
  return {
    intro: P({ tx: 0, tz: 0, dist: 460, az: -0.9, el: 1.38, fogNear: 300, fogFar: 800, radar: 0 }),
    hero: P({ tx: 2, tz: -28, dist: 150, az: 0.2, el: 0.86, fov: 42, radar: 1 }),
    hero2: P({ tx: 2, tz: -26, dist: 160, az: 0.1, el: 0.9, fov: 42, radar: 1 }),
    why: P({ tx: 0, tz: 4, dist: 330, az: -0.12, el: 1.16, fov: 42, waste: 1, win: 0.65, fogNear: 260, fogFar: 640, ambient: 0.35, listing: 0.2, radar: 0 }),
    s0: P({ tx: SD.x, tz: SD.z, dist: 140, az: 0.3, el: 0.95, fov: 42, shy: -0.12, storyVis: 1, listing: 0.25, radar: 0, ambient: 0.4 }),
    s05: P({ tx: SD.x, tz: SD.z, ty: 3, dist: 80, az: 0.6, el: 0.62, fov: 44, shy: -0.12, storyVis: 1, listing: 0.2, radar: 0, ambient: 0.3 }),
    s1: P({ tx: m1.x, tz: m1.z, dist: 105, az: 0.4, el: 0.78, fov: 44, shy: -0.12, storyVis: 1, listing: 0.2, radar: 0, ambient: 0.3 }),
    s2: P({ tx: SD.x - 4, tz: SD.z + 4, dist: 100, az: 0.15, el: 0.78, fov: 44, shy: -0.12, storyVis: 1, listing: 0.2, radar: 0, ambient: 0.3 }),
    s3: P({ tx: m2.x, tz: m2.z, dist: 125, az: -0.2, el: 0.9, fov: 44, shy: -0.12, storyVis: 1, shelter: 0.6, listing: 0.2, radar: 0, ambient: 0.4 }),
    live: P({ tx: 0, tz: 6, dist: 330, az: 0.3, el: 1.0, fov: 44, shy: -0.24, ambient: 1.7, fogNear: 260, fogFar: 700, radar: 0 }),
    trust: P({ tx: -18, ty: 4, tz: -26, dist: 120, az: 1.15, el: 0.4, fov: 44, win: 1.6, ambient: 0.8, fogNear: 60, fogFar: 300, radar: 0 }),
    ngo: P({ tx: ngoSpot[0], tz: ngoSpot[1], dist: 150, az: 0.95, el: 0.7, fov: 44, shy: -0.1, shelter: 1, ambient: 0.9, listing: 0.3, radar: 0 }),
    foot: P({ tx: 0, tz: 0, dist: 420, az: 0.5, el: 1.22, fov: 44, shy: 0.3, ambient: 1.2, fogNear: 300, fogFar: 800, radar: 0 }),
  };
}

// ---------------------------------------------------------------- shared uniforms and shaders
const U = {
  time: { value: 0 },
  win: { value: 1 },
  waste: { value: 0 },
  ring: { value: 0 },
  radar: { value: 1 },
  day: { value: 0 },
  you: { value: new THREE.Vector2(YOU[0], YOU[1]) },
  px: { value: 1 },
};

const BUILD_HEAD = `
varying vec3 vWP; varying vec3 vWN; varying float vSeed;
uniform float uWin; uniform float uWaste; uniform float uRing; uniform vec2 uYou; uniform float uRadar; uniform float uDay;
float h31(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }`;

function cityMaterial(hex: number) {
  const m = new THREE.MeshStandardMaterial({ color: hex, roughness: 0.86, metalness: 0.04, envMapIntensity: 0.42 });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uWin: U.win, uWaste: U.waste, uRing: U.ring, uYou: U.you, uRadar: U.radar, uDay: U.day });
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vWP; varying vec3 vWN; varying float vSeed;").replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
        mat4 imx = mat4(1.0);
        #ifdef USE_INSTANCING
          imx = instanceMatrix;
        #endif
        vWP = (modelMatrix * imx * vec4(transformed, 1.0)).xyz;
        vWN = normalize(mat3(modelMatrix * imx) * objectNormal);
        vec3 ipos = (modelMatrix * imx * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        vSeed = fract(sin(dot(ipos.xz, vec2(12.9898, 78.233))) * 43758.5453);`,
    );
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\n" + BUILD_HEAD).replace(
      "#include <emissivemap_fragment>",
      `#include <emissivemap_fragment>
      {
        vec3 n = normalize(vWN);
        float side = 1.0 - smoothstep(0.3, 0.6, abs(n.y));
        float roof = smoothstep(0.75, 0.97, n.y);
        float u = abs(n.x) > 0.5 ? vWP.z : vWP.x;
        vec2 cell = vec2(u * 0.82, vWP.y * 1.12);
        vec2 fc = fract(cell); vec2 id = floor(cell);
        vec2 fw = fwidth(cell) * 1.2;
        float win = smoothstep(0.26 - fw.x, 0.26 + fw.x, fc.x) * (1.0 - smoothstep(0.72 - fw.x, 0.72 + fw.x, fc.x))
                  * smoothstep(0.3 - fw.y, 0.3 + fw.y, fc.y) * (1.0 - smoothstep(0.72 - fw.y, 0.72 + fw.y, fc.y));
        win *= 1.0 - smoothstep(0.25, 0.6, max(fw.x, fw.y));
        float r = h31(vec3(id, vSeed * 97.0));
        float floorLit = step(0.9, h31(vec3(id.y, vSeed * 7.0, 3.0)));
        float lit = max(step(0.86, r), floorLit * step(0.35, r));
        vec3 wc = mix(vec3(1.0, 0.84, 0.6), vec3(0.82, 0.92, 1.0), step(0.72, h31(vec3(id.yx, vSeed * 13.0))));
        float above = step(0.85, vWP.y);
        float night = 1.0 - uDay;
        totalEmissiveRadiance += side * win * above * (lit * wc * (0.3 + 0.7 * r) * 0.75 + vec3(0.018, 0.024, 0.021)) * uWin * night;
        diffuseColor.rgb *= 1.0 - side * win * above * 0.42 * uDay;
        float third = step(vSeed, 0.3333);
        totalEmissiveRadiance += roof * third * vec3(0.62, 0.68, 0.64) * 0.24 * uWaste * night;
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.62, 0.86, 0.68), roof * third * uWaste * uDay);
        float dd = length(vWP.xz - uYou);
        float ring = exp(-pow((dd - uRing) * 0.42, 2.0)) * (1.0 - smoothstep(30.0, 80.0, uRing));
        totalEmissiveRadiance += roof * ring * vec3(0.486, 0.851, 0.573) * 0.42 * uRadar * night;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.12, 0.45, 0.22), roof * ring * 0.55 * uRadar * uDay);
      }`,
    );
  };
  return m;
}

function groundMaterial(pal: Palette) {
  const g = pal.ground;
  const uniforms = {
    uBase: { value: g.base.clone() },
    uStreet: { value: g.street.clone() },
    uCurb: { value: g.curb.clone() },
    uDash: { value: g.dash.clone() },
    uPark: { value: g.park.clone() },
    uOut: { value: g.out.clone() },
  };
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0, envMapIntensity: 0.25 });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uRing: U.ring, uYou: U.you, uRadar: U.radar, uDay: U.day }, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vWP;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    sh.fragmentShader = sh.fragmentShader
      .replace(
        "#include <common>",
        `#include <common>
        varying vec3 vWP; uniform float uRing; uniform vec2 uYou; uniform float uRadar; uniform float uDay;
        uniform vec3 uBase; uniform vec3 uStreet; uniform vec3 uCurb; uniform vec3 uDash; uniform vec3 uPark; uniform vec3 uOut;`,
      )
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
      {
        vec2 q = mod(vWP.xz + ${HALF.toFixed(1)}, ${BLOCK.toFixed(1)});
        vec2 dl = min(q, ${BLOCK.toFixed(1)} - q);
        float dS = min(dl.x, dl.y);
        float street = 1.0 - smoothstep(1.45, 1.6, dS);
        float curb = smoothstep(1.45, 1.6, dS) * (1.0 - smoothstep(2.1, 2.25, dS));
        vec3 c = mix(uBase, uStreet, street);
        c += curb * uCurb;
        float along = dl.x < dl.y ? vWP.z : vWP.x;
        float dash = (1.0 - smoothstep(0.05, 0.1, dS)) * step(0.5, fract(along * 0.22)) * street;
        c += dash * uDash;
        vec2 bi = floor((vWP.xz + ${HALF.toFixed(1)}) / ${BLOCK.toFixed(1)});
        float park = (step(10.0, bi.x) * step(bi.x, 11.0) * step(2.0, bi.y) * step(bi.y, 3.0)) * (1.0 - street);
        c = mix(c, uPark, park);
        float dd = length(vWP.xz - uYou);
        float ring = exp(-pow((dd - uRing) * 0.5, 2.0)) * (1.0 - smoothstep(30.0, 80.0, uRing));
        c += ring * vec3(0.486, 0.851, 0.573) * 0.05 * uRadar * (1.0 - uDay);
        c = mix(c, c * vec3(0.7, 0.95, 0.78), ring * 0.5 * uRadar * uDay);
        float city = 1.0 - smoothstep(74.0, 96.0, length(vWP.xz));
        c = mix(uOut, c, city);
        diffuseColor.rgb = c * 1.35;
      }`,
      );
  };
  return { material: m, uniforms };
}

function waterMaterial(hex: number, out: THREE.Vector3) {
  const uOut = { value: out.clone() };
  const m = new THREE.MeshStandardMaterial({ color: hex, roughness: 0.82, metalness: 0.0, envMapIntensity: 0.5 });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uTime: U.time, uOut, uDay: U.day });
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vWP;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vWP; uniform float uTime; uniform vec3 uOut; uniform float uDay;")
      .replace(
        "#include <roughnessmap_fragment>",
        "#include <roughnessmap_fragment>\nroughnessFactor = mix(1.0, roughnessFactor, 1.0 - smoothstep(70.0, 92.0, length(vWP.xz)));",
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        float city = 1.0 - smoothstep(70.0, 92.0, length(vWP.xz));
        float across = vWP.z - (24.0 + 8.0 * sin(vWP.x * 0.04 + 0.5));
        float rip = sin(across * 2.6 + sin(vWP.x * 0.12 - uTime * 0.5) * 1.1);
        float streak = smoothstep(0.9, 1.0, rip) * smoothstep(0.2, 1.0, sin(vWP.x * 0.09 - uTime * 0.35 + across * 0.3));
        totalEmissiveRadiance += streak * mix(vec3(0.03, 0.04, 0.036), vec3(0.12, 0.13, 0.13), uDay) * city;
        diffuseColor.rgb = mix(uOut * 1.35, diffuseColor.rgb, city);`,
      );
  };
  return { material: m, uOut };
}

const ARC_VS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const ARC_FS = `
  varying vec2 vUv; uniform float uHead; uniform float uTail; uniform float uTime; uniform float uAlpha; uniform vec3 uColor; uniform float uDash; uniform float uDay;
  void main(){
    float t = vUv.x;
    float body = (1.0 - smoothstep(uHead - 0.004, uHead, t)) * smoothstep(uTail, uTail + 0.1, t);
    float dash = mix(1.0, 0.35 + 0.65 * step(0.42, fract(t * uDash - uTime * 1.3)), 0.85);
    float head = exp(-abs(t - uHead) * 70.0) * step(t, uHead + 0.03) * step(0.001, uHead) * step(uHead, 0.999);
    float a = (body * dash * 0.8 + head * 1.8) * uAlpha;
    gl_FragColor = mix(vec4(uColor * a, a), vec4(uColor, clamp(a, 0.0, 1.0)), uDay);
  }`;

/** Glowing things add light at night, and are drawn as solid ink by day. */
function glowBlending(day: boolean) {
  return day ? THREE.NormalBlending : THREE.AdditiveBlending;
}

class Line {
  mesh: THREE.Mesh<THREE.TubeGeometry, THREE.ShaderMaterial>;
  constructor(curve: THREE.Curve<THREE.Vector3>, segments: number, radius: number, radial: number, color: THREE.Color, dash: number) {
    const mat = new THREE.ShaderMaterial({
      vertexShader: ARC_VS,
      fragmentShader: ARC_FS,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uHead: { value: 0 },
        uTail: { value: 0 },
        uTime: U.time,
        uDay: U.day,
        uAlpha: { value: 1 },
        uColor: { value: color.clone() },
        uDash: { value: dash },
      },
    });
    this.mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, segments, radius, radial, false), mat);
    this.mesh.frustumCulled = false;
  }
  set(head: number, tail: number, alpha: number) {
    const u = this.mesh.material.uniforms as Record<string, THREE.IUniform<number>>;
    u.uHead!.value = head;
    u.uTail!.value = tail;
    u.uAlpha!.value = alpha;
    this.mesh.visible = alpha > 0.002 && head > 0.001;
  }
  color(c: THREE.Color) {
    (this.mesh.material.uniforms.uColor!.value as THREE.Color).copy(c);
  }
}

class PolyCurve extends THREE.Curve<THREE.Vector3> {
  pts: THREE.Vector3[];
  cum: number[] = [0];
  total: number;
  constructor(pts: readonly XZ[], y = 0.32) {
    super();
    this.pts = pts.map(([x, z]) => new THREE.Vector3(x, y, z));
    for (let i = 1; i < this.pts.length; i++) this.cum.push(this.cum[i - 1]! + this.pts[i]!.distanceTo(this.pts[i - 1]!));
    this.total = this.cum[this.cum.length - 1]!;
  }
  getPoint(u: number, target = new THREE.Vector3()) {
    const d = clamp(u, 0, 1) * this.total;
    let i = 1;
    while (i < this.cum.length - 1 && this.cum[i]! < d) i++;
    const f = (d - this.cum[i - 1]!) / Math.max(1e-6, this.cum[i]! - this.cum[i - 1]!);
    return target.lerpVectors(this.pts[i - 1]!, this.pts[i]!, f);
  }
}

const topOf = (b: Building) => new THREE.Vector3(b.x, b.h, b.z);

// ---------------------------------------------------------------- the scene
export interface CityLabels {
  story: HTMLElement;
  hover: HTMLElement;
}

export class CityScene {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(36, 1, 1, 900);
  private pal: Palette;
  private poses: Record<PoseName, Pose>;
  private rig: Pose & { story: number };
  private target: Pose & { story: number };
  private introAt = -1;
  private lastT = -1;
  private px = 0;
  private py = 0;
  private smVel = 0;
  private hoverDraw: number[] = listingB.map(() => 0);
  private adaptN = 0;
  private adaptAcc = 0;
  private adaptChanges = 0;
  private phone: boolean;
  private disposed = false;
  // Viewport and label sizes, kept up to date by resize() and a ResizeObserver, so a frame never reads layout.
  private vw = window.innerWidth;
  private vh = window.innerHeight;
  private labelSize = new Map<HTMLElement, { w: number; h: number }>();
  private labelRO: ResizeObserver | null = null;

  private key!: THREE.DirectionalLight;
  private rimLight!: THREE.DirectionalLight;
  private hemi!: THREE.HemisphereLight;
  private cityMats: THREE.MeshStandardMaterial[] = [];
  private ground!: ReturnType<typeof groundMaterial>;
  private water!: ReturnType<typeof waterMaterial>;
  private bankMat!: THREE.MeshBasicMaterial;
  private treeMat!: THREE.MeshStandardMaterial;
  private halo!: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private haloN = 0;
  private pins: Pin[] = [];
  private listingPins: Pin[] = [];
  private shelterPins: Pin[] = [];
  private storyPin!: Pin;
  private listingLines: Line[] = [];
  private storyLineA!: Line;
  private storyLineB!: Line;
  private storyArc!: Line;
  private lines: Line[] = [];
  private ambient: { pin: Pin; arc: Line; shelter: Pin; period: number; offset: number }[] = [];
  private volunteer!: THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial>;
  private youGroup!: THREE.Group;
  private youMats: THREE.MeshBasicMaterial[] = [];
  private youPulse!: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  private dust!: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private fogPlanes: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>[] = [];
  private storyCurve1 = new PolyCurve(storyRoute1);
  private storyCurve2 = new PolyCurve(storyRoute2);
  private tmp = new THREE.Vector3();
  private camTarget = new THREE.Vector3();

  constructor(
    canvas: HTMLCanvasElement,
    private ctl: CityControl,
    private labels: CityLabels,
    theme: CityTheme,
  ) {
    this.phone = ctl.phone;
    this.pal = PALETTES[theme];
    this.renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: !this.phone, powerPreference: this.phone ? "default" : "high-performance" });
    if (!this.renderer.getContext()) throw new Error("no WebGL context");
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.phone ? 1.25 : 1.5));
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = !this.phone;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    U.px.value = this.renderer.getPixelRatio();
    this.poses = poseSet(this.phone);
    this.rig = { ...(ctl.reduced ? this.poses.hero : this.poses.intro), story: 0 };
    this.target = { ...this.poses.hero, story: 0 };
    this.build();
    this.applyTheme(theme);
    this.resize();
    this.watchLabels([labels.story, labels.hover]);
    this.renderer.compile(this.scene, this.camera);
  }

  private watchLabels(els: HTMLElement[]) {
    const read = (el: HTMLElement) => this.labelSize.set(el, { w: el.offsetWidth, h: el.offsetHeight });
    els.forEach(read);
    if (typeof ResizeObserver !== "function") return;
    this.labelRO = new ResizeObserver((entries) => entries.forEach((e) => read(e.target as HTMLElement)));
    els.forEach((el) => this.labelRO!.observe(el));
  }

  private build() {
    const { scene, renderer, pal } = this;
    scene.fog = new THREE.Fog(pal.fog, 120, 330);
    const pmrem = new THREE.PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    scene.environment = pmrem.fromScene(room, 0.04).texture;
    room.dispose();
    pmrem.dispose();

    this.key = new THREE.DirectionalLight(0xffd6a6, 1.55);
    this.key.position.set(-70, 95, -30);
    this.key.castShadow = renderer.shadowMap.enabled;
    if (this.key.castShadow) {
      this.key.shadow.mapSize.set(2048, 2048);
      Object.assign(this.key.shadow.camera, { left: -95, right: 95, top: 95, bottom: -95, near: 10, far: 260 });
      this.key.shadow.bias = -0.0006;
      this.key.shadow.normalBias = 0.04;
      this.key.shadow.radius = 3;
    }
    this.rimLight = new THREE.DirectionalLight(0x7fa7d9, 1.05);
    this.rimLight.position.set(80, 45, 90);
    this.hemi = new THREE.HemisphereLight(0x9fb8ac, 0x0b0f0d, 0.35);
    scene.add(this.key, this.rimLight, this.hemi);

    // ground and river
    this.ground = groundMaterial(pal);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(420, 420), this.ground.material);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);
    const segs = 120;
    const rw: number[] = [];
    const ri: number[] = [];
    for (let s = 0; s <= segs; s++) {
      const x = -130 + (260 * s) / segs;
      const z = riverZ(x);
      rw.push(x, 0.06, z - RIVER_HW, x, 0.06, z + RIVER_HW);
      if (s < segs) {
        const k = s * 2;
        ri.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
      }
    }
    const wg = new THREE.BufferGeometry();
    wg.setAttribute("position", new THREE.Float32BufferAttribute(rw, 3));
    wg.setIndex(ri);
    wg.computeVertexNormals();
    this.water = waterMaterial(pal.water, pal.ground.out);
    const water = new THREE.Mesh(wg, this.water.material);
    water.receiveShadow = true;
    scene.add(water);
    this.bankMat = new THREE.MeshBasicMaterial({ color: pal.bank, toneMapped: false, transparent: true, opacity: 0.7 });
    for (const side of [-1, 1]) {
      const pts: THREE.Vector3[] = [];
      for (let s = 0; s <= segs; s++) {
        const x = -130 + (260 * s) / segs;
        pts.push(new THREE.Vector3(x, 0.09, riverZ(x) + side * RIVER_HW));
      }
      scene.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 200, 0.08, 3, false), this.bankMat));
    }

    // buildings: one instanced mesh per height bucket
    const mat = cityMaterial(pal.building);
    this.cityMats.push(mat);
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    BUCKETS.forEach((H, k) => {
      const list = buildings.filter((b) => b.b === k);
      if (!list.length) return;
      const im = new THREE.InstancedMesh(new RoundedBoxGeometry(4, H, 4, 3, 0.34), mat, list.length);
      list.forEach((b, i) => {
        m4.compose(new THREE.Vector3(b.x, H / 2, b.z), q, new THREE.Vector3(b.w / 4, 1, b.d / 4));
        im.setMatrixAt(i, m4);
      });
      im.castShadow = im.receiveShadow = true;
      scene.add(im);
    });
    const plain = cityMaterial(pal.bridge);
    this.cityMats.push(plain);
    for (const x of [-55, -25, 5, 35, 65]) {
      const br = new THREE.Mesh(new RoundedBoxGeometry(3.2, 0.5, RIVER_HW * 2 + 3, 2, 0.2), plain);
      br.position.set(x, 0.32, riverZ(x));
      br.castShadow = br.receiveShadow = true;
      scene.add(br);
    }
    // park and riverside trees
    const pr = rngFrom(7);
    const trees: [number, number, number][] = [];
    for (let k = 0; k < 70; k++) {
      const x = PARK.x0 + 0.6 + pr() * 18.8;
      const z = PARK.z0 + 0.6 + pr() * 18.8;
      const q2 = Math.abs((x + HALF) % BLOCK);
      const q3 = Math.abs((z + HALF) % BLOCK);
      if (Math.min(q2, BLOCK - q2) < 1.4 && Math.abs(x - 35) > 6) continue;
      if (Math.min(q3, BLOCK - q3) < 1.4 && Math.abs(z + 45) > 6) continue;
      trees.push([x, z, 0.7 + pr() * 0.9]);
    }
    for (let k = 0; k < 46; k++) {
      const x = -110 + pr() * 220;
      const side = pr() < 0.5 ? -1 : 1;
      const z = riverZ(x) + side * (RIVER_HW + 1.4 + pr() * 0.8);
      if (Math.hypot(x, z) < 82) trees.push([x, z, 0.5 + pr() * 0.5]);
    }
    this.treeMat = new THREE.MeshStandardMaterial({ color: pal.tree, roughness: 0.9, flatShading: true, envMapIntensity: 0.3 });
    const tm = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), this.treeMat, trees.length);
    trees.forEach(([x, z, s], i) => {
      q.setFromEuler(new THREE.Euler(pr(), pr() * 6, 0));
      m4.compose(new THREE.Vector3(x, s * 0.9, z), q, new THREE.Vector3(s, s * 1.15, s));
      tm.setMatrixAt(i, m4);
    });
    tm.castShadow = true;
    scene.add(tm);

    this.makeHalo();

    // pins
    for (const b of listingB) this.listingPins.push(this.pin(b, "saffron"));
    for (const b of shelterB) {
      const p = this.pin(b, "steel");
      p.lift = 2.6;
      this.shelterPins.push(p);
    }
    this.storyPin = this.pin(storyB, "saffron");
    this.storyPin.scale = 0;
    ambientB.forEach((b, k) => {
      let best = 0;
      let bd = 1e9;
      shelterB.forEach((s, si) => {
        const d = Math.hypot(s.x - b.x, s.z - b.z) + (k % 3 === 0 ? si * 7 : 0);
        if (d < bd) {
          bd = d;
          best = si;
        }
      });
      const pin = this.pin(b, "saffron");
      pin.scale = 0;
      const arc = this.arc(topOf(b).add(new THREE.Vector3(0, 4.4, 0)), topOf(shelterB[best]!).add(new THREE.Vector3(0, 3.8, 0)));
      const timing = ambientTiming[k]!;
      this.ambient.push({ pin, arc, shelter: this.shelterPins[best]!, period: timing.period, offset: timing.offset });
    });
    // routes
    for (const r of listingRoutes) {
      const line = this.route(new PolyCurve(r));
      line.set(0, 0, 0);
      this.listingLines.push(line);
    }
    this.storyLineA = this.route(this.storyCurve1);
    this.storyLineB = this.route(this.storyCurve2);
    this.storyArc = this.arc(topOf(storyB).add(new THREE.Vector3(0, 4.4, 0)), topOf(shelterB[0]!).add(new THREE.Vector3(0, 3.8, 0)));
    this.volunteer = new THREE.Mesh(new THREE.SphereGeometry(0.62, 16, 12), new THREE.MeshBasicMaterial({ color: pal.leaf, toneMapped: false }));
    this.volunteer.visible = false;
    scene.add(this.volunteer);

    // "you are here"
    this.youGroup = new THREE.Group();
    this.youGroup.position.set(YOU[0], 0.12, YOU[1]);
    const yrMat = new THREE.MeshBasicMaterial({ color: pal.leaf, toneMapped: false, transparent: true, opacity: 0.95, side: THREE.DoubleSide });
    const ydMat = new THREE.MeshBasicMaterial({ color: pal.leaf, toneMapped: false });
    const ypMat = new THREE.MeshBasicMaterial({ color: pal.leaf, toneMapped: false, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    this.youMats = [yrMat, ydMat, ypMat];
    this.youPulse = new THREE.Mesh(new THREE.RingGeometry(1.4, 1.5, 64).rotateX(-Math.PI / 2), ypMat);
    this.youGroup.add(
      new THREE.Mesh(new THREE.RingGeometry(1.25, 1.55, 48).rotateX(-Math.PI / 2), yrMat),
      new THREE.Mesh(new THREE.CircleGeometry(0.62, 32).rotateX(-Math.PI / 2), ydMat),
      this.youPulse,
    );
    scene.add(this.youGroup);

    // atmosphere: dust in the air plus two drifting haze planes
    const N = this.phone ? 1100 : 2400;
    const dpos = new Float32Array(N * 3);
    const dseed = new Float32Array(N);
    const dr = rngFrom(11);
    for (let i = 0; i < N; i++) {
      dpos[i * 3] = (dr() - 0.5) * 220;
      dpos[i * 3 + 1] = 2 + dr() * 46;
      dpos[i * 3 + 2] = (dr() - 0.5) * 220;
      dseed[i] = dr();
    }
    const dg = new THREE.BufferGeometry();
    dg.setAttribute("position", new THREE.BufferAttribute(dpos, 3));
    dg.setAttribute("aSeed", new THREE.BufferAttribute(dseed, 1));
    this.dust = new THREE.Points(
      dg,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { uTime: U.time, uPx: U.px, uVel: { value: 0 }, uColor: { value: pal.dust.clone() }, uDay: U.day },
        vertexShader: `attribute float aSeed; uniform float uTime; uniform float uPx; uniform float uVel; varying float vA;
          void main(){ vec3 p = position; p.y = 2.0 + mod(p.y + uTime * (0.25 + aSeed * 0.5) + uVel * aSeed * 6.0, 46.0);
            p.x += sin(uTime * 0.2 + aSeed * 40.0) * 2.0; p.z += cos(uTime * 0.17 + aSeed * 30.0) * 2.0;
            vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
            gl_PointSize = (0.6 + aSeed * 1.4 + uVel * 1.2) * uPx * (120.0 / -mv.z);
            vA = (0.25 + 0.75 * sin(uTime * (0.6 + aSeed) + aSeed * 90.0) * 0.5 + 0.375) * smoothstep(400.0, 80.0, -mv.z); }`,
        fragmentShader: `varying float vA; uniform vec3 uColor; uniform float uDay;
          void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.1, d) * vA * mix(0.35, 0.22, uDay);
            gl_FragColor = mix(vec4(uColor * a, a), vec4(uColor, a), uDay); }`,
      }),
    );
    this.dust.frustumCulled = false;
    scene.add(this.dust);
    for (const [y, sc, sp] of [
      [4.5, 0.018, 0.012],
      [12, 0.011, -0.008],
    ] as const) {
      const fp = new THREE.Mesh(
        new THREE.PlaneGeometry(320, 320),
        new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          uniforms: { uTime: U.time, uA: { value: 1 }, uColor: { value: pal.haze.clone() }, uDay: U.day },
          vertexShader: `varying vec2 vP; void main(){ vP = (modelMatrix * vec4(position, 1.0)).xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
          fragmentShader: `varying vec2 vP; uniform float uTime; uniform float uA; uniform vec3 uColor; uniform float uDay;
            float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
            float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
            void main(){ vec2 p = vP * ${sc} + vec2(uTime * ${sp}, uTime * ${sp} * 0.6);
              float v = n(p) * 0.6 + n(p * 2.3 + 7.0) * 0.4; v = smoothstep(0.45, 1.0, v);
              float edge = 1.0 - smoothstep(60.0, 150.0, length(vP));
              float a = v * edge * mix(0.05, 0.16, uDay) * uA; gl_FragColor = mix(vec4(uColor * a, a), vec4(uColor, a), uDay); }`,
        }),
      );
      fp.rotation.x = -Math.PI / 2;
      fp.position.y = y;
      fp.renderOrder = 3;
      scene.add(fp);
      this.fogPlanes.push(fp);
    }
    renderer.shadowMap.needsUpdate = true;
  }

  private pin(b: Building, tone: "saffron" | "steel"): Pin {
    const p = new Pin(b, this.pal[tone], tone);
    this.scene.add(p.g);
    this.pins.push(p);
    return p;
  }

  private arc(a: THREE.Vector3, b: THREE.Vector3): Line {
    const mid = a.clone().lerp(b, 0.5);
    mid.y += 10 + a.distanceTo(b) * 0.38;
    const line = new Line(new THREE.QuadraticBezierCurve3(a.clone(), mid, b.clone()), 72, this.phone ? 0.14 : 0.1, 6, this.pal.leaf, 22);
    line.mesh.renderOrder = 5;
    this.scene.add(line.mesh);
    this.lines.push(line);
    return line;
  }

  private route(curve: PolyCurve): Line {
    const line = new Line(curve, Math.max(80, Math.round(curve.total * 3)), 0.3, 5, this.pal.leaf, curve.total * 0.5);
    line.mesh.renderOrder = 4;
    this.scene.add(line.mesh);
    this.lines.push(line);
    return line;
  }

  private makeHalo() {
    const MAX = 48;
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(MAX * 3), 3));
    g.setAttribute("aColor", new THREE.BufferAttribute(new Float32Array(MAX * 3), 3));
    g.setAttribute("aSize", new THREE.BufferAttribute(new Float32Array(MAX), 1));
    const m = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uPx: U.px, uDay: U.day },
      vertexShader: `attribute vec3 aColor; attribute float aSize; varying vec3 vC; uniform float uPx;
        void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = aSize * uPx * (260.0 / -mv.z); vC = aColor; }`,
      fragmentShader: `varying vec3 vC; uniform float uDay;
        void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d); a = a * a;
          gl_FragColor = mix(vec4(vC * a, a), vec4(vC, a * 0.45), uDay); }`,
    });
    this.halo = new THREE.Points(g, m);
    this.halo.frustumCulled = false;
    this.halo.renderOrder = 6;
    this.scene.add(this.halo);
  }

  private haloPush(p: THREE.Vector3, color: THREE.Color, size: number, k: number) {
    if (this.haloN >= 48 || size <= 0.01) return;
    const i = this.haloN++;
    const a = this.halo.geometry.attributes;
    (a.position as THREE.BufferAttribute).setXYZ(i, p.x, p.y, p.z);
    (a.aColor as THREE.BufferAttribute).setXYZ(i, color.r * k, color.g * k, color.b * k);
    (a.aSize as THREE.BufferAttribute).setX(i, size);
  }

  /** Switch between the night map and the day map without rebuilding the scene. */
  setTheme(theme: CityTheme) {
    this.applyTheme(theme);
    this.ctl.dirty = 3;
  }

  private applyTheme(theme: CityTheme) {
    const pal = (this.pal = PALETTES[theme]);
    const day = pal.day > 0.5;
    U.day.value = pal.day;
    this.renderer.toneMappingExposure = pal.exposure;
    (this.scene.fog as THREE.Fog).color.set(pal.fog);
    this.key.intensity = pal.key;
    this.key.color.set(day ? 0xfff1e0 : 0xffd6a6);
    this.rimLight.intensity = pal.rim;
    this.hemi.intensity = pal.hemi;
    this.hemi.color.set(day ? 0xf4f6f2 : 0x9fb8ac);
    this.hemi.groundColor.set(day ? 0x8a8478 : 0x0b0f0d);
    this.cityMats[0]!.color.set(pal.building);
    this.cityMats[1]!.color.set(pal.bridge);
    for (const m of this.cityMats) m.envMapIntensity = pal.env;
    const gu = this.ground.uniforms;
    gu.uBase.value.copy(pal.ground.base);
    gu.uStreet.value.copy(pal.ground.street);
    gu.uCurb.value.copy(pal.ground.curb);
    gu.uDash.value.copy(pal.ground.dash);
    gu.uPark.value.copy(pal.ground.park);
    gu.uOut.value.copy(pal.ground.out);
    this.water.material.color.set(pal.water);
    this.water.uOut.value.copy(pal.ground.out);
    this.bankMat.color.set(pal.bank);
    this.treeMat.color.set(pal.tree);
    const blend = glowBlending(day);
    const glowMats: THREE.Material[] = [this.halo.material, this.dust.material, ...this.fogPlanes.map((f) => f.material), ...this.lines.map((l) => l.mesh.material), this.youMats[2]!];
    for (const p of this.pins) glowMats.push(p.beamMat, p.ringMat);
    for (const m of glowMats) {
      m.blending = blend;
      m.needsUpdate = true;
    }
    (this.dust.material.uniforms.uColor!.value as THREE.Vector3).copy(pal.dust);
    for (const f of this.fogPlanes) (f.material.uniforms.uColor!.value as THREE.Vector3).copy(pal.haze);
    for (const l of this.lines) l.color(pal.leaf);
    for (const m of this.youMats) m.color.copy(pal.leaf);
    this.volunteer.material.color.copy(pal.leaf);
    for (const p of this.listingPins) p.retint(pal.saffron);
    for (const p of this.shelterPins) p.retint(pal.steel);
    for (const a of this.ambient) a.pin.retint(pal.saffron);
    this.storyPin.retint(pal.saffron);
    this.renderer.shadowMap.needsUpdate = true;
  }

  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.vw = w;
    this.vh = h;
    const phone = w < 760;
    if (phone !== this.phone) {
      this.phone = phone;
      this.poses = poseSet(phone);
    }
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, phone ? 1.25 : 1.5));
    U.px.value = this.renderer.getPixelRatio();
    this.renderer.setSize(w, h, false);
    this.ctl.dirty = 3;
  }

  /** Keyframes are document scroll positions (from the page) paired with poses. */
  private poseAt(y: number): Pose {
    const m = this.ctl.marks;
    const P = this.poses;
    if (!m) return P.hero;
    const [h0, h1] = m.how;
    if (h1 > h0 && y >= h0 && y <= h1) return this.storyPose(this.ctl.story);
    const keys: [number, Pose][] = [
      [0, P.hero],
      [m.why0, P.hero2],
      [m.why1, P.why],
      [m.why2, P.why],
      [h0, this.storyPose(0)],
      [h1, this.storyPose(3)],
      [m.live0, P.live],
      [m.live1, P.live],
      [m.trust0, P.trust],
      [m.trust1, P.trust],
      [m.ngo0, P.ngo],
      [m.ngo1, P.ngo],
      [m.end, P.foot],
    ];
    keys.sort((a, b) => a[0] - b[0]);
    let i = 0;
    while (i < keys.length - 1 && keys[i + 1]![0] <= y) i++;
    const a = keys[i]!;
    const b = keys[Math.min(i + 1, keys.length - 1)]!;
    return a === b ? a[1] : mixPose(a[1], b[1], smooth(0, 1, (y - a[0]) / Math.max(1, b[0] - a[0])));
  }

  private storyPose(s: number): Pose {
    const P = this.poses;
    const seq: [number, Pose][] = [
      [0, P.s0],
      [0.5, P.s05],
      [1, P.s1],
      [2, P.s2],
      [3, P.s3],
    ];
    for (let i = 1; i < seq.length; i++) {
      if (s <= seq[i]![0]) {
        const [a, pa] = seq[i - 1]!;
        const [b, pb] = seq[i]!;
        return mixPose(pa, pb, smooth(a, b, s));
      }
    }
    return P.s3;
  }

  frame(nowMs: number) {
    if (this.disposed) return;
    const ctl = this.ctl;
    const reduced = ctl.reduced;
    const dt = this.lastT < 0 ? 1 / 60 : Math.min(0.25, (nowMs - this.lastT) / 1000);
    this.lastT = nowMs;
    if (this.introAt < 0) this.introAt = nowMs;
    const introDone = reduced || nowMs - this.introAt > 250;

    if (introDone) {
      Object.assign(this.target, this.poseAt(ctl.scrollY));
      this.target.story = ctl.story;
      const k = reduced ? 1 : 1 - Math.pow(1 - 0.055, dt * 60);
      const ks = reduced ? 1 : 1 - Math.pow(1 - 0.12, dt * 60);
      const rig = this.rig as unknown as Record<string, number>;
      const tgt = this.target as unknown as Record<string, number>;
      for (const key in tgt) rig[key] = lerp(rig[key]!, tgt[key]!, key === "story" ? ks : k);
    }
    if (reduced && ctl.dirty <= 0) return;
    ctl.dirty--;

    const time = reduced ? 6 : nowMs / 1000;
    U.time.value = time;
    const rig = this.rig;
    this.px = lerp(this.px, ctl.pointer[0], 1 - Math.pow(0.04, dt));
    this.py = lerp(this.py, ctl.pointer[1], 1 - Math.pow(0.04, dt));
    this.smVel = lerp(this.smVel, Math.min(1, Math.abs(ctl.velocity) / 40), 1 - Math.pow(0.02, dt));
    this.dust.material.uniforms.uVel!.value = this.smVel;

    const camera = this.camera;
    const w = this.vw;
    const h = this.vh;
    const az = rig.az + this.px * 0.05 + (reduced ? 0 : Math.sin(time * 0.06) * 0.035);
    const el = clamp(rig.el - this.py * 0.03, 0.12, 1.45);
    this.camTarget.set(rig.tx, rig.ty, rig.tz);
    camera.position.set(rig.tx + rig.dist * Math.cos(el) * Math.sin(az), rig.ty + rig.dist * Math.sin(el), rig.tz + rig.dist * Math.cos(el) * Math.cos(az));
    camera.lookAt(this.camTarget);
    camera.fov = rig.fov;
    camera.aspect = w / h;
    camera.setViewOffset(w, h, -rig.shx * w, -rig.shy * h, w, h);
    camera.updateProjectionMatrix();
    const fog = this.scene.fog as THREE.Fog;
    fog.near = rig.fogNear;
    fog.far = rig.fogFar;
    U.win.value = rig.win;
    U.waste.value = rig.waste;
    U.radar.value = rig.radar;
    U.ring.value = reduced ? 22 : (time * 13) % 95;
    for (const f of this.fogPlanes) f.material.uniforms.uA!.value = 0.6 + this.smVel * 1.5;

    const pal = this.pal;
    this.haloN = 0;
    // the followed donation
    const s = rig.story;
    const vis = rig.storyVis;
    const sp = this.storyPin;
    sp.scale = smooth(0.04, 0.42, s) * vis * (1 - smooth(2.75, 3.0, s) * 0.45);
    sp.target.copy(s > 0.98 ? (s > 2.8 ? pal.steel : pal.leaf) : pal.saffron);
    sp.pulse = (s > 0.98 && s < 1.25) || (s > 1.78 && s < 1.95) ? 1 : 0;
    this.updatePin(sp, time, dt, reduced);
    this.storyLineA.set(smooth(1.0, 1.55, s), 0, vis * (1 - smooth(2.2, 2.6, s) * 0.7));
    this.storyLineB.set(smooth(2.02, 2.62, s), 0, vis);
    this.storyArc.set(smooth(2.1, 2.85, s), 0, vis);
    let vp: THREE.Vector3 | null = null;
    if (s > 1.05 && s < 2.0) vp = this.storyCurve1.getPoint(smooth(1.05, 1.85, s), this.tmp);
    else if (s >= 2.0) vp = this.storyCurve2.getPoint(smooth(2.05, 2.7, s), this.tmp);
    this.volunteer.visible = !!vp && vis > 0.05;
    if (vp) {
      this.volunteer.position.copy(vp).setY(0.9);
      this.haloPush(this.volunteer.position, pal.leaf, 3.6 * vis, 1);
    }
    // sample listings in the "Food near me" panel
    const heroOn = ctl.heroVisible && rig.listing > 0.5;
    this.listingPins.forEach((p, i) => {
      const lit = i === ctl.hover && heroOn;
      p.scale = lerp(p.scale, (lit ? 1.45 : 1) * (0.35 + 0.65 * rig.listing), 1 - Math.pow(0.001, dt));
      p.glow = ctl.hover >= 0 && !lit && heroOn ? 0.45 : 1;
      p.pulse = lerp(p.pulse, lit ? 0.6 : 0, 1 - Math.pow(0.01, dt));
      this.updatePin(p, time, dt, reduced);
      const want = i === ctl.hover ? 1 : 0;
      const rate = want ? (reduced ? 1 : 1 - Math.pow(0.03, dt)) : 1 - Math.pow(0.0005, dt);
      this.hoverDraw[i] = lerp(this.hoverDraw[i]!, want, rate);
      this.listingLines[i]!.set(this.hoverDraw[i]!, 0, heroOn ? 1 : 0);
    });
    // ambient donations: rise, wait, get claimed, fly to a shelter, land, fade
    for (const a of this.ambient) {
      const ph = reduced ? a.offset % a.period : (time + a.offset) % a.period;
      const amb = clamp(rig.ambient, 0, 2);
      a.pin.scale = smooth(0, 0.8, ph) * (1 - smooth(6.8, 7.6, ph)) * Math.min(1, amb);
      a.pin.target.copy(ph > 3.0 ? pal.leaf : pal.saffron);
      this.updatePin(a.pin, time, dt, reduced);
      a.arc.set(smooth(3.2, 5.4, ph), smooth(5.4, 7.2, ph), Math.min(1, amb) * (amb > 1 ? 1 : 0.8));
      a.shelter.pulse = Math.max(a.shelter.pulse, ph > 5.3 && ph < 6.4 ? 1 - (ph - 5.3) / 1.1 : 0);
    }
    for (const p of this.shelterPins) {
      p.pulse = Math.max(p.pulse * 0.92, rig.shelter * (0.5 + 0.5 * Math.sin(time * 2.2)));
      p.scale = rig.shelter > 0.5 ? 1.25 : 1;
      this.updatePin(p, time, dt, reduced);
      p.pulse *= 0.96;
    }
    const yph = reduced ? 0.5 : (time * 0.7) % 1;
    this.youPulse.scale.setScalar(1 + yph * 3);
    this.youPulse.material.opacity = (1 - yph) * 0.6;
    this.youGroup.visible = rig.listing > 0.15 || s > 0.9;
    this.tmp.set(YOU[0], 0.8, YOU[1]);
    this.haloPush(this.tmp, pal.leaf, 3, 0.7);
    const ga = this.halo.geometry.attributes;
    this.halo.geometry.setDrawRange(0, this.haloN);
    ga.position!.needsUpdate = ga.aColor!.needsUpdate = ga.aSize!.needsUpdate = true;

    this.renderer.render(this.scene, camera);
    this.adapt(dt, reduced);

    // labels follow their pins
    const stage = s < 0.98 ? 0 : s < 2.75 ? 1 : 2;
    const anchor = stage === 2 ? this.shelterPins[0]!.headPos : sp.headPos;
    this.placeLabel(this.labels.story, anchor, vis > 0.6 && sp.scale > 0.3 && s > 0.35);
    const hp = this.listingPins[Math.max(0, ctl.hover)]!;
    this.placeLabel(this.labels.hover, hp.headPos, ctl.hover >= 0 && heroOn);
  }

  private updatePin(p: Pin, time: number, dt: number, reduced: boolean) {
    p.update(time, dt, reduced);
    if (p.g.visible) this.haloPush(p.headPos, p.color, (5.5 + p.pulse * 3) * Math.max(0.0001, p.scale) * p.glow, 0.9);
  }

  private placeLabel(el: HTMLElement, pos: THREE.Vector3, on: boolean) {
    if (!on) {
      el.classList.remove("is-on");
      return;
    }
    const v = this.tmp.copy(pos).project(this.camera);
    if (v.z > 1 || Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05) {
      el.classList.remove("is-on");
      return;
    }
    const w = this.vw;
    const x = (v.x * 0.5 + 0.5) * w;
    const y = (-v.y * 0.5 + 0.5) * this.vh;
    const size = this.labelSize.get(el) ?? { w: 0, h: 0 };
    const lh = size.h;
    // Phones: a label only shows inside a map window, never over copy.
    if (this.ctl.phone && !this.ctl.holes.some(([a, b]) => y - lh - 14 > a && y < b)) {
      el.classList.remove("is-on");
      return;
    }
    const lx = clamp(x - 14, 8, w - size.w - 8);
    el.style.setProperty("--tick", `${clamp(x - lx, 6, size.w - 6).toFixed(1)}px`);
    el.style.transform = `translate3d(${lx.toFixed(1)}px, ${(y - lh - 14).toFixed(1)}px, 0)`;
    el.classList.add("is-on");
  }

  /** Step the pixel ratio down when frames run long; at most three changes. */
  private adapt(dt: number, reduced: boolean) {
    if (reduced || this.adaptChanges >= 3) return;
    this.adaptAcc += dt;
    this.adaptN++;
    if (this.adaptN < 40) return;
    const avg = this.adaptAcc / this.adaptN;
    this.adaptAcc = 0;
    this.adaptN = 0;
    const pr = this.renderer.getPixelRatio();
    const floor = this.phone ? 0.9 : 1;
    // Above ~22 ms a frame (under ~45 fps), drop a step of resolution.
    if (avg > 0.022 && pr > floor) {
      this.renderer.setPixelRatio(Math.max(floor, pr - 0.3));
      U.px.value = this.renderer.getPixelRatio();
      this.renderer.setSize(this.vw, this.vh, false);
      this.adaptChanges++;
    }
  }

  dispose() {
    this.disposed = true;
    this.labelRO?.disconnect();
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
      const mat = m.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
      else mat?.dispose();
    });
    this.scene.environment?.dispose();
    this.renderer.dispose();
  }
}

// ---------------------------------------------------------------- pins
const capsuleGeo = new THREE.CapsuleGeometry(0.55, 1.25, 4, 12);
const beamGeo = new THREE.CylinderGeometry(0.05, 0.05, 1, 6, 1, true);
beamGeo.translate(0, 0.5, 0);
const ringGeo = new THREE.RingGeometry(1.0, 1.18, 48);
ringGeo.rotateX(-Math.PI / 2);

class Pin {
  base: THREE.Vector3;
  color: THREE.Color;
  target: THREE.Color;
  g = new THREE.Group();
  capMat: THREE.MeshBasicMaterial;
  beamMat: THREE.MeshBasicMaterial;
  ringMat: THREE.MeshBasicMaterial;
  cap: THREE.Mesh;
  beam: THREE.Mesh;
  ring: THREE.Mesh;
  scale = 1;
  lift = 3.2;
  pulse = 0;
  glow = 1;
  headPos = new THREE.Vector3();

  constructor(
    b: Building,
    color: THREE.Color,
    public tone: "saffron" | "steel",
  ) {
    this.base = topOf(b).add(new THREE.Vector3(0, 0.08, 0));
    this.color = color.clone();
    this.target = color.clone();
    this.g.position.copy(this.base);
    this.capMat = new THREE.MeshBasicMaterial({ color: this.color, toneMapped: false, transparent: true });
    this.cap = new THREE.Mesh(capsuleGeo, this.capMat);
    this.beamMat = new THREE.MeshBasicMaterial({ color: this.color, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    this.beam = new THREE.Mesh(beamGeo, this.beamMat);
    this.ringMat = new THREE.MeshBasicMaterial({ color: this.color, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
    this.ring = new THREE.Mesh(ringGeo, this.ringMat);
    this.ring.position.y = 0.04;
    this.g.add(this.beam, this.cap, this.ring);
  }

  retint(c: THREE.Color) {
    this.color.copy(c);
    this.target.copy(c);
  }

  update(time: number, dt: number, reduced: boolean) {
    this.color.lerp(this.target, 1 - Math.pow(0.002, dt));
    this.capMat.color.copy(this.color);
    this.beamMat.color.copy(this.color);
    this.ringMat.color.copy(this.color);
    const s = Math.max(0.0001, this.scale);
    const bob = reduced ? 0 : Math.sin(time * 1.6 + this.base.x) * 0.18;
    const lift = this.lift * smooth(0, 1, s);
    this.cap.position.y = lift + 0.9 + bob;
    this.cap.scale.setScalar(s);
    this.beam.scale.set(s, Math.max(0.001, lift + 0.4 + bob), s);
    const ph = reduced ? 0.4 : (time * 0.55 + this.base.z * 0.07) % 1;
    this.ring.scale.setScalar((1 + ph * 2.4 + this.pulse * 1.5) * s);
    this.ringMat.opacity = (1 - ph) * 0.55 * s + this.pulse * 0.4;
    this.capMat.opacity = Math.min(1, s * 1.5);
    this.beamMat.opacity = 0.45 * s;
    this.g.visible = s > 0.002;
    this.headPos.set(this.base.x, this.base.y + this.cap.position.y, this.base.z);
  }
}

/** Builds the scene, or throws when WebGL can't start (the caller then shows the still drawing). */
export function createCityScene(canvas: HTMLCanvasElement, ctl: CityControl, labels: CityLabels, theme: CityTheme): CityScene {
  return new CityScene(canvas, ctl, labels, theme);
}
