import { Html } from "@react-three/drei";
import { ROLE_IDS, ROLE_META, type RoleId } from "@ai-office/shared";
import { CEO_ROOM, DESKS } from "../layout";
import { Character } from "./Character";
import { useOffice } from "../store";

const ZONES: { label: string; x: number; z: number; w: number; d: number; color: string }[] = [
  { label: "Lễ tân & Điều hành", x: -9, z: 2, w: 6, d: 14, color: "#f5ecd7" },
  { label: "Delivery", x: -4, z: -2, w: 5, d: 8, color: "#e3eefb" },
  { label: "Design", x: 1, z: -4, w: 5, d: 4, color: "#efe3fb" },
  { label: "Engineering", x: 8, z: -1, w: 8, d: 10, color: "#e2f6f3" },
  { label: "QA Lab", x: 1, z: 4, w: 5, d: 4, color: "#fff3d6" },
];

export function Office() {
  return (
    <group>
      {/* Sàn + khung kính tòa nhà */}
      <mesh position={[0, 0, 0.5]} receiveShadow>
        <boxGeometry args={[28, 0.3, 20]} /><meshStandardMaterial color="#dfe3e8" />
      </mesh>
      <mesh position={[0, 3, 0.5]}>
        <boxGeometry args={[28, 6, 20]} /><meshPhysicalMaterial color="#9fd3ff" transparent opacity={0.12} roughness={0.05} />
      </mesh>
      {ZONES.map((z) => (
        <group key={z.label} position={[z.x, 0.17, z.z]}>
          <mesh rotation-x={-Math.PI / 2}><planeGeometry args={[z.w, z.d]} /><meshStandardMaterial color={z.color} /></mesh>
          <ZoneLabel text={z.label} position={[0, 0.3, -z.d / 2 + 0.4]} />
        </group>
      ))}
      <CeoRoom />
      {ROLE_IDS.map((id) => <Desk key={id} id={id} />)}
      {ROLE_IDS.map((id) => <Character key={id} id={id} />)}
      <PhaseBanner />
    </group>
  );
}

function Desk({ id }: { id: RoleId }) {
  const [x, z] = DESKS[id];
  const status = useOffice((s) => s.agents[id].status);
  return (
    <group position={[x, 0.15, z]}>
      <mesh position={[0, 0.7, 0]} castShadow><boxGeometry args={[2.2, 0.1, 1.1]} /><meshStandardMaterial color="#8d6e4f" /></mesh>
      <mesh position={[0, 1.1, -0.3]} castShadow>
        <boxGeometry args={[0.9, 0.55, 0.05]} />
        <meshStandardMaterial color="#111" emissive={status === "typing" ? "#35c4ff" : status === "thinking" ? "#ffd166" : "#000"} emissiveIntensity={0.9} />
      </mesh>
      {[[-1, -0.45], [1, -0.45], [-1, 0.45], [1, 0.45]].map(([lx, lz], i) => (
        <mesh key={i} position={[lx!, 0.35, lz!]}><boxGeometry args={[0.08, 0.7, 0.08]} /><meshStandardMaterial color="#444" /></mesh>
      ))}
    </group>
  );
}

function CeoRoom() {
  return (
    <group position={[CEO_ROOM[0], 0.15, CEO_ROOM[1]]}>
      <mesh position={[0, 0.02, 0]} rotation-x={-Math.PI / 2}><planeGeometry args={[5, 4]} /><meshStandardMaterial color="#e8dcc8" /></mesh>
      <mesh position={[0, 0.7, 0]} castShadow><boxGeometry args={[2.6, 0.12, 1.2]} /><meshStandardMaterial color="#3b2f2f" /></mesh>
      <ZoneLabel text="Phòng CEO" position={[0, 0.3, 1.6]} />
    </group>
  );
}

/** Nhãn khu vực bằng HTML (tránh drei <Text> tải font từ CDN). */
const NO_POINTER = { pointerEvents: "none" } as const;
const Z_LOW: [number, number] = [1, 0];
function ZoneLabel({ text, position }: { text: string; position: [number, number, number] }) {
  return (
    <Html position={position} center distanceFactor={16} zIndexRange={Z_LOW} style={NO_POINTER}>
      <div style={{ font: "700 12px system-ui", color: "#51606f", whiteSpace: "nowrap", letterSpacing: 0.5 }}>{text}</div>
    </Html>
  );
}

const BANNER_POS: [number, number, number] = [0, 7.5, 0];
const Z_MID: [number, number] = [5, 0];
function PhaseBanner() {
  const phase = useOffice((s) => s.phase);
  return (
    <Html position={BANNER_POS} center zIndexRange={Z_MID}>
      <div style={{ background: "#0b1020cc", color: "#fff", padding: "4px 12px", borderRadius: 20, font: "600 13px system-ui", whiteSpace: "nowrap" }}>
        Giai đoạn: {phase}
      </div>
    </Html>
  );
}

export { ROLE_META };
