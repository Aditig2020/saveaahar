import { Canvas, useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { useTheme } from "../../lib/theme";
import { COLORS, ROAD_POINTS, SCENE, type Stage } from "./scene";

/*
 * Low-poly neighbourhood on a cream plate: a restaurant on the left, a shelter on the right and a curved road
 * between them. A scooter carries a glowing food box along the road in a loop. Built from primitives only:
 * no models, textures or fonts are fetched. Loaded lazily, so none of this is in the first bundle.
 */

const CYCLE_S = 8;
const WAIT_START = 0.14;
const WAIT_END = 0.86;

const roadCurve = new THREE.CatmullRomCurve3(ROAD_POINTS.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, "centripetal");

function yawFor(tangent: THREE.Vector3) {
  return Math.atan2(-tangent.z, tangent.x);
}

const smooth = (x: number) => x * x * (3 - 2 * x);

function mat(color: string, extra: Partial<THREE.MeshStandardMaterialParameters> = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0, flatShading: true, ...extra });
}

function useMaterials(night: boolean) {
  return useMemo(
    () => ({
      cream: mat(COLORS.plate, { emissive: new THREE.Color(COLORS.cream), emissiveIntensity: night ? 0.08 : 0.42 }),
      creamEdge: mat(COLORS.creamEdge),
      rim: mat(COLORS.saffron),
      road: mat(COLORS.road),
      water: mat(COLORS.water, { roughness: 0.3 }),
      dash: mat(COLORS.cream),
      grass: mat(COLORS.grass),
      saffron: mat(COLORS.saffron),
      saffronSoft: mat(COLORS.saffronSoft),
      deep: mat(COLORS.saffronDeep),
      green: mat(COLORS.green),
      leaf: mat(COLORS.leaf),
      leafLight: mat(COLORS.leafLight),
      trunk: mat(COLORS.trunk),
      white: mat(COLORS.white),
      // Windows light up at night.
      glass: night ? mat(COLORS.glow, { emissive: new THREE.Color(COLORS.glow), emissiveIntensity: 0.9 }) : mat(COLORS.glass),
      ink: mat(COLORS.ink),
      box: mat(COLORS.box, { emissive: new THREE.Color(COLORS.saffron), emissiveIntensity: night ? 0.9 : 0.6 }),
    }),
    [night],
  );
}
type Mats = ReturnType<typeof useMaterials>;

function Plate({ m }: { m: Mats }) {
  return (
    <group>
      <mesh position={[0, -0.13, 0]} material={m.rim}>
        <cylinderGeometry args={[SCENE.radius + 0.14, SCENE.radius + 0.06, 0.16, 56]} />
      </mesh>
      <mesh material={[m.creamEdge, m.cream, m.creamEdge]}>
        <cylinderGeometry args={[SCENE.radius, SCENE.radius, 0.3, 56]} />
      </mesh>
    </group>
  );
}

function Road({ m }: { m: Mats }) {
  const tube = useMemo(() => new THREE.TubeGeometry(roadCurve, 90, 0.25, 8, false), []);
  const dashes = useMemo(() => {
    const out: { p: THREE.Vector3; yaw: number }[] = [];
    for (let u = 0.07; u < 0.95; u += 0.07) out.push({ p: roadCurve.getPointAt(u), yaw: yawFor(roadCurve.getTangentAt(u)) });
    return out;
  }, []);
  return (
    <group position={[0, SCENE.top + 0.005, 0]}>
      <mesh geometry={tube} material={m.road} scale={[1, 0.1, 1]} />
      {dashes.map((d, i) => (
        <mesh key={i} position={[d.p.x, 0.025, d.p.z]} rotation={[0, d.yaw, 0]} material={m.dash}>
          <boxGeometry args={[0.14, 0.012, 0.04]} />
        </mesh>
      ))}
    </group>
  );
}

