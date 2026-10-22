import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import * as THREE from "three";
import { ROLE_META, type RoleId } from "@ai-office/shared";
import { COLORS, DESKS } from "../layout";
import { useOffice } from "../store";

const SPEED = 3.2;
const Z: [number, number] = [10, 0];
// Hằng số ổn định: drei <Html> dựng lại root nếu style/position đổi tham chiếu mỗi lần render.
const LABEL_POS: [number, number, number] = [0, 2.1, 0];
const LABEL_STYLE = { pointerEvents: "none" } as const;

/** Nhân vật placeholder (capsule) – sẽ thay bằng model GLB + animation ở bước sau. Hành vi đọc từ store theo Event. */
export function Character({ id }: { id: RoleId }) {
  const group = useRef<THREE.Group>(null!);
  const body = useRef<THREE.Mesh>(null!);
  const home = DESKS[id];
  const pos = useRef(new THREE.Vector3(home[0], 0.15, home[1] + 1.1));

  useFrame(({ clock }, dt) => {
    const a = useOffice.getState().agents[id];
    const now = Date.now();
    const walk = a.walkTo && now < a.walkTo.until ? a.walkTo : undefined;
    const target = walk ? new THREE.Vector3(walk.x, 0.15, walk.z) : new THREE.Vector3(home[0], 0.15, home[1] + 1.1);
    const to = target.sub(pos.current);
    const dist = to.length();
    if (dist > 0.05) {
      pos.current.addScaledVector(to.normalize(), Math.min(dist, SPEED * dt));
      group.current.rotation.y = Math.atan2(to.x, to.z);
    }
    group.current.position.copy(pos.current);
    const t = clock.elapsedTime;
    const moving = dist > 0.3;
    body.current.position.y = 0.8 + (moving ? Math.abs(Math.sin(t * 9)) * 0.08 : a.status === "typing" ? Math.sin(t * 20) * 0.015 : Math.sin(t * 1.5) * 0.01);
  });

  const a = useOffice((s) => s.agents[id]);
  const meta = ROLE_META[id];
  const bubble = a.bubble && a.bubble.until > Date.now() ? a.bubble.text : undefined;

  return (
    <group ref={group}>
      <mesh ref={body} castShadow>
        <capsuleGeometry args={[0.28, 0.7, 6, 12]} />
        <meshStandardMaterial color={COLORS[id]} />
      </mesh>
      <mesh position={[0, 1.55, 0]} castShadow><sphereGeometry args={[0.22, 16, 16]} /><meshStandardMaterial color="#f1d3b3" /></mesh>
      <Html position={LABEL_POS} center distanceFactor={14} zIndexRange={Z} style={LABEL_STYLE}>
        <div style={{ textAlign: "center", font: "600 12px system-ui", whiteSpace: "nowrap" }}>
          {bubble && (
            <div style={{ maxWidth: 220, whiteSpace: "normal", background: "#fff", color: "#111", padding: "4px 8px", borderRadius: 8, marginBottom: 4, boxShadow: "0 2px 8px #0003" }}>
              {bubble}
            </div>
          )}
          {a.status === "thinking" && !bubble && <div style={{ fontSize: 16 }}>💭</div>}
          <div style={{ background: "#0b1020cc", color: "#fff", padding: "1px 8px", borderRadius: 10 }}>
            {meta.name} · {meta.title.split("/")[0]!.trim()}
          </div>
        </div>
      </Html>
    </group>
  );
}
