import { useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { asphalt, concrete, facade, grass, intersection, laneMarks, roofTex, type FacadeKind } from "./textures";
import { env, glowMaterial, registerGlow } from "./env";
import { Human, type HumanHandle, type Look } from "./Human";
import { Box, M } from "./Furniture";

export const ROAD_W = 9;
export const X_LINES = [-106, -70, -34, 34, 70, 106];
export const Z_LINES = [-102, -66, -30, 30, 66, 102];
const HALF = ROAD_W / 2;

function rng(seed: number) { return () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296; }
function tiled(tex: THREE.Texture, rx: number, ry: number) { const t = tex.clone(); t.repeat.set(rx, ry); t.needsUpdate = true; return t; }

/** Vật liệu mặt tiền cho một toà nhà: 4 mặt (lặp theo kích thước thật), mái, đáy. */
function buildingMaterials(kind: FacadeKind, w: number, d: number, h: number, seed: number): THREE.Material[] {
  const { map, emissive } = facade(kind), off = rng(seed)();
  const face = (len: number) => {
    const m = tiled(map, len / 24, h / 28.8), e = tiled(emissive, len / 24, h / 28.8);
    m.offset.set(off, 0); e.offset.set(off, 0);
    const mat = new THREE.MeshStandardMaterial({
      map: m, emissiveMap: e, emissive: new THREE.Color("#ffffff"), emissiveIntensity: 0,
      roughness: kind === "glass" ? 0.25 : 0.8, metalness: kind === "glass" ? 0.45 : 0.05,
    });
    registerGlow(mat, 0, 1.15);
    return mat;
  };
  const sideX = face(d), sideZ = face(w);
  const roof = new THREE.MeshStandardMaterial({ map: tiled(roofTex(), w / 6, d / 6), roughness: 0.9 });
  return [sideX, sideX, roof, roof, sideZ, sideZ];
}

function Tower({ x, z, w, d, h, kind, seed, detail }: { x: number; z: number; w: number; d: number; h: number; kind: FacadeKind; seed: number; detail: boolean }) {
  const mats = useMemo(() => buildingMaterials(kind, w, d, h, seed), [kind, w, d, h, seed]);
  const tier = useMemo(() => {
    const r = rng(seed * 3 + 1);
    return r() > 0.55 ? { w: w * (0.55 + r() * 0.25), d: d * (0.55 + r() * 0.25), h: 4 + r() * Math.min(18, h * 0.4) } : undefined;
  }, [seed, w, d, h]);
  const tierMats = useMemo(() => (tier ? buildingMaterials(kind, tier.w, tier.d, tier.h, seed + 9) : undefined), [tier, kind, seed]);
  const props = useMemo(() => {
    const r = rng(seed * 7 + 5);
    return Array.from({ length: detail ? 2 + Math.floor(r() * 3) : 0 }, () => ({ x: (r() - 0.5) * w * 0.6, z: (r() - 0.5) * d * 0.6, s: 1 + r() * 1.6, tank: r() > 0.7 }));
  }, [seed, w, d, detail]);
  const top = h + (tier?.h ?? 0);
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, h / 2, 0]} material={mats} castShadow receiveShadow><boxGeometry args={[w, h, d]} /></mesh>
      {tier && <mesh position={[0, h + tier.h / 2, 0]} material={tierMats} castShadow><boxGeometry args={[tier.w, tier.h, tier.d]} /></mesh>}
      {props.map((p, i) => p.tank
        ? <mesh key={i} position={[p.x, top + 1.3, p.z]} material={M.steel}><cylinderGeometry args={[0.9, 0.9, 2.2, 10]} /></mesh>
        : <mesh key={i} position={[p.x, top + 0.5 * p.s, p.z]} material={M.grey}><boxGeometry args={[1.6 * p.s, p.s, 1.4 * p.s]} /></mesh>)}
      {detail && h > 30 && <mesh position={[0, top + 3, 0]} material={M.steel}><cylinderGeometry args={[0.06, 0.1, 6, 6]} /></mesh>}
    </group>
  );
}

