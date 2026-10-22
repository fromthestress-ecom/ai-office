import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";
import * as THREE from "three";
import { glowMaterial } from "./env";
import { M } from "./Furniture";
import { ROAD_W } from "./City";

const HALF = ROAD_W / 2;
type Kind = "sedan" | "suv" | "taxi" | "van" | "bus";

const glassM = new THREE.MeshStandardMaterial({ color: "#1a2733", roughness: 0.08, metalness: 0.7 });
const tireM = new THREE.MeshStandardMaterial({ color: "#121316", roughness: 0.9 });
const hubM = new THREE.MeshStandardMaterial({ color: "#c3c8d0", roughness: 0.3, metalness: 0.8 });
const bumperM = new THREE.MeshStandardMaterial({ color: "#23262c", roughness: 0.6 });
const bodyCache = new Map<string, THREE.MeshStandardMaterial>();
const body = (c: string) => { let m = bodyCache.get(c); if (!m) { m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.28, metalness: 0.55 }); bodyCache.set(c, m); } return m; };
const wheelGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.24, 14);
const hubGeo = new THREE.CylinderGeometry(0.17, 0.17, 0.26, 10);

const DIM: Record<Kind, { L: number; W: number; bodyH: number; cabH: number; cabL: number; cabZ: number; y: number; wheelZ: number; speed: [number, number] }> = {
  sedan: { L: 4.4, W: 1.82, bodyH: 0.56, cabH: 0.5, cabL: 2.2, cabZ: -0.25, y: 0.6, wheelZ: 1.4, speed: [8, 12] },
  suv: { L: 4.7, W: 1.95, bodyH: 0.78, cabH: 0.62, cabL: 2.9, cabZ: -0.35, y: 0.72, wheelZ: 1.5, speed: [7, 10] },
  taxi: { L: 4.4, W: 1.82, bodyH: 0.56, cabH: 0.5, cabL: 2.2, cabZ: -0.25, y: 0.6, wheelZ: 1.4, speed: [8, 11] },
  van: { L: 5.2, W: 2.0, bodyH: 1.5, cabH: 0.0, cabL: 0, cabZ: 0, y: 1.1, wheelZ: 1.65, speed: [6, 9] },
  bus: { L: 10.6, W: 2.55, bodyH: 2.55, cabH: 0, cabL: 0, cabZ: 0, y: 1.8, wheelZ: 3.4, speed: [5, 7.5] },
};

function Car({ kind, color }: { kind: Kind; color: string }) {
  const d = DIM[kind], bm = body(color);
  const head = useMemo(() => glowMaterial("#fff6d0", 0.6, 3.2, "#e8e8e0"), []);
  const tail = useMemo(() => glowMaterial("#ff2a2a", 0.7, 2.4, "#661111"), []);
  const sign = useMemo(() => glowMaterial("#fff3b0", 0.8, 2.0, "#f5e88a"), []);
  const wheels: [number, number][] = kind === "bus" ? [[1, 3.3], [-1, 3.3], [1, -3.3], [-1, -3.3]] : [[1, d.wheelZ], [-1, d.wheelZ], [1, -d.wheelZ], [-1, -d.wheelZ]];
  return (
    <group>
      <RoundedBox args={[d.W, d.bodyH, d.L]} radius={kind === "bus" ? 0.18 : 0.14} smoothness={3} position={[0, d.y, 0]} material={bm} castShadow />
      {kind === "bus" && (
        <>
          <mesh position={[0, 1.95, 0]} material={glassM}><boxGeometry args={[d.W + 0.02, 0.95, d.L - 1.2]} /></mesh>
          <mesh position={[0, 2.05, d.L / 2 - 0.02]} material={glassM}><boxGeometry args={[d.W - 0.3, 1.1, 0.06]} /></mesh>
          <mesh position={[0, 3.12, 0]} material={M.white}><boxGeometry args={[d.W - 0.1, 0.06, d.L - 0.4]} /></mesh>
        </>
      )}
      {kind === "van" && (
        <>
          <mesh position={[0, 1.5, d.L / 2 - 0.55]} material={glassM}><boxGeometry args={[d.W - 0.1, 0.55, 0.5]} /></mesh>
          <mesh position={[0, 1.4, -0.4]} material={M.white}><boxGeometry args={[d.W + 0.01, 0.1, 3.6]} /></mesh>
        </>
      )}
      {d.cabH > 0 && (
        <>
          <RoundedBox args={[d.W - 0.18, d.cabH, d.cabL]} radius={0.16} smoothness={3} position={[0, d.y + d.bodyH / 2 + d.cabH / 2 - 0.04, d.cabZ]} material={glassM} />
          <RoundedBox args={[d.W - 0.22, 0.07, d.cabL - 0.35]} radius={0.03} smoothness={2} position={[0, d.y + d.bodyH / 2 + d.cabH - 0.02, d.cabZ]} material={bm} castShadow />
        </>
      )}
      {kind === "taxi" && <mesh position={[0, d.y + d.bodyH / 2 + d.cabH + 0.13, d.cabZ]} material={sign}><boxGeometry args={[0.5, 0.16, 0.22]} /></mesh>}
      {([-1, 1] as const).map((sx) => (
        <group key={sx}>
          <mesh position={[sx * (d.W / 2 - 0.3), d.y + 0.05, d.L / 2 + 0.01]} material={head}><boxGeometry args={[0.4, 0.14, 0.06]} /></mesh>
          <mesh position={[sx * (d.W / 2 - 0.3), d.y + 0.05, -d.L / 2 - 0.01]} material={tail}><boxGeometry args={[0.4, 0.14, 0.06]} /></mesh>
        </group>
      ))}
      <mesh position={[0, 0.34, d.L / 2 - 0.02]} material={bumperM}><boxGeometry args={[d.W - 0.02, 0.2, 0.14]} /></mesh>
      <mesh position={[0, 0.34, -d.L / 2 + 0.02]} material={bumperM}><boxGeometry args={[d.W - 0.02, 0.2, 0.14]} /></mesh>
      {wheels.map(([sx, z], i) => (
        <group key={i} position={[sx * (d.W / 2 - 0.08), 0.34, z]} rotation-z={Math.PI / 2}>
          <mesh geometry={wheelGeo} material={tireM} castShadow />
          <mesh geometry={hubGeo} material={hubM} position={[0, sx * 0.02, 0]} />
        </group>
      ))}
    </group>
  );
}

