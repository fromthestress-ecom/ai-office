import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";
import * as THREE from "three";
import type { RoleId } from "@ai-office/shared";
import { useOffice } from "../store";
import { bookshelfTex, logoTex, posterTex, rugTex, screenTex, serverTex, whiteboardTex, woodFloor, type ScreenKind } from "./textures";
import { glowMaterial } from "./env";

type V3 = [number, number, number];
const std = (color: string, rough = 0.7, metal = 0) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
export const M = {
  white: std("#f2f3f5", 0.5), offwhite: std("#e7e9ee", 0.6), black: std("#1b1d22", 0.5), dark: std("#2b2f38", 0.5), grey: std("#8e95a1", 0.5),
  metal: std("#b9bfc9", 0.3, 0.8), steel: std("#d6dae0", 0.25, 0.9), wood: std("#a97a50", 0.65), walnut: std("#6f4b32", 0.6), oak: std("#d3b48b", 0.6),
  glass: new THREE.MeshPhysicalMaterial({ color: "#bfe4ff", transparent: true, opacity: 0.16, roughness: 0.05, metalness: 0.1, side: THREE.DoubleSide, depthWrite: false }),
  pot: std("#c8c2b8", 0.8), soil: std("#3a2c22", 1), leaf: std("#3f8f4f", 0.6), leaf2: std("#5aa45a", 0.6), fabric: std("#44506b", 0.95),
  rubber: std("#101114", 0.9),
};

interface BoxProps { p?: V3; s: V3; m?: THREE.Material; rot?: V3; cast?: boolean; recv?: boolean }
export function Box({ p = [0, 0, 0], s, m = M.white, rot, cast = true, recv = true }: BoxProps) {
  return <mesh position={p} rotation={rot} material={m} castShadow={cast} receiveShadow={recv}><boxGeometry args={s} /></mesh>;
}
const Cyl = ({ p = [0, 0, 0], r, h, m = M.metal, rt, seg = 16, rot }: { p?: V3; r: number; h: number; m?: THREE.Material; rt?: number; seg?: number; rot?: V3 }) => (
  <mesh position={p} rotation={rot} material={m} castShadow><cylinderGeometry args={[rt ?? r, r, h, seg]} /></mesh>
);

/** Ghế xoay văn phòng. Mặt trước hướng +Z, lưng ở -Z. */
export function Chair({ color = "#3b4a66", swivel = 0 }: { color?: string; swivel?: number }) {
  const fab = useMemo(() => std(color, 0.9), [color]);
  const legs = [0, 1, 2, 3, 4].map((i) => (i / 5) * Math.PI * 2);
  return (
    <group rotation-y={swivel}>
      <Cyl p={[0, 0.2, 0]} r={0.03} h={0.3} m={M.dark} />
      <Cyl p={[0, 0.36, 0]} r={0.05} h={0.08} m={M.dark} />
      {legs.map((a, i) => (
        <group key={i} rotation-y={a}>
          <Box p={[0.15, 0.07, 0]} s={[0.3, 0.025, 0.045]} m={M.dark} />
          <Cyl p={[0.29, 0.035, 0]} r={0.032} h={0.05} m={M.rubber} rot={[0, 0, Math.PI / 2]} seg={8} />
        </group>
      ))}
      <RoundedBox args={[0.5, 0.08, 0.48]} radius={0.03} smoothness={3} position={[0, 0.42, 0]} material={fab} castShadow />
      <RoundedBox args={[0.46, 0.5, 0.07]} radius={0.03} smoothness={3} position={[0, 0.74, -0.22]} rotation={[-0.1, 0, 0]} material={fab} castShadow />
      <Box p={[0, 0.5, -0.2]} s={[0.04, 0.2, 0.04]} m={M.dark} />
      {[-1, 1].map((sx) => (
        <group key={sx}>
          <Box p={[sx * 0.27, 0.6, -0.02]} s={[0.04, 0.02, 0.28]} m={M.black} />
          <Box p={[sx * 0.27, 0.51, -0.1]} s={[0.025, 0.18, 0.025]} m={M.dark} />
        </group>
      ))}
    </group>
  );
}

