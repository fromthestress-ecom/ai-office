import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Html, RoundedBox } from "@react-three/drei";
import * as THREE from "three";
import { ROLE_IDS, type RoleId } from "@ai-office/shared";
import { CEO_ROOM, CHAIR_COLOR, DESKS, DESK_TOP, MEET_ROOM, SERVER_ROOM } from "../layout";
import { useOffice } from "../store";
import { useUi } from "../ui";
import { Character } from "./Character";
import { Human, type HumanHandle } from "./Human";
import {
  Bookshelf, Box, Chair, Desk, FloorLamp, GlassWall, Kitchen, M, MeetingTable, Plant, Poster, ReceptionDesk, Rug,
  RoundTable, ServerRack, Sofa, Stool, Tv, WaterCooler, Whiteboard,
} from "./Furniture";
import { carpet, logoTex, woodFloor } from "./textures";
import { glowMaterial } from "./env";

const X0 = -14.5, X1 = 14.5, Z0 = -9.8, Z1 = 10.8, H = 3.4;
const wallMat = new THREE.MeshStandardMaterial({ color: "#eceef1", roughness: 0.7 });
const frameMat = new THREE.MeshStandardMaterial({ color: "#2f343d", roughness: 0.45, metalness: 0.5 });
const slabMat = new THREE.MeshStandardMaterial({ color: "#aeb4bb", roughness: 0.9 });

function tiled(tex: THREE.Texture, rx: number, ry: number) {
  const t = tex.clone(); t.repeat.set(rx, ry); t.needsUpdate = true; return t;
}

/** Sàn một khu: thảm hoặc gỗ, kèm nhãn khu vực. */
function Zone({ x, z, w, d, color, label, tex }: { x: number; z: number; w: number; d: number; color?: string; label?: string; tex?: THREE.Texture }) {
  const t = useMemo(() => (tex ?? carpet(color!)).clone(), [tex, color]);
  useMemo(() => { t.repeat.set(w / 2.2, d / 2.2); t.needsUpdate = true; }, [t, w, d]);
  return (
    <group position={[x, 0.02, z]}>
      <mesh rotation-x={-Math.PI / 2} receiveShadow><planeGeometry args={[w, d]} /><meshStandardMaterial map={t} roughness={1} polygonOffset polygonOffsetFactor={-1} /></mesh>
      {label && <Label text={label} p={[0, 0.2, -d / 2 + 0.5]} />}
    </group>
  );
}
const NO_PTR = { pointerEvents: "none" } as const;
const Z_LOW: [number, number] = [1, 0];
function Label({ text, p }: { text: string; p: [number, number, number] }) {
  const show = useUi((s) => s.tags.zones);
  return (
    <Html position={p} center distanceFactor={20} zIndexRange={Z_LOW} style={NO_PTR}>
      <div style={{ font: "700 11px system-ui", color: "#3d4a5c", whiteSpace: "nowrap", letterSpacing: 1.2, textTransform: "uppercase", opacity: 0.75, display: show ? undefined : "none" }}>{text}</div>
    </Html>
  );
}

/** Tường cao có cửa sổ kính (dùng cho 2 tường phía xa). */
function WindowWall({ length }: { length: number }) {
  const n = Math.round(length / 3);
  return (
    <group>
      <Box p={[0, 0.45, 0]} s={[length, 0.9, 0.28]} m={wallMat} />
      <Box p={[0, H - 0.25, 0]} s={[length, 0.5, 0.28]} m={wallMat} />
      <mesh position={[0, 1.9, 0]} material={M.glass}><boxGeometry args={[length, 2.0, 0.03]} /></mesh>
      {Array.from({ length: n + 1 }).map((_, i) => <Box key={i} p={[-length / 2 + (i * length) / n, 1.9, 0]} s={[0.1, 2.0, 0.3]} m={frameMat} />)}
      <Box p={[0, 0.92, 0]} s={[length, 0.05, 0.34]} m={frameMat} />
      <Box p={[0, 2.9, 0]} s={[length, 0.05, 0.34]} m={frameMat} />
    </group>
  );
}