function Restaurant({ m }: { m: Mats }) {
  const stripes = [-0.36, -0.18, 0, 0.18, 0.36];
  return (
    <group position={[SCENE.restaurant[0], SCENE.top, SCENE.restaurant[1]]} rotation={[0, 0.35, 0]}>
      <mesh position={[0, 0.005, 0.1]} material={m.grass}>
        <cylinderGeometry args={[0.78, 0.78, 0.02, 20]} />
      </mesh>
      <mesh position={[0, 0.32, 0]} material={m.saffronSoft}>
        <boxGeometry args={[0.9, 0.62, 0.7]} />
      </mesh>
      <mesh position={[0, 0.83, 0]} rotation={[0, Math.PI / 4, 0]} material={m.saffron}>
        <coneGeometry args={[0.7, 0.42, 4]} />
      </mesh>
      <mesh position={[0.24, 0.95, -0.12]} material={m.deep}>
        <boxGeometry args={[0.1, 0.24, 0.1]} />
      </mesh>
      {stripes.map((x, i) => (
        <mesh key={x} position={[x, 0.56, 0.45]} rotation={[0.45, 0, 0]} material={i % 2 ? m.white : m.saffron}>
          <boxGeometry args={[0.18, 0.03, 0.26]} />
        </mesh>
      ))}
      <mesh position={[-0.18, 0.2, 0.352]} material={m.deep}>
        <boxGeometry args={[0.2, 0.36, 0.02]} />
      </mesh>
      <mesh position={[0.2, 0.28, 0.352]} material={m.glass}>
        <boxGeometry args={[0.26, 0.2, 0.02]} />
      </mesh>
    </group>
  );
}

function Shelter({ m }: { m: Mats }) {
  return (
    <group position={[SCENE.shelter[0], SCENE.top, SCENE.shelter[1]]} rotation={[0, -0.4, 0]}>
      <mesh position={[0, 0.005, 0.1]} material={m.grass}>
        <cylinderGeometry args={[0.76, 0.76, 0.02, 20]} />
      </mesh>
      <mesh position={[0, 0.3, 0]} material={m.white}>
        <boxGeometry args={[0.86, 0.58, 0.7]} />
      </mesh>
      <mesh position={[0, 0.78, 0]} rotation={[0, Math.PI / 4, 0]} material={m.green}>
        <coneGeometry args={[0.68, 0.4, 4]} />
      </mesh>
      <mesh position={[0, 0.2, 0.352]} material={m.green}>
        <boxGeometry args={[0.2, 0.36, 0.02]} />
      </mesh>
      {[-0.27, 0.27].map((x) => (
        <mesh key={x} position={[x, 0.32, 0.352]} material={m.glass}>
          <boxGeometry args={[0.16, 0.16, 0.02]} />
        </mesh>
      ))}
      {/* Flag pole: the shelter's mark. */}
      <mesh position={[0.5, 0.45, 0.32]} material={m.ink}>
        <cylinderGeometry args={[0.015, 0.015, 0.9, 6]} />
      </mesh>
      <mesh position={[0.62, 0.8, 0.32]} material={m.saffron}>
        <boxGeometry args={[0.24, 0.15, 0.015]} />
      </mesh>
    </group>
  );
}

function Tree({ at, s = 1, m, round = false }: { at: readonly [number, number]; s?: number; m: Mats; round?: boolean }) {
  return (
    <group position={[at[0], SCENE.top, at[1]]} scale={s}>
      <mesh position={[0, 0.1, 0]} material={m.trunk}>
        <cylinderGeometry args={[0.035, 0.05, 0.2, 6]} />
      </mesh>
      {round ? (
        <mesh position={[0, 0.34, 0]} material={m.leafLight}>
          <icosahedronGeometry args={[0.22, 0]} />
        </mesh>
      ) : (
        <mesh position={[0, 0.42, 0]} material={m.leaf}>
          <coneGeometry args={[0.22, 0.52, 6]} />
        </mesh>
      )}
    </group>
  );
}