/** Màn hình: nội dung cuộn và sáng lên theo trạng thái của nhân viên. */
function Monitor({ kind, p, rotY = 0, id, w = 0.64 }: { kind: ScreenKind; p: V3; rotY?: number; id: RoleId; w?: number }) {
  const tex = useMemo(() => {
    const t = screenTex(kind).clone();
    t.repeat.set(1, 0.25); t.offset.y = Math.random(); t.needsUpdate = true;
    return t;
  }, [kind]);
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }), [tex]);
  useFrame((_, dt) => {
    const a = useOffice.getState().agents[id];
    const b = a.status === "typing" ? 1 : a.status === "thinking" ? 0.85 : a.status === "talking" ? 0.7 : 0.3;
    mat.color.setScalar(THREE.MathUtils.damp(mat.color.r, b, 6, dt));
    if (a.status === "typing") tex.offset.y = (tex.offset.y + dt * 0.1) % 1;
    else if (a.status === "thinking") tex.offset.y = (tex.offset.y + dt * 0.02) % 1;
  });
  const h = w * 0.58;
  return (
    <group position={p} rotation-y={rotY}>
      <Cyl p={[0, 0.01, 0]} r={0.11} h={0.02} m={M.dark} />
      <Box p={[0, 0.16, -0.02]} s={[0.04, 0.3, 0.025]} m={M.dark} />
      <group position={[0, 0.3 + h / 2, 0]}>
        <Box s={[w + 0.03, h + 0.03, 0.03]} m={M.black} />
        <mesh position={[0, 0, 0.0165]} material={mat}><planeGeometry args={[w, h]} /></mesh>
      </group>
    </group>
  );
}

const MAIN_SCREEN: Record<RoleId, ScreenKind> = {
  coo: "chart", receptionist: "mail", pm: "kanban", ba: "doc", designer: "design",
  tech_lead: "code", frontend: "code", backend: "code", qa: "terminal", devops: "terminal",
};
const SECOND: Partial<Record<RoleId, ScreenKind>> = { designer: "design", tech_lead: "doc", frontend: "design", backend: "terminal", qa: "code", devops: "chart" };

/** Bàn làm việc: mặt bàn, chân, hộc tủ, 1–2 màn hình, bàn phím, chuột, cốc, sổ tay. Ghế đặt riêng ở phía +Z. */
export function Desk({ id, top = "#e9dcc6" }: { id: RoleId; top?: string }) {
  const topMat = useMemo(() => std(top, 0.55), [top]);
  const second = SECOND[id];
  return (
    <group>
      <RoundedBox args={[1.7, 0.045, 0.8]} radius={0.015} smoothness={2} position={[0, 0.74, 0]} material={topMat} castShadow receiveShadow />
      {[-1, 1].map((sx) => <Box key={sx} p={[sx * 0.8, 0.36, 0]} s={[0.035, 0.72, 0.7]} m={M.white} />)}
      <Box p={[0, 0.55, -0.34]} s={[1.56, 0.34, 0.02]} m={M.offwhite} />
      <group position={[0.55, 0, 0.02]}>
        <Box p={[0, 0.44, 0]} s={[0.42, 0.56, 0.62]} m={M.offwhite} />
        {[0.62, 0.45, 0.28].map((y) => (
          <group key={y}><Box p={[0, y - 0.02, 0.312]} s={[0.4, 0.15, 0.01]} m={M.white} /><Box p={[0, y + 0.03, 0.32]} s={[0.14, 0.012, 0.012]} m={M.steel} /></group>
        ))}
      </group>
      <Monitor kind={MAIN_SCREEN[id]} p={[second ? -0.28 : 0, 0.765, -0.22]} rotY={second ? 0.12 : 0} id={id} />
      {second && <Monitor kind={second} p={[0.4, 0.765, -0.24]} rotY={-0.18} id={id} w={0.54} />}
      <Box p={[0, 0.77, 0.16]} s={[0.44, 0.016, 0.15]} m={M.dark} />
      <Box p={[0, 0.779, 0.16]} s={[0.4, 0.004, 0.12]} m={M.grey} />
      <mesh position={[0.33, 0.775, 0.16]} material={M.dark} scale={[1, 0.6, 1.5]}><sphereGeometry args={[0.03, 10, 8]} /></mesh>
      <group position={[-0.68, 0.765, 0.05]}>
        <Cyl p={[0, 0.05, 0]} r={0.04} h={0.1} m={M.white} seg={14} />
        <mesh position={[0.045, 0.05, 0]} rotation={[0, Math.PI / 2, 0]} material={M.white}><torusGeometry args={[0.025, 0.007, 6, 12, Math.PI]} /></mesh>
      </group>
      <Box p={[-0.55, 0.77, 0.24]} s={[0.2, 0.018, 0.27]} rot={[0, 0.25, 0]} m={useMemo(() => std(id === "designer" ? "#ff8fb1" : "#35557f", 0.8), [id])} />
      {id === "designer" && <Box p={[0.62, 0.775, 0.18]} s={[0.26, 0.012, 0.18]} rot={[0, -0.3, 0]} m={M.dark} />}
      {(id === "ba" || id === "qa" || id === "coo") && <DeskLamp p={[-0.72, 0.765, -0.25]} />}
    </group>
  );
}

