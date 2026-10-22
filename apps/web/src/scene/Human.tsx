import { forwardRef, useImperativeHandle, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

export type HairStyle = "short" | "long" | "bun" | "curly" | "cap" | "bald" | "side";
export interface Look {
  skin: string; hair: string; hairStyle: HairStyle;
  shirt: string; pants: string; shoes?: string;
  female?: boolean; glasses?: boolean; tie?: string; hoodie?: boolean; headset?: boolean; blazer?: string;
  scale?: number;
}
export type Pose = "stand" | "walk" | "standTalk" | "sitIdle" | "sitType" | "sitThink" | "sitTalk";
export interface HumanHandle { set(pose: Pose, speed?: number): void }

type J = {
  hipsY: number; spineX: number; spineY: number; headX: number; headY: number; headZ: number;
  lArmX: number; lArmZ: number; lElbX: number; rArmX: number; rArmZ: number; rElbX: number;
  lLegX: number; lLegZ: number; lKneeX: number; rLegX: number; rLegZ: number; rKneeX: number;
};
const KEYS = Object.keys({
  hipsY: 0, spineX: 0, spineY: 0, headX: 0, headY: 0, headZ: 0, lArmX: 0, lArmZ: 0, lElbX: 0, rArmX: 0, rArmZ: 0, rElbX: 0,
  lLegX: 0, lLegZ: 0, lKneeX: 0, rLegX: 0, rLegZ: 0, rKneeX: 0,
}) as (keyof J)[];

const STAND_Y = 0.97, SIT_Y = 0.52;
const base = (): J => ({
  hipsY: STAND_Y, spineX: 0, spineY: 0, headX: 0, headY: 0, headZ: 0,
  lArmX: 0, lArmZ: 0.08, lElbX: -0.12, rArmX: 0, rArmZ: -0.08, rElbX: -0.12,
  lLegX: 0, lLegZ: 0.02, lKneeX: 0, rLegX: 0, rLegZ: -0.02, rKneeX: 0,
});
const sit = (): J => ({ ...base(), hipsY: SIT_Y, lLegX: -1.5, rLegX: -1.5, lKneeX: 1.5, rKneeX: 1.5, lLegZ: 0.06, rLegZ: -0.06, spineX: 0.06 });

/** Tính góc khớp mục tiêu cho từng tư thế (hàm thuần theo thời gian t và pha bước chân). */
function target(pose: Pose, t: number, phase: number, speed: number): J {
  const j = pose.startsWith("sit") ? sit() : base();
  const wob = Math.sin(t * 1.6);
  switch (pose) {
    case "stand":
      j.spineX = 0.01 + wob * 0.01; j.headY = Math.sin(t * 0.5) * 0.25; j.hipsY = STAND_Y + wob * 0.004;
      j.lArmX = wob * 0.03; j.rArmX = -wob * 0.03;
      break;
    case "walk": {
      const A = 0.62 * Math.min(1, speed / 1.6), s = Math.sin(phase), c = Math.cos(phase);
      j.lLegX = -A * s; j.rLegX = A * s;
      j.lKneeX = 1.0 * Math.max(0, c) * Math.min(1, speed); j.rKneeX = 1.0 * Math.max(0, -c) * Math.min(1, speed);
      j.lArmX = 0.55 * A / 0.62 * s; j.rArmX = -0.55 * A / 0.62 * s;
      j.lElbX = -0.35 - 0.25 * Math.max(0, -s); j.rElbX = -0.35 - 0.25 * Math.max(0, s);
      j.hipsY = STAND_Y - 0.01 + 0.03 * Math.abs(c); j.spineX = 0.07; j.spineY = 0.12 * s; j.headY = -0.12 * s;
      break;
    }
    case "standTalk":
      j.rArmX = -0.75 + Math.sin(t * 3.1) * 0.35; j.rElbX = -1.15 + Math.sin(t * 4.3) * 0.45; j.rArmZ = -0.25;
      j.lArmX = -0.3 + Math.sin(t * 2.3 + 1) * 0.15; j.lElbX = -0.8; j.lArmZ = 0.2;
      j.headX = 0.05 + Math.sin(t * 3.4) * 0.06; j.headY = Math.sin(t * 1.3) * 0.15; j.spineY = Math.sin(t * 1.1) * 0.08;
      break;
    case "sitIdle":
      j.lArmX = -0.35; j.lElbX = -1.0; j.rArmX = -0.35; j.rElbX = -1.0; j.lArmZ = 0.12; j.rArmZ = -0.12;
      j.headY = Math.sin(t * 0.6) * 0.3; j.headX = 0.02 + wob * 0.02; j.spineX = 0.02 + wob * 0.012;
      break;
    case "sitType": {
      const k1 = Math.sin(t * 17), k2 = Math.sin(t * 13 + 1.7);
      j.spineX = 0.16; j.headX = 0.2 + Math.sin(t * 0.9) * 0.03; j.headY = Math.sin(t * 0.4) * 0.12;
      j.lArmX = -0.75 + k1 * 0.03; j.lElbX = -1.0 + k2 * 0.08; j.lArmZ = 0.1;
      j.rArmX = -0.75 + k2 * 0.03; j.rElbX = -1.0 + k1 * 0.08; j.rArmZ = -0.1;
      break;
    }
    case "sitThink":
      j.spineX = 0.04; j.headX = 0.1; j.headZ = 0.12; j.headY = Math.sin(t * 0.7) * 0.2 - 0.1;
      j.rArmX = -0.85; j.rElbX = -2.1; j.rArmZ = -0.22;
      j.lArmX = -0.5; j.lElbX = -1.0; j.lArmZ = 0.1;
      break;
    case "sitTalk":
      j.spineX = 0.06; j.headX = 0.04 + Math.sin(t * 3.4) * 0.06; j.headY = Math.sin(t * 1.3) * 0.2;
      j.rArmX = -0.8 + Math.sin(t * 3.1) * 0.3; j.rElbX = -1.2 + Math.sin(t * 4.3) * 0.4; j.rArmZ = -0.3;
      j.lArmX = -0.45; j.lElbX = -1.0; j.lArmZ = 0.1;
      break;
  }
  return j;
}

/** Nhân vật có khớp: đầu, thân, 2 tay (vai/khuỷu), 2 chân (hông/gối). Hướng mặc định: +Z. */
export const Human = forwardRef<HumanHandle, { look: Look }>(function Human({ look }, ref) {
  const st = useRef({ pose: "stand" as Pose, speed: 0, phase: 0, t: Math.random() * 10, cur: base() });
  const R = {
    hips: useRef<THREE.Group>(null!), spine: useRef<THREE.Group>(null!), head: useRef<THREE.Group>(null!),
    lSh: useRef<THREE.Group>(null!), lEl: useRef<THREE.Group>(null!), rSh: useRef<THREE.Group>(null!), rEl: useRef<THREE.Group>(null!),
    lHip: useRef<THREE.Group>(null!), lKn: useRef<THREE.Group>(null!), rHip: useRef<THREE.Group>(null!), rKn: useRef<THREE.Group>(null!),
  };
  useImperativeHandle(ref, () => ({ set: (pose, speed = 0) => { st.current.pose = pose; st.current.speed = speed; } }), []);

  useFrame((_, dt) => {
    const s = st.current;
    dt = Math.min(dt, 0.05);
    s.t += dt;
    s.phase += dt * (3.2 + s.speed * 2.6);
    const tg = target(s.pose, s.t, s.phase, s.speed);
    const k = 1 - Math.exp(-(s.pose === "walk" ? 16 : 9) * dt);
    for (const key of KEYS) s.cur[key] += (tg[key] - s.cur[key]) * k;
    const c = s.cur;
    R.hips.current.position.y = c.hipsY;
    R.spine.current.rotation.set(c.spineX, c.spineY, 0);
    R.head.current.rotation.set(c.headX, c.headY, c.headZ);
    R.lSh.current.rotation.set(c.lArmX, 0, c.lArmZ); R.lEl.current.rotation.x = c.lElbX;
    R.rSh.current.rotation.set(c.rArmX, 0, c.rArmZ); R.rEl.current.rotation.x = c.rElbX;
    R.lHip.current.rotation.set(c.lLegX, 0, c.lLegZ); R.lKn.current.rotation.x = c.lKneeX;
    R.rHip.current.rotation.set(c.rLegX, 0, c.rLegZ); R.rKn.current.rotation.x = c.rKneeX;
  });

  const m = useMemo(() => {
    const mat = (color: string, rough = 0.75, metal = 0) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
    return {
      skin: mat(look.skin, 0.6), hair: mat(look.hair, 0.55), shirt: mat(look.shirt, 0.8), pants: mat(look.pants, 0.85),
      shoes: mat(look.shoes ?? "#23262d", 0.5), dark: mat("#15171c", 0.4), white: mat("#f5f5f5", 0.4),
      blazer: look.blazer ? mat(look.blazer, 0.8) : undefined, tie: look.tie ? mat(look.tie, 0.6) : undefined,
      glasses: mat("#1d2026", 0.3, 0.6), headset: mat("#2c3038", 0.4, 0.4), lip: mat(look.female ? "#c9566b" : "#b4766b", 0.6),
    };
  }, [look]);

  const f = look.female;
  const tw = f ? 0.15 : 0.18;       // bán kính thân
  const sleeve = m.blazer ?? m.shirt;

  return (
    <group scale={look.scale ?? 0.93}>
      <group ref={R.hips} position={[0, STAND_Y, 0]}>
        {/* xương chậu */}
        <mesh material={m.pants} position={[0, 0.02, 0]} castShadow scale={[f ? 1.35 : 1.2, 0.8, 0.85]}><sphereGeometry args={[0.17, 14, 10]} /></mesh>

        <group ref={R.spine}>
          {/* thân */}
          <mesh material={sleeve} position={[0, 0.3, 0]} scale={[f ? 1.18 : 1.3, 1, 0.78]} castShadow><capsuleGeometry args={[tw, 0.28, 6, 14]} /></mesh>
          {m.blazer && <mesh material={m.shirt} position={[0, 0.32, 0.075]} scale={[0.5, 1, 0.3]}><capsuleGeometry args={[tw, 0.26, 4, 8]} /></mesh>}
          {m.tie && <mesh material={m.tie} position={[0, 0.3, 0.14]} rotation={[-0.08, 0, 0]}><boxGeometry args={[0.045, 0.24, 0.02]} /></mesh>}
          {look.hoodie && <mesh material={m.shirt} position={[0, 0.5, -0.13]} scale={[1.3, 0.8, 0.8]}><sphereGeometry args={[0.12, 12, 8]} /></mesh>}
          {/* cổ */}
          <mesh material={m.skin} position={[0, 0.6, 0]}><cylinderGeometry args={[0.05, 0.055, 0.1, 10]} /></mesh>

          {/* đầu */}
          <group ref={R.head} position={[0, 0.74, 0]}>
            <mesh material={m.skin} castShadow scale={[0.95, 1.08, 1]}><sphereGeometry args={[0.12, 20, 16]} /></mesh>
            <mesh material={m.skin} position={[0, -0.02, 0.115]} scale={[0.5, 0.5, 0.5]}><sphereGeometry args={[0.03, 8, 6]} /></mesh>
            <mesh material={m.dark} position={[-0.045, 0.015, 0.108]}><sphereGeometry args={[0.014, 8, 6]} /></mesh>
            <mesh material={m.dark} position={[0.045, 0.015, 0.108]}><sphereGeometry args={[0.014, 8, 6]} /></mesh>
            <mesh material={m.lip} position={[0, -0.055, 0.108]} scale={[1, 0.35, 0.5]}><sphereGeometry args={[0.022, 8, 6]} /></mesh>
            <mesh material={m.skin} position={[-0.118, 0, 0]} scale={[0.4, 0.8, 0.6]}><sphereGeometry args={[0.03, 8, 6]} /></mesh>
            <mesh material={m.skin} position={[0.118, 0, 0]} scale={[0.4, 0.8, 0.6]}><sphereGeometry args={[0.03, 8, 6]} /></mesh>
            <Hair style={look.hairStyle} mat={m.hair} />
            {look.glasses && (
              <group position={[0, 0.015, 0.113]}>
                <mesh material={m.glasses} position={[-0.045, 0, 0]}><torusGeometry args={[0.027, 0.004, 6, 16]} /></mesh>
                <mesh material={m.glasses} position={[0.045, 0, 0]}><torusGeometry args={[0.027, 0.004, 6, 16]} /></mesh>
                <mesh material={m.glasses}><boxGeometry args={[0.03, 0.004, 0.004]} /></mesh>
              </group>
            )}
            {look.headset && (
              <group>
                <mesh material={m.headset} rotation={[0, 0, 0]}><torusGeometry args={[0.13, 0.008, 6, 20, Math.PI]} /></mesh>
                <mesh material={m.headset} position={[-0.125, -0.005, 0]}><sphereGeometry args={[0.03, 8, 6]} /></mesh>
                <mesh material={m.headset} position={[-0.1, -0.06, 0.07]} rotation={[0, 0.6, 0]}><capsuleGeometry args={[0.006, 0.07, 3, 6]} /></mesh>
              </group>
            )}
          </group>

          {/* tay */}
          {([["l", -1, R.lSh, R.lEl], ["r", 1, R.rSh, R.rEl]] as const).map(([k, sx, sh, el]) => (
            <group key={k} ref={sh} position={[sx * (f ? 0.2 : 0.235), 0.5, 0]}>
              <mesh material={sleeve} position={[0, -0.15, 0]} castShadow><capsuleGeometry args={[0.048, 0.2, 4, 10]} /></mesh>
              <group ref={el} position={[0, -0.3, 0]}>
                <mesh material={look.blazer || look.hoodie ? sleeve : m.skin} position={[0, -0.14, 0]} castShadow><capsuleGeometry args={[0.04, 0.2, 4, 10]} /></mesh>
                <mesh material={m.skin} position={[0, -0.31, 0.01]} scale={[0.9, 1.15, 0.6]}><sphereGeometry args={[0.04, 10, 8]} /></mesh>
              </group>
            </group>
          ))}
        </group>

        {/* chân */}
        {([["l", -1, R.lHip, R.lKn], ["r", 1, R.rHip, R.rKn]] as const).map(([k, sx, hip, kn]) => (
          <group key={k} ref={hip} position={[sx * 0.095, -0.02, 0]}>
            <mesh material={m.pants} position={[0, -0.22, 0]} castShadow><capsuleGeometry args={[0.07, 0.32, 4, 10]} /></mesh>
            <group ref={kn} position={[0, -0.45, 0]}>
              <mesh material={m.pants} position={[0, -0.21, 0]} castShadow><capsuleGeometry args={[0.058, 0.32, 4, 10]} /></mesh>
              <mesh material={m.shoes} position={[0, -0.455, 0.05]} scale={[1, 0.8, 1]} castShadow><boxGeometry args={[0.1, 0.07, 0.24]} /></mesh>
            </group>
          </group>
        ))}
      </group>
    </group>
  );
});

function Hair({ style, mat }: { style: HairStyle; mat: THREE.Material }) {
  const cap = (r = 0.128, len = 0.62) => (
    <mesh material={mat} position={[0, 0.012, -0.008]} rotation={[-0.18, 0, 0]} scale={[1, 1.02, 1.04]} castShadow>
      <sphereGeometry args={[r, 18, 14, 0, Math.PI * 2, 0, Math.PI * len]} />
    </mesh>
  );
  switch (style) {
    case "bald": return null;
    case "short": return cap();
    case "side": return (<>{cap()}<mesh material={mat} position={[0.04, 0.1, 0.09]} rotation={[0.2, 0, -0.3]} scale={[1.4, 0.5, 0.7]}><sphereGeometry args={[0.05, 8, 6]} /></mesh></>);
    case "curly": return (<>{cap(0.14, 0.7)}{[[-0.1, 0.05], [0.1, 0.05], [0, 0.13], [-0.06, 0.1], [0.06, 0.1]].map(([x, y], i) => <mesh key={i} material={mat} position={[x!, y!, -0.02]}><sphereGeometry args={[0.05, 8, 6]} /></mesh>)}</>);
    case "bun": return (<>{cap()}<mesh material={mat} position={[0, 0.12, -0.09]}><sphereGeometry args={[0.06, 10, 8]} /></mesh></>);
    case "long": return (<>{cap(0.13, 0.66)}<mesh material={mat} position={[0, -0.14, -0.075]} scale={[1, 1, 0.5]}><capsuleGeometry args={[0.115, 0.26, 4, 10]} /></mesh></>);
    case "cap": return (<>{cap(0.131, 0.5)}<mesh material={mat} position={[0, 0.07, 0.14]} rotation={[0.1, 0, 0]}><boxGeometry args={[0.16, 0.012, 0.11]} /></mesh></>);
  }
}