// ---- đèn giao thông ----
const CYCLE = 22;
type Sig = "green" | "yellow" | "red";
const signal = (axis: "x" | "z", t: number): Sig => {
  const c = t % CYCLE, a = axis === "x" ? c : (c + 11) % CYCLE;
  return a < 8 ? "green" : a < 9.5 ? "yellow" : "red";
};

const lamp = (c: string) => new THREE.MeshStandardMaterial({ color: "#222", emissive: c, emissiveIntensity: 0.05, roughness: 0.4 });
const LIGHTS = { x: { red: lamp("#ff2a2a"), yellow: lamp("#ffb020"), green: lamp("#22e06a") }, z: { red: lamp("#ff2a2a"), yellow: lamp("#ffb020"), green: lamp("#22e06a") } };

function SignalHead({ p, rot, axis }: { p: [number, number]; rot: number; axis: "x" | "z" }) {
  const L = LIGHTS[axis];
  return (
    <group position={[p[0], 0, p[1]]} rotation-y={rot}>
      <mesh position={[0, 2.2, 0]} material={M.dark}><cylinderGeometry args={[0.07, 0.09, 4.4, 6]} /></mesh>
      <mesh position={[0, 4.55, 0.06]} material={M.black}><boxGeometry args={[0.38, 1.05, 0.3]} /></mesh>
      <mesh position={[0, 4.88, 0.22]} material={L.red}><sphereGeometry args={[0.12, 10, 8]} /></mesh>
      <mesh position={[0, 4.55, 0.22]} material={L.yellow}><sphereGeometry args={[0.12, 10, 8]} /></mesh>
      <mesh position={[0, 4.22, 0.22]} material={L.green}><sphereGeometry args={[0.12, 10, 8]} /></mesh>
    </group>
  );
}

const ROADS_X = [-34, 34], ROADS_Z = [-30, 30];

interface CarSt { g: THREE.Group | null; s: number; v: number; vmax: number; len: number }
interface Lane { axis: "x" | "z"; dir: 1 | -1; fixed: number; lights: number[]; cars: CarSt[]; defs: { kind: Kind; color: string }[] }

const COLORS = ["#d8dde5", "#1f2530", "#c0392b", "#2f6fb5", "#e8e8ea", "#6b7280", "#2f8f6a", "#e2a22d", "#8e44ad", "#f0f0f0"];