export function DeskLamp({ p }: { p: V3 }) {
  const lit = useMemo(() => glowMaterial("#fff1c9", 0.1, 1.2, "#f4efe0"), []);
  return (
    <group position={p}>
      <Cyl p={[0, 0.01, 0]} r={0.06} h={0.02} m={M.dark} />
      <Box p={[0, 0.17, 0]} s={[0.012, 0.34, 0.012]} rot={[0.15, 0, 0]} m={M.dark} />
      <mesh position={[0, 0.36, 0.05]} rotation={[0.5, 0, 0]} material={lit}><cylinderGeometry args={[0.04, 0.07, 0.07, 14, 1, true]} /></mesh>
    </group>
  );
}

/** Cây cảnh: chậu + lá hình elip, lay nhẹ theo gió. */
export function Plant({ p = [0, 0, 0] as V3, size = 1, kind = "bush" as "bush" | "tall" }) {
  const g = useRef<THREE.Group>(null!);
  const leaves = useMemo(() => {
    const out: { r: number; a: number; tilt: number; y: number; s: number; mat: THREE.Material }[] = [];
    const n = kind === "tall" ? 16 : 10;
    for (let i = 0; i < n; i++) out.push({ r: 0.05 + (i % 3) * 0.03, a: (i / n) * Math.PI * 2 * 2.3, tilt: 0.5 + (i % 4) * 0.22, y: 0.35 + (kind === "tall" ? (i / n) * 0.9 : (i % 3) * 0.06), s: 0.8 + (i % 5) * 0.13, mat: i % 2 ? M.leaf : M.leaf2 });
    return out;
  }, [kind]);
  useFrame(({ clock }) => { g.current.rotation.z = Math.sin(clock.elapsedTime * 0.9 + p[0]) * 0.012; g.current.rotation.x = Math.cos(clock.elapsedTime * 0.7 + p[2]) * 0.012; });
  return (
    <group position={p} scale={size}>
      <mesh position={[0, 0.17, 0]} material={M.pot} castShadow><cylinderGeometry args={[0.2, 0.14, 0.34, 18]} /></mesh>
      <mesh position={[0, 0.335, 0]} material={M.soil}><cylinderGeometry args={[0.185, 0.185, 0.02, 16]} /></mesh>
      <group ref={g}>
        {leaves.map((l, i) => (
          <group key={i} rotation-y={l.a} position={[0, l.y, 0]}>
            <mesh position={[l.r + 0.12, 0.04, 0]} rotation={[0, 0, -l.tilt * 0.5]} scale={[l.s, 0.1, 0.45 * l.s]} material={l.mat} castShadow>
              <sphereGeometry args={[0.18, 10, 6]} />
            </mesh>
          </group>
        ))}
        {kind === "tall" && <Cyl p={[0, 0.7, 0]} r={0.014} rt={0.01} h={0.7} m={M.walnut} seg={6} />}
      </group>
    </group>
  );
}