interface Lot { x: number; z: number; w: number; d: number; h: number; kind: FacadeKind; seed: number }
interface Cell { x0: number; x1: number; z0: number; z1: number; park: boolean; lots: Lot[] }

function buildCells(): Cell[] {
  const cells: Cell[] = [];
  for (let i = 0; i < X_LINES.length - 1; i++) for (let j = 0; j < Z_LINES.length - 1; j++) {
    const x0 = X_LINES[i]! + HALF, x1 = X_LINES[i + 1]! - HALF, z0 = Z_LINES[j]! + HALF, z1 = Z_LINES[j + 1]! - HALF;
    const center = i === 2 && j === 2;
    const r = rng(i * 31 + j * 17 + 5);
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, dist = Math.hypot(cx, cz);
    const cell: Cell = { x0, x1, z0, z1, park: !center && r() > 0.86, lots: [] };
    if (!center && !cell.park) {
      const inset = 3.2, nx = x1 - x0 > 30 ? 2 : 1, nz = z1 - z0 > 30 ? 2 : 1;
      const lw = (x1 - x0 - 2 * inset) / nx, ld = (z1 - z0 - 2 * inset) / nz;
      for (let a = 0; a < nx; a++) for (let b = 0; b < nz; b++) {
        const w = lw * (0.78 + r() * 0.2), d = ld * (0.78 + r() * 0.2);
        const near = dist < 75 ? 0.55 : 1;
        cell.lots.push({
          x: x0 + inset + lw * (a + 0.5), z: z0 + inset + ld * (b + 0.5), w, d,
          h: (9 + r() * 38 + (dist > 100 ? 14 : 0)) * near, seed: i * 1000 + j * 100 + a * 10 + b,
          kind: (["glass", "stone", "brick"] as const)[Math.floor(r() * 3)]!,
        });
      }
    }
    cells.push(cell);
  }
  return cells;
}

function Roads() {
  const lane = useMemo(() => tiled(laneMarks(), 240 / 9, 1), []);
  const laneV = useMemo(() => tiled(laneMarks(), 240 / 9, 1), []);
  const xing = useMemo(() => intersection(), []);
  return (
    <group>
      {Z_LINES.map((z) => (
        <mesh key={"h" + z} position={[0, 0.02, z]} rotation-x={-Math.PI / 2} receiveShadow><planeGeometry args={[240, ROAD_W]} /><meshStandardMaterial map={lane} roughness={0.9} /></mesh>
      ))}
      {X_LINES.map((x) => (
        <mesh key={"v" + x} position={[x, 0.021, 0]} rotation-x={-Math.PI / 2} rotation-z={Math.PI / 2} receiveShadow><planeGeometry args={[240, ROAD_W]} /><meshStandardMaterial map={laneV} roughness={0.9} /></mesh>
      ))}
      {X_LINES.flatMap((x) => Z_LINES.map((z) => (
        <mesh key={`i${x}_${z}`} position={[x, 0.03, z]} rotation-x={-Math.PI / 2}><planeGeometry args={[ROAD_W, ROAD_W]} /><meshStandardMaterial map={xing} roughness={0.9} /></mesh>
      )))}
    </group>
  );
}

const TRUNK = new THREE.CylinderGeometry(0.14, 0.2, 2.2, 6);
const CROWN = new THREE.IcosahedronGeometry(1, 1);
const POLE = new THREE.CylinderGeometry(0.07, 0.1, 6.5, 6);