export function Traffic() {
  const lanes = useMemo<Lane[]>(() => {
    let seed = 7;
    const r = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
    const out: Lane[] = [];
    const mk = (axis: "x" | "z", dir: 1 | -1, fixed: number, lights: number[]) => {
      const n = 4;
      const defs = Array.from({ length: n }, (_, i): { kind: Kind; color: string } => {
        const k = r(); const kind: Kind = k < 0.4 ? "sedan" : k < 0.62 ? "suv" : k < 0.75 ? "taxi" : k < 0.88 ? "van" : "bus";
        return { kind, color: kind === "taxi" ? "#f2c230" : kind === "bus" ? (i % 2 ? "#2b7fd1" : "#e2574c") : COLORS[Math.floor(r() * COLORS.length)]! };
      });
      const cars = defs.map((d, i) => ({ g: null, s: (-120 + (i * 240) / n + r() * 20) * dir, v: 0, vmax: DIM[d.kind].speed[0] + r() * (DIM[d.kind].speed[1] - DIM[d.kind].speed[0]), len: DIM[d.kind].L }));
      out.push({ axis, dir, fixed, lights, cars, defs });
    };
    for (const z of ROADS_Z) { mk("x", 1, z + 2.3, ROADS_X); mk("x", -1, z - 2.3, ROADS_X); }
    for (const x of ROADS_X) { mk("z", 1, x - 2.3, ROADS_Z); mk("z", -1, x + 2.3, ROADS_Z); }
    return out;
  }, []);

  const refs = useRef<(THREE.Group | null)[][]>(lanes.map((l) => l.defs.map(() => null)));

  useFrame(({ clock }, rawDt) => {
    const dt = Math.min(rawDt, 0.05), t = clock.elapsedTime;
    for (const [axis, mats] of Object.entries(LIGHTS) as ["x" | "z", typeof LIGHTS.x][]) {
      const sg = signal(axis, t);
      mats.red.emissiveIntensity = sg === "red" ? 3 : 0.05; mats.yellow.emissiveIntensity = sg === "yellow" ? 3 : 0.05; mats.green.emissiveIntensity = sg === "green" ? 3 : 0.05;
    }
    lanes.forEach((lane, li) => {
      const sg = signal(lane.axis, t), dir = lane.dir;
      const order = lane.cars.map((_, i) => i).sort((a, b) => lane.cars[b]!.s * dir - lane.cars[a]!.s * dir); // đầu đoàn trước
      order.forEach((ci, rank) => {
        const c = lane.cars[ci]!;
        let vt = c.vmax;
        if (rank > 0) {
          const lead = lane.cars[order[rank - 1]!]!;
          const gap = (lead.s - dir * lead.len / 2 - (c.s + dir * c.len / 2)) * dir;
          vt = Math.min(vt, c.vmax * THREE.MathUtils.clamp((gap - 2.5) / 9, 0, 1));
        }
        for (const lc of lane.lights) {
          const line = lc - dir * (HALF + 1.6);
          const dist = (line - (c.s + dir * c.len / 2)) * dir;
          if (dist < -0.3 || dist > 40) continue;
          const brake = (c.v * c.v) / (2 * 5) + 1.5;
          const mustStop = sg === "red" || (sg === "yellow" && dist > brake);
          if (mustStop) vt = Math.min(vt, c.vmax * THREE.MathUtils.clamp((dist - 0.4) / 9, 0, 1));
        }
        c.v += THREE.MathUtils.clamp(vt - c.v, -9 * dt, 2.2 * dt);
        c.s += c.v * dt * dir;
        if (c.s * dir > 150) { c.s = -150 * dir; c.v = c.vmax * 0.5; }
        const g = refs.current[li]![ci];
        if (g) {
          if (lane.axis === "x") { g.position.set(c.s, 0.02, lane.fixed); g.rotation.y = dir > 0 ? Math.PI / 2 : -Math.PI / 2; }
          else { g.position.set(lane.fixed, 0.02, c.s); g.rotation.y = dir > 0 ? 0 : Math.PI; }
        }
      });
    });
  });

  return (
    <group>
      {lanes.map((lane, li) => lane.defs.map((d, i) => (
        <group key={`${li}-${i}`} ref={(g) => { refs.current[li]![i] = g; }}><Car kind={d.kind} color={d.color} /></group>
      )))}
      {ROADS_X.flatMap((x) => ROADS_Z.map((z) => (
        <group key={`${x}_${z}`}>
          <SignalHead p={[x - HALF - 1.0, z + HALF + 0.9]} rot={-Math.PI / 2} axis="x" />
          <SignalHead p={[x + HALF + 1.0, z - HALF - 0.9]} rot={Math.PI / 2} axis="x" />
          <SignalHead p={[x - HALF - 0.9, z - HALF - 1.0]} rot={Math.PI} axis="z" />
          <SignalHead p={[x + HALF + 0.9, z + HALF + 1.0]} rot={0} axis="z" />
        </group>
      )))}
    </group>
  );
}