export function Sofa({ color = "#4f6d8f", w = 2.2 }: { color?: string; w?: number }) {
  const fab = useMemo(() => std(color, 0.95), [color]);
  const dark = useMemo(() => std(new THREE.Color(color).multiplyScalar(0.75).getStyle(), 0.95), [color]);
  return (
    <group>
      <RoundedBox args={[w, 0.28, 0.9]} radius={0.06} smoothness={3} position={[0, 0.3, 0]} material={dark} castShadow />
      {[-1, 1].map((sx) => <RoundedBox key={sx} args={[0.18, 0.5, 0.9]} radius={0.07} smoothness={3} position={[sx * (w / 2 - 0.09), 0.4, 0]} material={fab} castShadow />)}
      <RoundedBox args={[w - 0.2, 0.55, 0.22]} radius={0.08} smoothness={3} position={[0, 0.62, -0.34]} rotation={[-0.12, 0, 0]} material={fab} castShadow />
      <RoundedBox args={[(w - 0.4) / 2, 0.14, 0.62]} radius={0.06} smoothness={3} position={[-(w - 0.4) / 4, 0.5, 0.06]} material={fab} castShadow />
      <RoundedBox args={[(w - 0.4) / 2, 0.14, 0.62]} radius={0.06} smoothness={3} position={[(w - 0.4) / 4, 0.5, 0.06]} material={fab} castShadow />
      {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z], i) => <Cyl key={i} p={[x! * (w / 2 - 0.1), 0.06, z! * 0.36]} r={0.025} rt={0.018} h={0.12} m={M.walnut} seg={8} />)}
    </group>
  );
}

export function RoundTable({ r = 0.45, h = 0.72, m = M.white }: { r?: number; h?: number; m?: THREE.Material }) {
  return (
    <group>
      <Cyl p={[0, h, 0]} r={r} h={0.04} m={m} seg={28} />
      <Cyl p={[0, h / 2, 0]} r={0.04} h={h} m={M.dark} seg={10} />
      <Cyl p={[0, 0.02, 0]} r={r * 0.55} h={0.03} m={M.dark} seg={20} />
    </group>
  );
}

export function MeetingTable({ chairs = 8 }: { chairs?: number }) {
  const per = chairs / 2;
  return (
    <group>
      <RoundedBox args={[3.4, 0.06, 1.3]} radius={0.03} smoothness={3} position={[0, 0.74, 0]} material={M.walnut} castShadow receiveShadow />
      {[-1, 1].map((sx) => <Box key={sx} p={[sx * 1.4, 0.36, 0]} s={[0.08, 0.72, 0.9]} m={M.dark} />)}
      {Array.from({ length: per }).map((_, i) => {
        const x = -1.3 + (i * 2.6) / Math.max(1, per - 1);
        return [-1, 1].map((sz) => (
          <group key={`${i}${sz}`} position={[x, 0, sz * 0.95]} rotation-y={sz > 0 ? Math.PI : 0}><Chair color="#2f3a4f" /></group>
        ));
      })}
      <Box p={[0, 0.775, 0]} s={[0.5, 0.01, 0.3]} m={M.dark} />
      {[-0.9, 0.9].map((x) => <Cyl key={x} p={[x, 0.8, 0.1]} r={0.03} h={0.08} m={M.white} />)}
    </group>
  );
}

/** Màn hình TV treo/đứng, dùng nội dung texture. */
export function Tv({ kind = "chart" as ScreenKind, w = 1.6 }) {
  const tex = useMemo(() => { const t = screenTex(kind).clone(); t.repeat.set(1, 0.25); t.needsUpdate = true; return t; }, [kind]);
  const mat = useMemo(() => new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }), [tex]);
  useFrame((_, dt) => { tex.offset.y = (tex.offset.y + dt * 0.03) % 1; });
  return (
    <group>
      <Box s={[w + 0.06, w * 0.56 + 0.06, 0.05]} m={M.black} />
      <mesh position={[0, 0, 0.027]} material={mat}><planeGeometry args={[w, w * 0.56]} /></mesh>
    </group>
  );
}

export function Whiteboard({ w = 2.4 }: { w?: number }) {
  const tex = useMemo(() => whiteboardTex(), []);
  return (
    <group>
      <Box s={[w + 0.08, w / 2 + 0.08, 0.04]} m={M.steel} />
      <mesh position={[0, 0, 0.022]}><planeGeometry args={[w, w / 2]} /><meshStandardMaterial map={tex} roughness={0.35} /></mesh>
      <Box p={[0, -w / 4 - 0.06, 0.05]} s={[w * 0.6, 0.025, 0.06]} m={M.steel} />
    </group>
  );
}