/** Cây + đèn đường dùng InstancedMesh (hàng trăm vật thể chỉ vài draw call). */
function Greenery({ trees, lamps }: { trees: { x: number; z: number; s: number; hue: number }[]; lamps: { x: number; z: number; rot: number }[] }) {
  const trunkRef = useRef<THREE.InstancedMesh>(null!), crownRef = useRef<THREE.InstancedMesh>(null!), poleRef = useRef<THREE.InstancedMesh>(null!), headRef = useRef<THREE.InstancedMesh>(null!), armRef = useRef<THREE.InstancedMesh>(null!);
  const headMat = useMemo(() => glowMaterial("#ffe9b8", 0.2, 3.2, "#eee"), []);
  useLayoutEffect(() => {
    const o = new THREE.Object3D(), c = new THREE.Color();
    trees.forEach((t, i) => {
      o.position.set(t.x, 1.1 * t.s, t.z); o.scale.set(t.s, t.s, t.s); o.rotation.set(0, 0, 0); o.updateMatrix(); trunkRef.current.setMatrixAt(i, o.matrix);
      o.position.set(t.x, 3.1 * t.s, t.z); o.scale.set(1.7 * t.s, 1.5 * t.s, 1.7 * t.s); o.updateMatrix(); crownRef.current.setMatrixAt(i, o.matrix);
      crownRef.current.setColorAt(i, c.setHSL(0.27 + t.hue * 0.07, 0.45, 0.28 + t.hue * 0.12));
    });
    trunkRef.current.instanceMatrix.needsUpdate = true; crownRef.current.instanceMatrix.needsUpdate = true;
    if (crownRef.current.instanceColor) crownRef.current.instanceColor.needsUpdate = true;
    lamps.forEach((l, i) => {
      o.rotation.set(0, l.rot, 0); o.scale.set(1, 1, 1);
      o.position.set(l.x, 3.25, l.z); o.updateMatrix(); poleRef.current.setMatrixAt(i, o.matrix);
      const ax = Math.sin(l.rot) * 0.9, az = Math.cos(l.rot) * 0.9;
      o.position.set(l.x + ax * 0.5, 6.4, l.z + az * 0.5); o.updateMatrix(); armRef.current.setMatrixAt(i, o.matrix);
      o.position.set(l.x + ax, 6.3, l.z + az); o.updateMatrix(); headRef.current.setMatrixAt(i, o.matrix);
    });
    [poleRef, headRef, armRef].forEach((r) => (r.current.instanceMatrix.needsUpdate = true));
  }, [trees, lamps]);
  return (
    <group>
      <instancedMesh ref={trunkRef} args={[TRUNK, M.walnut, trees.length]} castShadow />
      <instancedMesh ref={crownRef} args={[CROWN, new THREE.MeshStandardMaterial({ roughness: 0.85, flatShading: true }), trees.length]} castShadow />
      <instancedMesh ref={poleRef} args={[POLE, M.dark, lamps.length]} />
      <instancedMesh ref={armRef} args={[new THREE.BoxGeometry(0.08, 0.08, 1.0), M.dark, lamps.length]} />
      <instancedMesh ref={headRef} args={[new THREE.BoxGeometry(0.5, 0.12, 0.8), headMat, lamps.length]} />
    </group>
  );
}

const LOOKS: Look[] = [
  { skin: "#f1c9a5", hair: "#2a1d18", hairStyle: "long", shirt: "#d9534f", pants: "#2c3140", female: true },
  { skin: "#e0ac82", hair: "#1c1a1a", hairStyle: "short", shirt: "#3b82a0", pants: "#33384a", blazer: "#3d4452" },
  { skin: "#8d5a3b", hair: "#101010", hairStyle: "curly", shirt: "#f2c14e", pants: "#22252e", female: true },
  { skin: "#f6d7bd", hair: "#caa04a", hairStyle: "bun", shirt: "#7bb274", pants: "#3a4152", female: true },
  { skin: "#c68e66", hair: "#171717", hairStyle: "cap", shirt: "#ececec", pants: "#2b3a55", hoodie: true },
  { skin: "#e0ac82", hair: "#3b2a1e", hairStyle: "side", shirt: "#8b63b8", pants: "#2b2f3a", glasses: true },
];