function Scooter({ m, onStage }: { m: Mats; onStage: (s: Stage) => void }) {
  const root = useRef<THREE.Group>(null);
  const box = useRef<THREE.Group>(null);
  const light = useRef<THREE.PointLight>(null);
  const last = useRef<Stage | -1>(-1);
  const p = useMemo(() => new THREE.Vector3(), []);
  const tan = useMemo(() => new THREE.Vector3(), []);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const phase = (t % CYCLE_S) / CYCLE_S;
    let u: number;
    let stage: Stage;
    if (phase < WAIT_START) {
      u = 0;
      stage = 0;
    } else if (phase < WAIT_END) {
      u = smooth((phase - WAIT_START) / (WAIT_END - WAIT_START));
      stage = 1;
    } else {
      u = 1;
      stage = 2;
    }
    roadCurve.getPointAt(u, p);
    roadCurve.getTangentAt(u, tan);
    const g = root.current;
    if (g) {
      g.position.set(p.x, SCENE.top + 0.02, p.z);
      g.rotation.y = yawFor(tan);
      // Fade in at the restaurant, fade out at the shelter, so the loop has no jump.
      const s = phase < 0.04 ? phase / 0.04 : phase > 0.95 ? Math.max(0, (1 - phase) / 0.05) : 1;
      g.scale.setScalar((0.001 + s) * 1.4);
      // A little bounce while riding.
      g.position.y += stage === 1 ? Math.abs(Math.sin(t * 14)) * 0.015 : 0;
    }
    if (box.current) {
      const bob = stage === 1 ? 0 : Math.sin(t * 5) * 0.025;
      box.current.position.y = 0.33 + bob;
      box.current.rotation.y = stage === 1 ? 0 : t * 1.4;
    }
    if (light.current) light.current.intensity = 1.6 + Math.sin(t * 4) * 0.5;
    if (stage !== last.current) {
      last.current = stage;
      onStage(stage);
    }
  });

  return (
    <group ref={root}>
      {/* Body, seat, handlebar */}
      <mesh position={[0, 0.12, 0]} material={m.green}>
        <boxGeometry args={[0.44, 0.08, 0.16]} />
      </mesh>
      <mesh position={[-0.06, 0.19, 0]} material={m.ink}>
        <boxGeometry args={[0.16, 0.05, 0.13]} />
      </mesh>
      <mesh position={[0.19, 0.24, 0]} rotation={[0, 0, -0.25]} material={m.green}>
        <boxGeometry args={[0.04, 0.26, 0.04]} />
      </mesh>
      <mesh position={[0.22, 0.37, 0]} material={m.ink}>
        <boxGeometry args={[0.04, 0.03, 0.22]} />
      </mesh>
      {[-0.15, 0.17].map((x) => (
        <mesh key={x} position={[x, 0.07, 0]} rotation={[Math.PI / 2, 0, 0]} material={m.ink}>
          <cylinderGeometry args={[0.07, 0.07, 0.06, 12]} />
        </mesh>
      ))}
      {/* The food box: glows saffron. */}
      <group ref={box} position={[-0.1, 0.33, 0]}>
        <mesh material={m.box}>
          <boxGeometry args={[0.24, 0.2, 0.22]} />
        </mesh>
        <mesh position={[0, 0.105, 0]} material={m.white}>
          <boxGeometry args={[0.25, 0.015, 0.06]} />
        </mesh>
        <pointLight ref={light} color={COLORS.glow} intensity={1.6} distance={1.6} decay={1.6} />
      </group>
    </group>
  );
}