/** Lan can kính thấp (2 tường phía gần, giữ tầm nhìn vào bên trong). */
function Railing({ length, posts = 2.4 }: { length: number; posts?: number }) {
  const n = Math.max(1, Math.round(length / posts));
  return (
    <group>
      <mesh position={[0, 0.55, 0]} material={M.glass}><boxGeometry args={[length, 1.0, 0.03]} /></mesh>
      <Box p={[0, 1.06, 0]} s={[length, 0.06, 0.1]} m={frameMat} />
      <Box p={[0, 0.03, 0]} s={[length, 0.06, 0.1]} m={frameMat} />
      {Array.from({ length: n + 1 }).map((_, i) => <Box key={i} p={[-length / 2 + (i * length) / n, 0.55, 0]} s={[0.06, 1.1, 0.08]} m={frameMat} />)}
    </group>
  );
}

function Shell() {
  const led = useMemo(() => glowMaterial("#fff4d6", 0.5, 2.2, "#f4f0e6"), []);
  const beams = [-12, -7.5, -3, 1.5, 6, 10.5];
  return (
    <group>
      <mesh position={[0, -0.4, 0.5]} material={slabMat} receiveShadow castShadow><boxGeometry args={[30.4, 0.8, 22]} /></mesh>
      <Box p={[0, -0.1, 0.5]} s={[30.8, 0.18, 22.4]} m={frameMat} />
      <group position={[0, 0, Z0]}><WindowWall length={X1 - X0 + 0.28} /></group>
      <group position={[X0, 0, 0.5]} rotation-y={Math.PI / 2}><WindowWall length={Z1 - Z0 + 0.28} /></group>
      <group position={[X1, 0, 0.5]} rotation-y={Math.PI / 2}><Railing length={Z1 - Z0} /></group>
      <group position={[-12.5, 0, Z1]}><Railing length={4} /></group>
      <group position={[3.2, 0, Z1]}><Railing length={22.6} posts={2.8} /></group>
      {/* bậc thềm lối vào */}
      <Box p={[-9, 0.05, Z1 + 0.35]} s={[2.6, 0.12, 0.8]} m={slabMat} />
      {/* cột + khung mái hở */}
      {[[X0, Z0], [X1, Z0], [X0, Z1], [X1, Z1], [X1, 0.5], [3.2, Z1], [-5, Z1], [-12, Z1 - 0.01]].map(([x, z], i) => <Box key={i} p={[x!, H / 2, z!]} s={[0.2, H, 0.2]} m={frameMat} cast={false} />)}
      <Box p={[0, H + 0.06, Z0]} s={[X1 - X0 + 0.4, 0.12, 0.2]} m={frameMat} cast={false} />
      <Box p={[0, H + 0.06, Z1]} s={[X1 - X0 + 0.4, 0.12, 0.14]} m={frameMat} cast={false} />
      <Box p={[X0, H + 0.06, 0.5]} s={[0.2, 0.12, Z1 - Z0]} m={frameMat} cast={false} />
      <Box p={[X1, H + 0.06, 0.5]} s={[0.14, 0.12, Z1 - Z0]} m={frameMat} cast={false} />
      {beams.map((x) => (
        <group key={x} position={[x, H, 0.5]}>
          <Box s={[0.1, 0.14, Z1 - Z0]} m={frameMat} cast={false} />
          <mesh position={[0, -0.12, 0]} material={led}><boxGeometry args={[0.1, 0.03, Z1 - Z0 - 1]} /></mesh>
        </group>
      ))}
    </group>
  );
}