/** Người đi bộ trên vỉa hè: đi theo vòng khép kín. */
function Pedestrian({ path, speed, offset, look, scale }: { path: [number, number][]; speed: number; offset: number; look: Look; scale: number }) {
  const g = useRef<THREE.Group>(null!), h = useRef<HumanHandle>(null!);
  const lens = useMemo(() => {
    const out: number[] = []; let total = 0;
    path.forEach((p, i) => { const q = path[(i + 1) % path.length]!; const l = Math.hypot(q[0] - p[0], q[1] - p[1]); out.push(l); total += l; });
    return { out, total };
  }, [path]);
  const s = useRef(offset * lens.total);
  const lk = useMemo(() => ({ ...look, scale }), [look, scale]);
  useFrame((_, dt) => {
    s.current = (s.current + speed * Math.min(dt, 0.05)) % lens.total;
    let d = s.current, i = 0;
    while (d > lens.out[i]!) { d -= lens.out[i]!; i = (i + 1) % path.length; }
    const a = path[i]!, b = path[(i + 1) % path.length]!, t = d / lens.out[i]!;
    g.current.position.set(a[0] + (b[0] - a[0]) * t, 0.0, a[1] + (b[1] - a[1]) * t);
    g.current.rotation.y = Math.atan2(b[0] - a[0], b[1] - a[1]);
    h.current?.set("walk", speed / 1.4);
  });
  return <group ref={g}><Human ref={h} look={lk} /></group>;
}

function Pedestrians() {
  const people = useMemo(() => {
    const r = rng(99);
    const outer: [number, number][] = [[-28, -24], [28, -24], [28, 24], [-28, 24]];
    const inner: [number, number][] = [[-20, -14], [20, -14], [20, 19], [-20, 19]];
    const outerRev = [...outer].reverse(), innerRev = [...inner].reverse();
    return Array.from({ length: 16 }, (_, i) => ({
      path: i % 4 === 0 ? outerRev : i % 4 === 1 ? outer : i % 4 === 2 ? inner : innerRev,
      speed: 1.0 + r() * 0.6, offset: r(), look: LOOKS[i % LOOKS.length]!, scale: 0.84 + r() * 0.14,
    }));
  }, []);
  return <group>{people.map((p, i) => <Pedestrian key={i} {...p} />)}</group>;
}

function Fountain({ p }: { p: [number, number, number] }) {
  const N = 28, ref = useRef<THREE.InstancedMesh>(null!);
  const o = useMemo(() => new THREE.Object3D(), []);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    for (let i = 0; i < N; i++) {
      const ph = (t * 0.9 + i / N) % 1, a = (i / N) * Math.PI * 2 * 3, r = 0.2 + ph * 1.5;
      o.position.set(Math.cos(a) * r, 0.9 + 2.2 * ph * (1 - ph) * 2.2, Math.sin(a) * r);
      o.scale.setScalar(0.07 * (1 - ph * 0.4)); o.updateMatrix(); ref.current.setMatrixAt(i, o.matrix);
    }
    ref.current.instanceMatrix.needsUpdate = true;
  });
  return (
    <group position={p}>
      <mesh position={[0, 0.3, 0]} receiveShadow castShadow><cylinderGeometry args={[2.6, 2.7, 0.6, 36]} /><meshStandardMaterial color="#c9ccd0" roughness={0.8} /></mesh>
      <mesh position={[0, 0.56, 0]}><cylinderGeometry args={[2.35, 2.35, 0.06, 36]} /><meshStandardMaterial color="#4aa6d8" roughness={0.1} metalness={0.2} transparent opacity={0.85} /></mesh>
      <mesh position={[0, 0.8, 0]} castShadow><cylinderGeometry args={[0.18, 0.3, 0.9, 12]} /><meshStandardMaterial color="#b8bcc2" /></mesh>
      <instancedMesh ref={ref} args={[undefined, undefined, N]}><sphereGeometry args={[1, 6, 5]} /><meshStandardMaterial color="#cfeaff" transparent opacity={0.8} roughness={0.1} /></instancedMesh>
    </group>
  );
}

