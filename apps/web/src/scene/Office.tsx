import { useMemo } from "react";
import * as THREE from "three";
import type { IndustryTemplate, RoleInfo } from "@ai-office/shared";
import { roleList } from "@ai-office/shared";
import type { DecorItem, DeskPlace, Layout, Zone as ZoneDef } from "../layout";
import { Character } from "./Character";
import { Bookshelf, Box, Chair, Desk, FloorLamp, M, Plant, Poster, Tv, Whiteboard } from "./Furniture";
import { ROOM_VIEWS } from "./Rooms";
import { carpet, woodFloor } from "./textures";
import { glowMaterial } from "./env";

const H = 3.4;
const wallMat = new THREE.MeshStandardMaterial({ color: "#eceef1", roughness: 0.7 });
const frameMat = new THREE.MeshStandardMaterial({ color: "#2f343d", roughness: 0.45, metalness: 0.5 });
const slabMat = new THREE.MeshStandardMaterial({ color: "#aeb4bb", roughness: 0.9 });

/** Sàn một khu: thảm màu (nhãn khu vực vẽ ở lớp nhãn DOM). */
function Zone({ z: { rect, color } }: { z: ZoneDef }) {
  const t = useMemo(() => {
    const tex = carpet(color).clone();
    tex.repeat.set(rect.w / 2.2, rect.d / 2.2); tex.needsUpdate = true;
    return tex;
  }, [color, rect.w, rect.d]);
  return (
    <mesh position={[rect.x, 0.02, rect.z]} rotation-x={-Math.PI / 2} receiveShadow>
      <planeGeometry args={[rect.w, rect.d]} /><meshStandardMaterial map={t} roughness={1} polygonOffset polygonOffsetFactor={-1} />
    </mesh>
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

/** Vỏ toà nhà: sàn, 2 tường kính phía xa, lan can phía gần (chừa lối vào), cột, khung mái và đèn LED. */
function Shell({ layout }: { layout: Layout }) {
  const led = useMemo(() => glowMaterial("#fff4d6", 0.5, 2.2, "#f4f0e6"), []);
  const { x0: X0, x1: X1, z0: Z0, z1: Z1 } = layout.bounds;
  const W = X1 - X0, D = Z1 - Z0, cx = (X0 + X1) / 2, cz = (Z0 + Z1) / 2;
  const e0 = layout.entrance.x - layout.entrance.w / 2, e1 = layout.entrance.x + layout.entrance.w / 2;
  const beams: number[] = [];
  for (let x = X0 + 2.5; x < X1 - 1; x += 4.5) beams.push(x);
  // cột: 4 góc, giữa tường đông, hai bên lối vào và rải đều dọc lan can phía nam
  const cols: [number, number][] = [[X0, Z0], [X1, Z0], [X0, Z1], [X1, Z1], [X1, cz], [e0 - 0.1, Z1], [e1 + 0.1, Z1]];
  for (let x = e1 + 8; x < X1 - 2; x += 8) cols.push([x, Z1]);
  return (
    <group>
      <mesh position={[cx, -0.4, cz]} material={slabMat} receiveShadow castShadow><boxGeometry args={[W + 1.4, 0.8, D + 1.4]} /></mesh>
      <Box p={[cx, -0.1, cz]} s={[W + 1.8, 0.18, D + 1.8]} m={frameMat} />
      <group position={[cx, 0, Z0]}><WindowWall length={W + 0.28} /></group>
      <group position={[X0, 0, cz]} rotation-y={Math.PI / 2}><WindowWall length={D + 0.28} /></group>
      <group position={[X1, 0, cz]} rotation-y={Math.PI / 2}><Railing length={D} /></group>
      {e0 - X0 > 0.2 && <group position={[(X0 + e0) / 2, 0, Z1]}><Railing length={e0 - X0} /></group>}
      <group position={[(e1 + X1) / 2, 0, Z1]}><Railing length={X1 - e1} posts={2.8} /></group>
      {/* bậc thềm lối vào */}
      <Box p={[layout.entrance.x + 0.3, 0.05, Z1 + 0.35]} s={[2.6, 0.12, 0.8]} m={slabMat} />
      {cols.map(([x, z], i) => <Box key={i} p={[x, H / 2, z]} s={[0.2, H, 0.2]} m={frameMat} cast={false} />)}
      <Box p={[cx, H + 0.06, Z0]} s={[W + 0.4, 0.12, 0.2]} m={frameMat} cast={false} />
      <Box p={[cx, H + 0.06, Z1]} s={[W + 0.4, 0.12, 0.14]} m={frameMat} cast={false} />
      <Box p={[X0, H + 0.06, cz]} s={[0.2, 0.12, D]} m={frameMat} cast={false} />
      <Box p={[X1, H + 0.06, cz]} s={[0.14, 0.12, D]} m={frameMat} cast={false} />
      {beams.map((x) => (
        <group key={x} position={[x, H, cz]}>
          <Box s={[0.1, 0.14, D]} m={frameMat} cast={false} />
          <mesh position={[0, -0.12, 0]} material={led}><boxGeometry args={[0.1, 0.03, D - 1]} /></mesh>
        </group>
      ))}
    </group>
  );
}

function Floors({ layout }: { layout: Layout }) {
  const { x0, x1, z0, z1 } = layout.bounds;
  const wood = useMemo(() => {
    const t = woodFloor().clone(); t.repeat.set((x1 - x0) / 4.15, (z1 - z0) / 4.12); t.needsUpdate = true; return t;
  }, [x0, x1, z0, z1]);
  return (
    <group>
      <mesh position={[(x0 + x1) / 2, 0.01, (z0 + z1) / 2]} rotation-x={-Math.PI / 2} receiveShadow><planeGeometry args={[x1 - x0, z1 - z0]} /><meshStandardMaterial map={wood} roughness={0.55} /></mesh>
      {layout.zones.map((z, i) => <Zone key={i} z={z} />)}
    </group>
  );
}

function Decor({ items }: { items: DecorItem[] }) {
  return (
    <group>
      {items.map((it, i) => {
        switch (it.kind) {
          case "bookshelf": return <group key={i} position={it.p} rotation-y={it.rot ?? 0}><Bookshelf w={it.w} h={it.h} /></group>;
          case "whiteboard": return <group key={i} position={it.p}><Whiteboard w={it.w} /></group>;
          case "tv": return <group key={i} position={it.p}><Tv kind={it.screen} w={it.w} /></group>;
          case "poster": return <Poster key={i} n={it.n} p={it.p} rotY={it.rot} w={it.w} />;
          case "plant": return <Plant key={i} p={it.p} size={it.size} kind={it.tall ? "tall" : "bush"} />;
          case "floorlamp": return <FloorLamp key={i} p={it.p} />;
        }
      })}
    </group>
  );
}

function Workstation({ role, at }: { role: RoleInfo; at: DeskPlace }) {
  return (
    <group position={[at.x, 0, at.z]} rotation-y={at.rot}>
      <Desk id={role.id} style={role.desk} />
      <group position={[0, 0, 0.95]} rotation-y={Math.PI}><Chair color={role.desk.chair} /></group>
    </group>
  );
}

/** Văn phòng của một ngành nghề: mọi thứ suy ra từ template (nhân sự) + layout (vị trí). */
export function Office({ template, layout }: { template: IndustryTemplate; layout: Layout }) {
  const roles = roleList(template).filter((r) => layout.desks[r.id]);
  return (
    <group>
      <Shell layout={layout} />
      <Floors layout={layout} />
      {layout.rooms.map((r, i) => { const View = ROOM_VIEWS[r.kind]; return <View key={i} r={r} b={layout.bounds} />; })}
      <Decor items={layout.decor} />
      {roles.map((r) => <Workstation key={r.id} role={r} at={layout.desks[r.id]!} />)}
      {roles.map((r) => <Character key={r.id} id={r.id} look={r.look} layout={layout} />)}
    </group>
  );
}