function Floors() {
  const wood = useMemo(() => tiled(woodFloor(), 7, 5), []);
  return (
    <group>
      <mesh position={[0, 0.01, 0.5]} rotation-x={-Math.PI / 2} receiveShadow><planeGeometry args={[X1 - X0, Z1 - Z0]} /><meshStandardMaterial map={wood} roughness={0.55} /></mesh>
      <Zone x={-9.5} z={2.5} w={5.5} d={15} color="#cdbfa6" label="Lễ tân · Điều hành" />
      <Zone x={-4} z={-2} w={5} d={8} color="#b5c6dc" label="Delivery" />
      <Zone x={1} z={-4.3} w={5} d={4.6} color="#cdbce0" label="Design" />
      <Zone x={8.1} z={-0.7} w={7.9} d={10.7} color="#a9d0c8" label="Engineering" />
      <Zone x={10.5} z={5.5} w={3.2} d={1.5} color="#a9d0c8" />
      <Zone x={1} z={4.6} w={5} d={3.6} color="#e8d9a8" label="QA Lab" />
      <Zone x={-3.2} z={8.5} w={5.4} d={3.8} color="#dedad2" label="Pantry" />
      <Zone x={MEET_ROOM.x} z={MEET_ROOM.z} w={MEET_ROOM.w} d={MEET_ROOM.d} color="#7d8798" label="Phòng họp" />
      <Zone x={CEO_ROOM.x} z={CEO_ROOM.z} w={CEO_ROOM.w} d={CEO_ROOM.d} color="#54607a" label="Phòng CEO" />
      <Zone x={SERVER_ROOM.x} z={SERVER_ROOM.z} w={SERVER_ROOM.w} d={SERVER_ROOM.d} color="#3a404c" label="Server" />
    </group>
  );
}

function Workstation({ id }: { id: RoleId }) {
  const d = DESKS[id];
  return (
    <group position={[d.x, 0, d.z]} rotation-y={d.rot}>
      <Desk id={id} top={DESK_TOP[id]} />
      <group position={[0, 0, 0.95]} rotation-y={Math.PI}><Chair color={CHAIR_COLOR[id]} /></group>
    </group>
  );
}

const CEO_LOOK = { skin: "#d9a679", hair: "#7a7a7a", hairStyle: "short" as const, shirt: "#ffffff", pants: "#202228", blazer: "#1d1f26", tie: "#9b2d2d", glasses: true, scale: 0.97 };
function CeoRoomSet() {
  const ref = useRef<HumanHandle>(null!);
  useFrame(() => { ref.current?.set(useOffice.getState().approvals.length > 0 ? "sitThink" : "sitIdle"); });
  const { x, z, w, d } = CEO_ROOM;
  return (
    <group>
      <group position={[x + w / 2, 0, z]} rotation-y={Math.PI / 2}><GlassWall w={d} door={false} /></group>
      <group position={[x, 0, z + d / 2]}>
        <group position={[-w / 2 + 0.5, 0, 0]}><GlassWall w={1.0} /></group>
        <group position={[w / 2 - 1.4, 0, 0]}><GlassWall w={2.8} /></group>
      </group>
      {/* bàn CEO */}
      <group position={[x - 0.3, 0, z - 1.5]} rotation-y={Math.PI}>
        <RoundedBox args={[2.3, 0.06, 1.0]} radius={0.02} smoothness={2} position={[0, 0.75, 0]} material={M.walnut} castShadow />
        <Box p={[-1.0, 0.36, 0]} s={[0.05, 0.72, 0.9]} m={M.dark} /><Box p={[1.0, 0.36, 0]} s={[0.05, 0.72, 0.9]} m={M.dark} />
        <Box p={[0, 0.5, -0.4]} s={[2.0, 0.4, 0.03]} m={M.walnut} />
        <Box p={[0, 0.79, 0.15]} s={[0.36, 0.015, 0.24]} m={M.steel} rot={[0, 0, 0]} />
        <Box p={[0, 0.93, 0.02]} s={[0.36, 0.24, 0.012]} m={M.steel} rot={[-0.25, 0, 0]} />
        <Box p={[0.8, 0.79, 0.1]} s={[0.3, 0.01, 0.1]} m={M.black} />
      </group>
      <group position={[x - 0.3, 0, z - 0.6]}><Chair color="#1c1d22" swivel={Math.PI} /></group>
      <group position={[x - 0.3, 0, z - 0.6]} rotation-y={Math.PI}><Human ref={ref} look={CEO_LOOK} /></group>
      <Rug w={3.2} d={2.4} c1="#2f3b57" c2="#c9b27a" p={[x - 0.3, 0.025, z - 0.4]} />
      <group position={[x + 1.5, 0, z + 1.1]} rotation-y={-Math.PI / 2}><Sofa color="#6b5a46" w={1.6} /></group>
      <group position={[x - 2.45, 0, z + 0.1]} rotation-y={Math.PI / 2}><Bookshelf w={2.2} h={2.1} /></group>
      <Plant p={[x + 2.2, 0, z - 1.8]} size={1.3} kind="tall" />
      <FloorLamp p={[x + 2.2, 0, z + 0.2]} />
      <Poster n={1} p={[x + 1.2, 1.7, Z0 + 0.2]} />
    </group>
  );
}