function Bench({ p, rot = 0 }: { p: [number, number, number]; rot?: number }) {
  return (
    <group position={p} rotation-y={rot}>
      <Box p={[0, 0.45, 0]} s={[1.6, 0.07, 0.5]} m={M.oak} />
      <Box p={[0, 0.8, -0.22]} s={[1.6, 0.4, 0.06]} m={M.oak} rot={[-0.15, 0, 0]} />
      <Box p={[-0.7, 0.22, 0]} s={[0.07, 0.44, 0.45]} m={M.dark} /><Box p={[0.7, 0.22, 0]} s={[0.07, 0.44, 0.45]} m={M.dark} />
    </group>
  );
}

function Clouds() {
  const g = useRef<THREE.Group>(null!);
  const clouds = useMemo(() => {
    const r = rng(5);
    return Array.from({ length: 9 }, () => ({ x: (r() - 0.5) * 500, y: 70 + r() * 40, z: (r() - 0.5) * 400, s: 1 + r() * 1.5, puffs: Array.from({ length: 5 }, () => [(r() - 0.5) * 30, (r() - 0.5) * 3, (r() - 0.5) * 12, 8 + r() * 8] as const) }));
  }, []);
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.9, fog: false }), []);
  useFrame((_, dt) => {
    g.current.children.forEach((c, i) => { c.position.x += dt * (1.2 + i * 0.1); if (c.position.x > 280) c.position.x = -280; });
    mat.color.setScalar(1 - 0.82 * env.night);
  });
  return (
    <group ref={g}>
      {clouds.map((c, i) => (
        <group key={i} position={[c.x, c.y, c.z]} scale={c.s}>
          {c.puffs.map((p, k) => <mesh key={k} position={[p[0], p[1], p[2]]} scale={[p[3], p[3] * 0.4, p[3] * 0.7]} material={mat}><sphereGeometry args={[1, 10, 8]} /></mesh>)}
        </group>
      ))}
    </group>
  );
}