function World({ onStage, pointer, night }: { onStage: (s: Stage) => void; pointer: React.RefObject<{ x: number; y: number }>; night: boolean }) {
  const m = useMaterials(night);
  // Free the old set when the theme switches.
  useEffect(() => () => Object.values(m).forEach((x) => x.dispose()), [m]);
  const group = useRef<THREE.Group>(null);
  useEffect(
    () => () => {
      Object.values(m).forEach((x) => x.dispose());
    },
    [m],
  );
  useFrame(({ clock }) => {
    const g = group.current;
    if (!g) return;
    const t = clock.getElapsedTime();
    const target = pointer.current ?? { x: 0, y: 0 };
    // Gentle float and a slow drift, eased toward the pointer for parallax.
    g.position.y = Math.sin(t * 0.9) * 0.07;
    const yaw = -0.12 + Math.sin(t * 0.25) * 0.06 + target.x * 0.22;
    const tilt = target.y * 0.07;
    g.rotation.y += (yaw - g.rotation.y) * 0.05;
    g.rotation.x += (tilt - g.rotation.x) * 0.05;
  });
  return (
    <group ref={group}>
      <Plate m={m} />
      <Road m={m} />
      <Restaurant m={m} />
      <Shelter m={m} />
      {SCENE.trees.map((tr, i) => (
        <Tree key={i} at={tr.at} s={tr.s} round={tr.round} m={m} />
      ))}
      {SCENE.bushes.map(([x, z], i) => (
        <mesh key={`b${i}`} position={[x, SCENE.top + 0.08, z]} scale={[1, 0.75, 1]} material={i % 2 ? m.leaf : m.leafLight}>
          <icosahedronGeometry args={[0.13, 0]} />
        </mesh>
      ))}
      <mesh position={[SCENE.pond.at[0], SCENE.top + 0.006, SCENE.pond.at[1]]} scale={[1.3, 1, 0.8]} material={m.water}>
        <cylinderGeometry args={[SCENE.pond.r, SCENE.pond.r, 0.015, 18]} />
      </mesh>
      <Scooter m={m} onStage={onStage} />
    </group>
  );
}

/** Default export so React.lazy can split it into its own chunk. */
export default function HeroScene({
  onStage,
  onReady,
  onFail,
}: {
  onStage: (s: Stage) => void;
  onReady: () => void;
  onFail: () => void;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const pointer = useRef({ x: 0, y: 0 });
  const [theme] = useTheme();
  const night = theme === "dark";
  const [onScreen, setOnScreen] = useState(true);
  const [tabVisible, setTabVisible] = useState(() => document.visibilityState !== "hidden");

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const io = new IntersectionObserver((es) => setOnScreen(es.some((e) => e.isIntersecting)), { threshold: 0 });
    io.observe(el);
    const onVis = () => setTabVisible(document.visibilityState !== "hidden");
    const onMove = (e: PointerEvent) => {
      pointer.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.current.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("pointermove", onMove);
    };
  }, []);

  return (
    <div ref={wrap} className="hero-canvas">
      <Canvas
        aria-hidden="true"
        dpr={[1, 1.75]}
        frameloop={onScreen && tabVisible ? "always" : "never"}
        camera={{ position: [0, 4.6, 7.6], fov: 34, near: 0.1, far: 40 }}
        gl={{ antialias: true, alpha: true, powerPreference: "low-power" }}
        onCreated={({ gl, camera }) => {
          camera.lookAt(0, 0.1, 0);
          gl.domElement.addEventListener("webglcontextlost", (e: Event) => {
            e.preventDefault();
            onFail();
          });
          onReady();
        }}
      >
        {night ? (
          <>
            {/* Moonlight: cool and soft, so the windows and the food box glow. */}
            <hemisphereLight args={["#9fb3d9", "#2a2018", 0.9]} />
            <directionalLight position={[-3, 6, 3]} intensity={0.9} color="#cfdcff" />
            <directionalLight position={[4, 2, -2]} intensity={0.25} color={COLORS.glow} />
          </>
        ) : (
          <>
            <hemisphereLight args={[COLORS.sky, COLORS.ground, 1.6]} />
            <directionalLight position={[3, 6, 4]} intensity={1.5} color="#fff1dc" />
            <directionalLight position={[-4, 3, -2]} intensity={0.35} color={COLORS.saffronSoft} />
          </>
        )}
        <World onStage={onStage} pointer={pointer} night={night} />
      </Canvas>
    </div>
  );
}