function ServerRoomSet() {
  const { x, z, w, d } = SERVER_ROOM;
  return (
    <group>
      <group position={[x - w / 2, 0, z]} rotation-y={Math.PI / 2}><GlassWall w={d} /></group>
      <group position={[x, 0, z + d / 2]}>
        <group position={[-w / 2 + 0.6, 0, 0]}><GlassWall w={1.2} /></group>
        <group position={[w / 2 - 0.9, 0, 0]}><GlassWall w={1.8} /></group>
      </group>
      {[0, 1, 2].map((i) => <group key={i} position={[x - 0.9 + i * 0.9, 0, Z0 + 0.7]}><ServerRack seed={i} /></group>)}
      <Box p={[x + 0.2, 2.8, Z0 + 0.7]} s={[2.9, 0.12, 0.7]} m={M.dark} cast={false} />
    </group>
  );
}

function MeetRoomSet() {
  const { x, z, w, d } = MEET_ROOM;
  return (
    <group>
      <group position={[x, 0, z - d / 2]}><GlassWall w={w} /></group>
      <group position={[x, 0, z + d / 2]}><GlassWall w={w} /></group>
      <group position={[x + w / 2, 0, z]} rotation-y={Math.PI / 2}><GlassWall w={d} /></group>
      <group position={[x - w / 2, 0, z]} rotation-y={Math.PI / 2}>
        <group position={[-1.5, 0, 0]}><GlassWall w={1.7} /></group>
        <group position={[1.5, 0, 0]}><GlassWall w={2.3} /></group>
      </group>
      <group position={[x, 0, z]}><MeetingTable /></group>
      <group position={[x + w / 2 - 0.2, 1.55, z]} rotation-y={-Math.PI / 2}><Tv kind="chart" w={1.8} /></group>
      <Plant p={[x - w / 2 + 0.5, 0, z - d / 2 + 0.5]} size={1.0} />
    </group>
  );
}

function Lounge() {
  return (
    <group>
      <Rug w={4.6} d={3.4} p={[1.5, 0.025, 0.6]} />
      <group position={[1.5, 0, -0.7]}><Sofa color="#4f6d8f" w={2.3} /></group>
      <group position={[1.5, 0, 1.9]} rotation-y={Math.PI}><Sofa color="#c97b5a" w={2.3} /></group>
      <group position={[-0.65, 0, 0.6]} rotation-y={Math.PI / 2}><Sofa color="#6d8f6a" w={0.95} /></group>
      <group position={[1.5, 0, 0.6]}><RoundTable r={0.5} h={0.4} m={M.oak} /></group>
      <Box p={[1.35, 0.46, 0.55]} s={[0.26, 0.04, 0.34]} m={M.fabric} rot={[0, 0.3, 0]} />
      <FloorLamp p={[3.6, 0, -1.0]} />
      <Plant p={[-1.6, 0, -1.1]} size={1.25} kind="tall" />
    </group>
  );
}

