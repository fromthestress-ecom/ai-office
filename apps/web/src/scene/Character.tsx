import { useEffect, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { Look } from "@ai-office/shared";
import { navFor, seatOf, type Layout, type P } from "../layout";
import { IDLE, useOffice } from "../store";
import { Human, type HumanHandle, type Pose } from "./Human";
import { anchors, type Anchor } from "./labels";

const WALK = 1.55;
const angDiff = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

interface Dest { key: string; x: number; z: number; face?: number; lookX?: number; lookZ?: number }

/** Nhân vật: tự đi bộ (A*), ngồi ở bàn, gõ phím/nghĩ/nói theo Event, rảnh thì đi pha cà phê, ngồi sofa... */
export function Character({ id, look, layout }: { id: string; look: Look; layout: Layout }) {
  const group = useRef<THREE.Group>(null!);
  const human = useRef<HumanHandle>(null!);
  const seat = seatOf(layout, id);
  const { findPath } = navFor(layout);
  const POIS = layout.pois;
  const s = useRef({
    x: seat.x, z: seat.z, rot: seat.face, speed: 0, path: [] as P[], key: "", pose: "" as string,
    wander: undefined as undefined | { poi: number; leaveAt: number }, nextWander: Date.now() + 5000 + Math.random() * 9000,
  });

  // Neo thẻ tên/bong bóng thoại (vẽ ở lớp nhãn DOM) theo vị trí nhân vật.
  const anchor = useRef<Anchor>({ x: seat.x, y: 2.05, z: seat.z, df: 14, layer: 2 }).current;
  useEffect(() => { anchors.set(`char:${id}`, anchor); return () => { anchors.delete(`char:${id}`); }; }, [id, anchor]);

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05), st = s.current, now = Date.now();
    const a = useOffice.getState().agents[id] ?? IDLE;

    // --- chọn đích ---
    let dest: Dest = { key: "home", x: seat.x, z: seat.z, face: seat.face };
    if (a.walkTo && now < a.walkTo.until) {
      dest = { key: `visit${a.walkTo.x.toFixed(1)}${a.walkTo.z.toFixed(1)}`, x: a.walkTo.x, z: a.walkTo.z, lookX: a.walkTo.lookX, lookZ: a.walkTo.lookZ };
      st.wander = undefined;
    } else if (a.status === "idle") {
      const atHome = Math.hypot(st.x - seat.x, st.z - seat.z) < 0.15 && st.path.length === 0;
      if (!st.wander && atHome && now > st.nextWander && POIS.length) st.wander = { poi: Math.floor(Math.random() * POIS.length), leaveAt: Infinity };
      if (st.wander) {
        const p = POIS[st.wander.poi]!;
        dest = { key: "poi" + st.wander.poi, x: p.x, z: p.z, face: p.face };
        if (st.wander.leaveAt === Infinity && Math.hypot(st.x - p.x, st.z - p.z) < 0.2) st.wander.leaveAt = now + 5000 + Math.random() * 5000;
        if (now > st.wander.leaveAt) { st.wander = undefined; st.nextWander = now + 9000 + Math.random() * 14000; dest = { key: "home", x: seat.x, z: seat.z, face: seat.face }; }
      }
    } else st.wander = undefined;

    if (dest.key !== st.key) { st.key = dest.key; st.path = findPath(st.x, st.z, dest.x, dest.z); }

    // --- di chuyển theo đường đi ---
    let moving = false;
    const next = st.path[0];
    if (next) {
      const dx = next.x - st.x, dz = next.z - st.z, d = Math.hypot(dx, dz);
      if (d < 0.08) st.path.shift();
      else {
        moving = true;
        st.speed += (WALK - st.speed) * Math.min(1, dt * 6);
        const step = Math.min(d, st.speed * dt);
        st.x += (dx / d) * step; st.z += (dz / d) * step;
        const want = Math.atan2(dx, dz);
        st.rot += angDiff(st.rot, want) * Math.min(1, dt * 9);
      }
    }
    if (!moving) st.speed += (0 - st.speed) * Math.min(1, dt * 8);

    // --- hướng nhìn khi đứng yên + tư thế ---
    const arrived = !moving && st.path.length === 0;
    let pose: Pose = "walk";
    if (arrived) {
      const face = dest.lookX !== undefined ? Math.atan2(dest.lookX - st.x, dest.lookZ! - st.z) : dest.face ?? st.rot;
      st.rot += angDiff(st.rot, face) * Math.min(1, dt * 7);
      if (dest.key === "home") pose = a.status === "typing" ? "sitType" : a.status === "thinking" ? "sitThink" : a.status === "talking" ? "sitTalk" : "sitIdle";
      else pose = a.status === "talking" && dest.key.startsWith("visit") ? "standTalk" : "stand";
    }
    human.current?.set(moving ? "walk" : pose, st.speed);
    group.current.position.set(st.x, 0, st.z);
    group.current.rotation.y = st.rot;
    anchor.x = st.x; anchor.z = st.z;
  });

  return (
    <group ref={group} position={[seat.x, 0, seat.z]} rotation-y={seat.face}>
      <Human ref={human} look={look} />
    </group>
  );
}