export function ServerRack({ seed = 0 }: { seed?: number }) {
  const tex = useMemo(() => serverTex(), []);
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: "#ffffff", emissiveIntensity: 0.8, roughness: 0.5 }), [tex]);
  useFrame(({ clock }) => { mat.emissiveIntensity = 0.55 + 0.4 * Math.abs(Math.sin(clock.elapsedTime * (2.1 + seed * 0.7) + seed)); });
  return (
    <group>
      <Box p={[0, 1.05, 0]} s={[0.62, 2.1, 0.85]} m={M.black} />
      <mesh position={[0, 1.05, 0.431]} material={mat}><planeGeometry args={[0.56, 2.0]} /></mesh>
    </group>
  );
}

export function Bookshelf({ w = 1.6, h = 2.0 }: { w?: number; h?: number }) {
  const tex = useMemo(() => bookshelfTex(), []);
  return (
    <group>
      <Box p={[0, h / 2, 0]} s={[w, h, 0.35]} m={M.oak} />
      <mesh position={[0, h / 2, 0.178]}><planeGeometry args={[w - 0.08, h - 0.08]} /><meshStandardMaterial map={tex} roughness={0.8} /></mesh>
    </group>
  );
}

export function FloorLamp({ p = [0, 0, 0] as V3 }) {
  const lit = useMemo(() => glowMaterial("#ffe2a8", 0.15, 1.6, "#f6efe0"), []);
  return (
    <group position={p}>
      <Cyl p={[0, 0.02, 0]} r={0.14} h={0.03} m={M.dark} seg={16} />
      <Cyl p={[0, 0.8, 0]} r={0.012} h={1.6} m={M.dark} seg={6} />
      <mesh position={[0, 1.65, 0]} material={lit}><cylinderGeometry args={[0.13, 0.19, 0.28, 18, 1, true]} /></mesh>
    </group>
  );
}

export function Poster({ n, p, rotY = 0, w = 0.7 }: { n: number; p: V3; rotY?: number; w?: number }) {
  const tex = useMemo(() => posterTex(n), [n]);
  return (
    <group position={p} rotation-y={rotY}>
      <Box s={[w + 0.06, w * 1.25 + 0.06, 0.03]} m={M.black} />
      <mesh position={[0, 0, 0.017]}><planeGeometry args={[w, w * 1.25]} /><meshStandardMaterial map={tex} roughness={0.6} /></mesh>
    </group>
  );
}

export function Rug({ w, d, c1 = "#8b5e4a", c2 = "#e6d3b0", p = [0, 0.012, 0] as V3 }: { w: number; d: number; c1?: string; c2?: string; p?: V3 }) {
  const tex = useMemo(() => rugTex(c1, c2), [c1, c2]);
  return <mesh position={p} rotation-x={-Math.PI / 2} receiveShadow><planeGeometry args={[w, d]} /><meshStandardMaterial map={tex} roughness={1} /></mesh>;
}

export function ReceptionDesk() {
  const logo = useMemo(() => logoTex(), []);
  return (
    <group>
      <RoundedBox args={[3.4, 1.05, 0.7]} radius={0.04} smoothness={3} position={[0, 0.52, 0]} material={M.walnut} castShadow receiveShadow />
      <Box p={[0, 1.07, -0.02]} s={[3.5, 0.06, 0.82]} m={M.white} />
      <mesh position={[0, 0.55, 0.356]}><planeGeometry args={[2.4, 0.6]} /><meshStandardMaterial map={logo} roughness={0.4} emissiveMap={logo} emissive="#ffffff" emissiveIntensity={0.25} /></mesh>
    </group>
  );
}