function Pantry() {
  return (
    <group>
      <group position={[-3.5, 0, 10.1]} rotation-y={Math.PI}><Kitchen /></group>
      <group position={[-2.0, 0, 7.8]}><RoundTable r={0.5} h={1.0} m={M.white} /><Stool p={[0.8, 0, 0]} /><Stool p={[-0.8, 0, 0]} /></group>
      <group position={[-6.2, 0, 10.0]} rotation-y={Math.PI}><WaterCooler /></group>
    </group>
  );
}

function Lobby() {
  const logo = useMemo(() => logoTex(), []);
  return (
    <group>
      <group position={[-9, 0, 7.3]}><ReceptionDesk /></group>
      <group position={[-13.2, 0, 8.6]} rotation-y={Math.PI / 2}><Sofa color="#8b5e4a" w={2.0} /></group>
      <mesh position={[-14.33, 2.0, 5.2]} rotation-y={Math.PI / 2}><planeGeometry args={[3.2, 0.8]} /><meshStandardMaterial map={logo} emissiveMap={logo} emissive="#fff" emissiveIntensity={0.3} /></mesh>
      <Rug w={2.6} d={1.4} c1="#2b3548" c2="#d9c79a" p={[-9, 0.025, 9.6]} />
      <Plant p={[-6.9, 0, 9.9]} size={1.3} kind="tall" />
      <Plant p={[-11.6, 0, 9.9]} size={1.2} />
      <Plant p={[-12.8, 0, 6.2]} size={1.0} />
    </group>
  );
}

function Decor() {
  return (
    <group>
      <group position={[-14.2, 0, -3]} rotation-y={Math.PI / 2}><Bookshelf w={3} h={2.1} /></group>
      <group position={[-14.2, 0, 3]} rotation-y={Math.PI / 2}><Bookshelf w={3} h={2.1} /></group>
      <group position={[-4, 1.75, Z0 + 0.2]}><Whiteboard w={2.6} /></group>
      <group position={[1, 1.8, Z0 + 0.2]}><Tv kind="design" w={1.6} /></group>
      <Poster n={2} p={[-8.2, 1.9, Z0 + 0.2]} />
      <Poster n={3} p={[5.6, 1.9, Z0 + 0.2]} w={0.6} />
      <Poster n={4} p={[-14.3, 1.9, 0]} w={0.8} />
      <Plant p={[-6.6, 0, -5.2]} size={1.2} kind="tall" />
      <Plant p={[3.8, 0, -5.4]} size={1.1} />
      <Plant p={[4.1, 0, 3.4]} size={1.3} kind="tall" />
      <Plant p={[13.5, 0, 2.2]} size={1.4} kind="tall" />
      <Plant p={[13.5, 0, 9.9]} size={1.2} />
      <Plant p={[-0.6, 0, 3.2]} size={1.0} />
      <Plant p={[-6.4, 0, 3.4]} size={1.0} />
      <FloorLamp p={[3.9, 0, -5.4]} />
    </group>
  );
}

const BANNER_POS: [number, number, number] = [0, 6.2, 0];
const Z_MID: [number, number] = [5, 0];
function PhaseBanner() {
  const phase = useOffice((s) => s.phase);
  const show = useUi((s) => s.tags.zones);
  return (
    <Html position={BANNER_POS} center zIndexRange={Z_MID}>
      <div style={{ background: "#0b1020cc", color: "#fff", padding: "4px 12px", borderRadius: 20, font: "600 13px system-ui", whiteSpace: "nowrap", display: show ? undefined : "none" }}>Giai đoạn: {phase}</div>
    </Html>
  );
}

export function Office() {
  return (
    <group>
      <Shell />
      <Floors />
      <CeoRoomSet />
      <ServerRoomSet />
      <MeetRoomSet />
      <Lounge />
      <Pantry />
      <Lobby />
      <Decor />
      {ROLE_IDS.map((id) => <Workstation key={id} id={id} />)}
      {ROLE_IDS.map((id) => <Character key={id} id={id} />)}
      <PhaseBanner />
    </group>
  );
}
