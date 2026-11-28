import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";
import type { Layout, Room, RoomKind } from "../layout";
import { useOffice } from "../store";
import { Human, type HumanHandle } from "./Human";
import {
  Bookshelf, Box, Chair, FloorLamp, GlassWall, Kitchen, M, MeetingTable, Plant, Poster, ReceptionDesk, Rug,
  RoundTable, ServerRack, Sofa, Stool, Tv, WaterCooler,
} from "./Furniture";
import { logoTex } from "./textures";

/** Phòng dùng chung, đặt theo vị trí phòng trong bố cục. Vật cản tương ứng ở layout/rooms.ts (cùng offset). */
type RoomProps = { r: Room; b: Layout["bounds"] };

const CEO_LOOK = { skin: "#d9a679", hair: "#7a7a7a", hairStyle: "short" as const, shirt: "#ffffff", pants: "#202228", blazer: "#1d1f26", tie: "#9b2d2d", glasses: true, scale: 0.97 };
function CeoRoom({ r }: RoomProps) {
  const ref = useRef<HumanHandle>(null!);
  useFrame(() => { ref.current?.set(useOffice.getState().approvals.length > 0 ? "sitThink" : "sitIdle"); });
  const { x, z, w, d } = r;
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
        <Box p={[0, 0.79, 0.15]} s={[0.36, 0.015, 0.24]} m={M.steel} />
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
      <Poster n={1} p={[x + 1.2, 1.7, z - d / 2 + 0.1]} />
    </group>
  );
}

function ServerRoom({ r }: RoomProps) {
  const { x, z, w, d } = r;
  const back = z - d / 2 + 0.6;
  return (
    <group>
      <group position={[x - w / 2, 0, z]} rotation-y={Math.PI / 2}><GlassWall w={d} /></group>
      <group position={[x, 0, z + d / 2]}>
        <group position={[-w / 2 + 0.6, 0, 0]}><GlassWall w={1.2} /></group>
        <group position={[w / 2 - 0.9, 0, 0]}><GlassWall w={1.8} /></group>
      </group>
      {[0, 1, 2].map((i) => <group key={i} position={[x - 0.9 + i * 0.9, 0, back]}><ServerRack seed={i} /></group>)}
      <Box p={[x + 0.2, 2.8, back]} s={[2.9, 0.12, 0.7]} m={M.dark} cast={false} />
    </group>
  );
}

function MeetingRoom({ r }: RoomProps) {
  const { x, z, w, d } = r;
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

function Lounge({ r }: RoomProps) {
  const { x, z } = r;
  return (
    <group>
      <Rug w={4.6} d={3.4} p={[x, 0.025, z]} />
      <group position={[x, 0, z - 1.3]}><Sofa color="#4f6d8f" w={2.3} /></group>
      <group position={[x, 0, z + 1.3]} rotation-y={Math.PI}><Sofa color="#c97b5a" w={2.3} /></group>
      <group position={[x - 2.15, 0, z]} rotation-y={Math.PI / 2}><Sofa color="#6d8f6a" w={0.95} /></group>
      <group position={[x, 0, z]}><RoundTable r={0.5} h={0.4} m={M.oak} /></group>
      <Box p={[x - 0.15, 0.46, z - 0.05]} s={[0.26, 0.04, 0.34]} m={M.fabric} rot={[0, 0.3, 0]} />
      <FloorLamp p={[x + 2.1, 0, z - 1.6]} />
      <Plant p={[x - 3.1, 0, z - 1.7]} size={1.25} kind="tall" />
    </group>
  );
}

function Pantry({ r }: RoomProps) {
  const { x, z } = r;
  return (
    <group>
      <group position={[x - 0.3, 0, z + 1.6]} rotation-y={Math.PI}><Kitchen /></group>
      <group position={[x + 1.2, 0, z - 0.7]}><RoundTable r={0.5} h={1.0} m={M.white} /><Stool p={[0.8, 0, 0]} /><Stool p={[-0.8, 0, 0]} /></group>
      <group position={[x - 3.0, 0, z + 1.5]} rotation-y={Math.PI}><WaterCooler /></group>
    </group>
  );
}

function Lobby({ r, b }: RoomProps) {
  const logo = useMemo(() => logoTex(), []);
  const { x, z } = r;
  return (
    <group>
      <group position={[x, 0, z]}><ReceptionDesk /></group>
      <group position={[x - 4.2, 0, z + 1.3]} rotation-y={Math.PI / 2}><Sofa color="#8b5e4a" w={2.0} /></group>
      <mesh position={[b.x0 + 0.17, 2.0, z - 2.1]} rotation-y={Math.PI / 2}><planeGeometry args={[3.2, 0.8]} /><meshStandardMaterial map={logo} emissiveMap={logo} emissive="#fff" emissiveIntensity={0.3} /></mesh>
      <Rug w={2.6} d={1.4} c1="#2b3548" c2="#d9c79a" p={[x, 0.025, z + 2.3]} />
      <Plant p={[x + 2.1, 0, z + 2.6]} size={1.3} kind="tall" />
      <Plant p={[x - 2.6, 0, z + 2.6]} size={1.2} />
      <Plant p={[x - 3.8, 0, z - 1.1]} size={1.0} />
    </group>
  );
}

export const ROOM_VIEWS: Record<RoomKind, (p: RoomProps) => React.JSX.Element> = {
  ceo: CeoRoom, server: ServerRoom, meeting: MeetingRoom, lounge: Lounge, pantry: Pantry, lobby: Lobby,
};