/** Quầy bếp/pantry: tủ, máy pha cà phê có hơi nước, tủ lạnh. */
export function Kitchen() {
  const steam = useRef<THREE.Group>(null!);
  const lamp = useMemo(() => glowMaterial("#ff5a4a", 1.2, 1.6, "#331"), []);
  useFrame(({ clock }) => {
    steam.current.children.forEach((c, i) => {
      const t = (clock.elapsedTime * 0.35 + i * 0.33) % 1;
      c.position.y = 0.05 + t * 0.35; c.scale.setScalar(0.6 + t * 1.2);
      ((c as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.35 * (1 - t);
    });
  });
  return (
    <group>
      <Box p={[0, 0.44, 0]} s={[4.4, 0.88, 0.62]} m={M.white} />
      <Box p={[0, 0.9, 0]} s={[4.5, 0.05, 0.7]} m={M.dark} />
      {[-1.8, -0.9, 0, 0.9, 1.8].map((x) => <Box key={x} p={[x, 0.44, 0.316]} s={[0.84, 0.8, 0.01]} m={M.offwhite} />)}
      <Box p={[-0.2, 1.9, -0.15]} s={[4.4, 0.7, 0.35]} m={M.oak} />
      <group position={[0.8, 0.925, 0]}>
        <Box p={[0, 0.18, 0]} s={[0.34, 0.36, 0.32]} m={M.steel} />
        <Box p={[0, 0.2, 0.165]} s={[0.2, 0.1, 0.01]} m={M.black} />
        <mesh position={[0.1, 0.3, 0.17]} material={lamp}><sphereGeometry args={[0.012, 8, 6]} /></mesh>
        <Cyl p={[0, 0.03, 0.12]} r={0.04} h={0.06} m={M.white} />
        <group ref={steam} position={[0, 0.06, 0.12]}>
          {[0, 1, 2].map((i) => <mesh key={i}><sphereGeometry args={[0.025, 8, 6]} /><meshBasicMaterial color="#ffffff" transparent opacity={0.3} depthWrite={false} /></mesh>)}
        </group>
      </group>
      <Box p={[-1.1, 0.93, 0]} s={[0.55, 0.04, 0.4]} m={M.steel} />
      <Cyl p={[-1.1, 1.04, -0.12]} r={0.02} h={0.22} m={M.steel} seg={6} />
      <group position={[2.8, 0, 0]}>
        <Box p={[0, 0.95, 0]} s={[0.8, 1.9, 0.75]} m={M.steel} />
        <Box p={[0, 1.35, 0.381]} s={[0.78, 0.015, 0.01]} m={M.dark} />
        <Box p={[-0.3, 1.1, 0.4]} s={[0.025, 0.5, 0.03]} m={M.dark} />
        <Box p={[-0.3, 1.55, 0.4]} s={[0.025, 0.25, 0.03]} m={M.dark} />
      </group>
    </group>
  );
}

export function Stool({ p = [0, 0, 0] as V3 }) {
  return (
    <group position={p}>
      <Cyl p={[0, 0.66, 0]} r={0.17} h={0.06} m={M.dark} seg={18} />
      <Cyl p={[0, 0.33, 0]} r={0.018} h={0.66} m={M.metal} seg={6} />
      <Cyl p={[0, 0.02, 0]} r={0.15} h={0.02} m={M.metal} seg={14} />
    </group>
  );
}

export function WaterCooler() {
  return (
    <group>
      <Box p={[0, 0.45, 0]} s={[0.3, 0.9, 0.3]} m={M.white} />
      <mesh position={[0, 1.15, 0]}><cylinderGeometry args={[0.13, 0.13, 0.4, 16]} /><meshPhysicalMaterial color="#8cc9ff" transparent opacity={0.55} roughness={0.1} /></mesh>
    </group>
  );
}

/** Vách kính có khung mảnh. */
export function GlassWall({ w, h = 2.6, axis = "x" as "x" | "z", door = false }: { w: number; h?: number; axis?: "x" | "z"; door?: boolean }) {
  return (
    <group rotation-y={axis === "z" ? Math.PI / 2 : 0}>
      <mesh position={[0, h / 2, 0]} material={M.glass}><boxGeometry args={[w, h, 0.03]} /></mesh>
      <Box p={[0, 0.03, 0]} s={[w, 0.06, 0.07]} m={M.dark} />
      <Box p={[0, h, 0]} s={[w, 0.06, 0.07]} m={M.dark} />
      {[-w / 2, w / 2].map((x) => <Box key={x} p={[x, h / 2, 0]} s={[0.06, h, 0.07]} m={M.dark} />)}
      {door && <Box p={[0, 1.0, 0.03]} s={[0.04, 2.0, 0.04]} m={M.dark} />}
    </group>
  );
}

export { woodFloor };
