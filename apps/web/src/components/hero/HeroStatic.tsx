import { COLORS as C, ROAD_POINTS, SCENE } from "./scene";

/*
 * The same neighbourhood as the 3D hero, drawn flat. Shown under reduced motion, without WebGL, if the 3D chunk
 * fails, and underneath the canvas while it loads. Positions come from scene.ts.
 */

const CX = 200;
const CY = 178;
const S = 66;
const SQUASH = 0.52;
const LIFT = 0.86;

/** Project a point on the plate (x, z, height y) to the drawing. */
const P = (x: number, z: number, y = 0) => [CX + x * S, CY + z * S * SQUASH - y * S * LIFT] as const;

function roadPath() {
  const pts = ROAD_POINTS.map(([x, z]) => P(x, z));
  const at = (i: number) => pts[Math.max(0, Math.min(pts.length - 1, i))] ?? ([CX, CY] as const);
  // Catmull-Rom through the points, as cubic Béziers.
  const [sx, sy] = at(0);
  let d = `M${sx},${sy}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = at(i - 1);
    const [x1, y1] = at(i);
    const [x2, y2] = at(i + 1);
    const [x3, y3] = at(i + 2);
    const c1x = x1 + (x2 - x0) / 6;
    const c1y = y1 + (y2 - y0) / 6;
    const c2x = x2 - (x3 - x1) / 6;
    const c2y = y2 - (y3 - y1) / 6;
    d += ` C${c1x.toFixed(1)},${c1y.toFixed(1)} ${c2x.toFixed(1)},${c2y.toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)}`;
  }
  return d;
}

function House({ at, body, roof, door, flag }: { at: readonly [number, number]; body: string; roof: string; door: string; flag?: boolean }) {
  const [x, y] = P(at[0], at[1]);
  const w = 58;
  const h = 40;
  return (
    <g transform={`translate(${x - w / 2},${y - h})`}>
      <ellipse cx={w / 2} cy={h + 4} rx={w * 0.85} ry={15} fill={C.grass} />
      <rect width={w} height={h} rx={3} fill={body} stroke={C.creamEdge} />
      <polygon points={`-6,2 ${w / 2},${-28} ${w + 6},2`} fill={roof} />
      <rect x={10} y={h - 24} width={12} height={24} rx={2} fill={door} />
      <rect x={32} y={12} width={16} height={12} rx={2} fill={C.glass} />
      {flag ? (
        <g>
          <line x1={w + 12} y1={h} x2={w + 12} y2={-14} stroke={C.ink} strokeWidth={2} />
          <rect x={w + 12} y={-14} width={16} height={10} fill={C.saffron} />
        </g>
      ) : (
        <g>
          {[0, 1, 2, 3, 4].map((i) => (
            <rect key={i} x={-2 + i * 12.4} y={4} width={12.4} height={7} fill={i % 2 ? C.white : C.saffron} />
          ))}
        </g>
      )}
    </g>
  );
}

function Tree({ at, s = 1, round }: { at: readonly [number, number]; s?: number; round?: boolean }) {
  const [x, y] = P(at[0], at[1]);
  return (
    <g transform={`translate(${x},${y}) scale(${s})`}>
      <rect x={-2.5} y={-12} width={5} height={12} fill={C.trunk} />
      {round ? <circle cy={-22} r={13} fill={C.leafLight} /> : <polygon points="-14,-10 0,-44 14,-10" fill={C.leaf} />}
    </g>
  );
}

export function HeroStatic({ className }: { className?: string }) {
  const [sx, sy] = P(-0.25, 1.2);
  const back = SCENE.trees.filter((t) => t.at[1] < 0);
  const front = SCENE.trees.filter((t) => t.at[1] >= 0);
  return (
    <svg className={className} viewBox="0 0 400 340" aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id="hero-glow">
          <stop offset="0" stopColor={C.glow} stopOpacity="0.9" />
          <stop offset="1" stopColor={C.glow} stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx={CX} cy={CY + 40} rx={S * SCENE.radius * 0.98} ry={S * SCENE.radius * SQUASH * 0.95} fill={C.ink} opacity={0.08} />
      <ellipse cx={CX} cy={CY + 22} rx={S * (SCENE.radius + 0.12)} ry={S * (SCENE.radius + 0.12) * SQUASH} fill={C.saffron} />
      <ellipse cx={CX} cy={CY + 14} rx={S * SCENE.radius} ry={S * SCENE.radius * SQUASH} fill={C.creamEdge} />
      <ellipse cx={CX} cy={CY} rx={S * SCENE.radius} ry={S * SCENE.radius * SQUASH} fill={C.plate} />
      {(() => {
        const [px, py] = P(SCENE.pond.at[0], SCENE.pond.at[1]);
        return <ellipse cx={px} cy={py} rx={SCENE.pond.r * S * 1.3} ry={SCENE.pond.r * S * 0.8 * SQUASH} fill={C.water} />;
      })()}
      {SCENE.bushes.map(([x, z], i) => {
        const [bx, by] = P(x, z);
        return <ellipse key={`bu${i}`} cx={bx} cy={by - 4} rx={9} ry={6} fill={i % 2 ? C.leaf : C.leafLight} />;
      })}
      {back.map((t, i) => (
        <Tree key={`b${i}`} {...t} />
      ))}
      <House at={SCENE.restaurant} body={C.saffronSoft} roof={C.saffron} door={C.saffronDeep} />
      <House at={SCENE.shelter} body={C.white} roof={C.green} door={C.green} flag />
      <path d={roadPath()} fill="none" stroke={C.road} strokeWidth={22} strokeLinecap="round" />
      <path d={roadPath()} fill="none" stroke={C.cream} strokeWidth={2.5} strokeDasharray="7 9" strokeLinecap="round" />
      {front.map((t, i) => (
        <Tree key={`f${i}`} {...t} />
      ))}
      <g transform={`translate(${sx},${sy})`}>
        <circle cy={-26} r={30} fill="url(#hero-glow)" />
        <rect x={-18} y={-12} width={34} height={8} rx={3} fill={C.green} />
        <rect x={13} y={-28} width={4} height={18} fill={C.green} transform="rotate(14 15 -19)" />
        <circle cx={-12} cy={-3} r={5.5} fill={C.ink} />
        <circle cx={12} cy={-3} r={5.5} fill={C.ink} />
        <rect x={-17} y={-30} width={18} height={16} rx={2} fill={C.box} />
        <rect x={-17} y={-31} width={18} height={3} fill={C.white} />
      </g>
    </svg>
  );
}
