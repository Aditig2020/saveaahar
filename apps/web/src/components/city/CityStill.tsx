import { memo } from "react";
import { buildings, listingB, riverZ, RIVER_HW, shelterB, storyB, YOU } from "./cityData";

/*
 * The still version of the neighbourhood: a plan drawing of the same blocks, river, pickups and shelters.
 * Shown with reduced motion, data saver, no WebGL, while the 3D loads, or if it fails. Colours come from CSS.
 */
const S = 5;
const W = 900;
const O = W / 2;
const px = (v: number) => O + v * S;

function riverPath() {
  let d = "M";
  for (let x = -100; x <= 100; x += 4) d += `${px(x)},${px(riverZ(x))} `;
  return d;
}

function Dot({ x, z, tone }: { x: number; z: number; tone: "wait" | "shelter" | "leaf" }) {
  return (
    <g className={`cs-dot cs-${tone}`}>
      <circle cx={px(x)} cy={px(z)} r={6} />
      <circle cx={px(x)} cy={px(z)} r={14} className="cs-halo" />
    </g>
  );
}

export const CityStill = memo(function CityStill({ className }: { className?: string }) {
  const sh = shelterB[0]!;
  const a = storyB;
  return (
    <svg className={className} viewBox={`0 0 ${W} ${W}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      <path d={riverPath()} className="cs-river" strokeWidth={RIVER_HW * 2 * S} />
      <g className="cs-blocks">
        {buildings.map((b, i) => (
          <rect key={i} x={px(b.x - b.w / 2)} y={px(b.z - b.d / 2)} width={b.w * S} height={b.d * S} rx={3} fillOpacity={((0.25 + b.h / 16) * 0.22).toFixed(3)} />
        ))}
      </g>
      {listingB.map((b, i) => (
        <Dot key={`l${i}`} x={b.x} z={b.z} tone="wait" />
      ))}
      {shelterB.map((b, i) => (
        <Dot key={`s${i}`} x={b.x} z={b.z} tone="shelter" />
      ))}
      <path
        className="cs-arc"
        d={`M${px(a.x)},${px(a.z)} Q${px((a.x + sh.x) / 2)},${px((a.z + sh.z) / 2 - 18)} ${px(sh.x)},${px(sh.z)}`}
      />
      <Dot x={a.x} z={a.z} tone="leaf" />
      <circle className="cs-you" cx={px(YOU[0])} cy={px(YOU[1])} r={8} />
    </svg>
  );
});