export function City() {
  const cells = useMemo(buildCells, []);
  const conc = useMemo(() => concrete(), []);
  const plazaTex = useMemo(() => tiled(concrete("#d7d9db"), 30, 26), []);
  const grassTex = useMemo(() => grass(), []);
  const { trees, lamps } = useMemo(() => {
    const r = rng(42);
    const trees: { x: number; z: number; s: number; hue: number }[] = [];
    const lamps: { x: number; z: number; rot: number }[] = [];
    const add = (x: number, z: number, s = 0.85 + r() * 0.5) => trees.push({ x, z, s, hue: r() });
    // quảng trường trước toà nhà
    for (const [x, z] of [[-26, -21], [26, -21], [-26, 21], [26, 21], [-26, 0], [26, 0], [-18, -16], [18, -16], [-14, 21.5], [14, 21.5], [-22, 8], [22, 8], [-22, -8], [22, -8], [0, -16], [-6, -22], [6, -22]] as const) add(x, z);
    for (let x = -24; x <= 24; x += 6) { add(x, 25.3, 0.9); add(x, -25.3 - 0, 0.9); }
    cells.forEach((c, ci) => {
      const cx = (c.x0 + c.x1) / 2, cz = (c.z0 + c.z1) / 2;
      if (c.park) for (let i = 0; i < 26; i++) add(c.x0 + 2 + r() * (c.x1 - c.x0 - 4), c.z0 + 2 + r() * (c.z1 - c.z0 - 4), 1 + r() * 0.7);
      else if (Math.abs(cx) < 140 && Math.abs(cz) < 140 && ci !== 12) for (let x = c.x0 + 2; x < c.x1; x += 9) { add(x, c.z0 + 1.2); add(x, c.z1 - 1.2); }
    });
    // đèn đường dọc 4 trục chính + quanh quảng trường
    for (let x = -100; x <= 100; x += 20) for (const z of [-30, 30]) for (const sd of [-1, 1]) lamps.push({ x, z: z + sd * (HALF + 0.8), rot: sd > 0 ? Math.PI : 0 });
    for (let z = -90; z <= 90; z += 20) for (const x of [-34, 34]) for (const sd of [-1, 1]) lamps.push({ x: x + sd * (HALF + 0.8), z, rot: sd > 0 ? -Math.PI / 2 : Math.PI / 2 });
    for (const [x, z] of [[-20, -14], [20, -14], [-20, 19], [20, 19], [0, -14], [0, 19], [-20, 3], [20, 3]] as const) lamps.push({ x, z, rot: Math.PI / 2 });
    return { trees, lamps };
  }, [cells]);

  // toà nhà đường chân trời (hộp đơn giản, mờ trong sương)
  const skyline = useMemo(() => {
    const r = rng(8);
    return Array.from({ length: 70 }, (_, i) => {
      const a = (i / 70) * Math.PI * 2, rad = 200 + r() * 70, w = 12 + r() * 20;
      return { x: Math.cos(a) * rad, z: Math.sin(a) * rad, w, h: 30 + r() * 90, c: new THREE.Color().setHSL(0.6, 0.15, 0.55 + r() * 0.15) };
    });
  }, []);

  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.06, 0]} receiveShadow><planeGeometry args={[900, 900]} /><meshStandardMaterial color="#6f7479" roughness={1} /></mesh>
      <Roads />
      {cells.map((c, i) => {
        const w = c.x1 - c.x0, d = c.z1 - c.z0, cx = (c.x0 + c.x1) / 2, cz = (c.z0 + c.z1) / 2;
        const center = i === 12;
        return (
          <group key={i}>
            <mesh position={[cx, center ? -0.09 : 0.07, cz]} receiveShadow><boxGeometry args={[w, 0.14, d]} /><meshStandardMaterial map={center ? plazaTex : tiled(conc, w / 5, d / 5)} roughness={0.9} /></mesh>
            {c.park && <mesh position={[cx, 0.15, cz]} rotation-x={-Math.PI / 2} receiveShadow><planeGeometry args={[w - 5, d - 5]} /><meshStandardMaterial map={tiled(grassTex, (w - 5) / 6, (d - 5) / 6)} roughness={1} /></mesh>}
            {c.lots.map((l) => <Tower key={l.seed} {...l} detail={Math.hypot(l.x, l.z) < 110} />)}
          </group>
        );
      })}
      {/* bãi cỏ + lối đi trong quảng trường */}
      <mesh position={[-22.5, 0.0, 0]} rotation-x={-Math.PI / 2} receiveShadow><planeGeometry args={[9, 44]} /><meshStandardMaterial map={tiled(grassTex, 2, 8)} roughness={1} /></mesh>
      <mesh position={[22.5, 0.0, 0]} rotation-x={-Math.PI / 2} receiveShadow><planeGeometry args={[9, 44]} /><meshStandardMaterial map={tiled(grassTex, 2, 8)} roughness={1} /></mesh>
      <mesh position={[-9, 0.01, 16]} rotation-x={-Math.PI / 2} receiveShadow><planeGeometry args={[3, 11]} /><meshStandardMaterial color="#e8dcc5" roughness={0.9} /></mesh>
      <Fountain p={[0, -0.02, 16]} />
      {[[-5, -0.02, 19.6, 0], [5, -0.02, 19.6, 0], [-16, -0.02, 8, Math.PI / 2], [16, -0.02, 8, -Math.PI / 2], [-16, -0.02, -8, Math.PI / 2], [16, -0.02, -8, -Math.PI / 2]].map(([x, y, z, r], i) => <Bench key={i} p={[x!, y!, z!]} rot={r} />)}
      <Greenery trees={trees} lamps={lamps} />
      <Pedestrians />
      <Clouds />
      {skyline.map((b, i) => (
        <mesh key={i} position={[b.x, b.h / 2, b.z]}><boxGeometry args={[b.w, b.h, b.w]} /><meshStandardMaterial color={b.c} roughness={1} /></mesh>
      ))}
    </group>
  );
}
