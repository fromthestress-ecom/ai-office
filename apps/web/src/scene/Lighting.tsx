import { useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer, Sky, Stars } from "@react-three/drei";
import { Bloom, EffectComposer, ToneMapping, Vignette } from "@react-three/postprocessing";
import { ToneMappingMode } from "postprocessing";
import * as THREE from "three";
import { env, updateGlow, useTime } from "./env";

const DAY_SKY = new THREE.Color("#8fc3ee"), DUSK_SKY = new THREE.Color("#f0a470"), NIGHT_SKY = new THREE.Color("#070b1a");
const SUN_WARM = new THREE.Color("#ffb877"), SUN_WHITE = new THREE.Color("#fff3df"), MOON = new THREE.Color("#8fa8ff");
const tmp = new THREE.Color();

/** Đèn trần trong văn phòng: tắt ban ngày, bật dần khi trời tối để chỗ nào có đèn mới sáng. [vị trí, màu, cường độ] */
const OFFICE_LIGHTS: { p: [number, number, number]; c: string; i: number }[] = [
  { p: [-9.5, 3.0, 1.5], c: "#ffe2b8", i: 15 },   // lễ tân + COO
  { p: [-9.5, 3.0, 7.5], c: "#ffe2b8", i: 12 },   // sảnh
  { p: [-4, 3.0, -2], c: "#ffeccc", i: 15 },      // delivery
  { p: [1, 3.0, -4.2], c: "#ffeccc", i: 13 },     // design
  { p: [1.5, 3.0, 0.6], c: "#ffd9a8", i: 10 },    // lounge (ấm hơn)
  { p: [1, 3.0, 4.6], c: "#fff0d0", i: 12 },      // QA
  { p: [7, 3.0, -3], c: "#fff0d8", i: 15 },       // engineering
  { p: [9, 3.0, 2.5], c: "#fff0d8", i: 14 },
  { p: [6.2, 2.8, 6.8], c: "#fff6e6", i: 14 },    // phòng họp
  { p: [-3.2, 3.0, 8.6], c: "#ffe9c4", i: 12 },   // pantry
  { p: [-11.6, 2.8, -7.6], c: "#ffcf94", i: 10 }, // phòng CEO (ấm)
  { p: [12.9, 2.6, -7.6], c: "#8fb4ff", i: 7 },   // phòng server (ánh xanh)
];

function OfficeLights() {
  const refs = useRef<(THREE.PointLight | null)[]>([]);
  useFrame(() => {
    const k = THREE.MathUtils.smoothstep(env.night, 0.1, 0.85);
    OFFICE_LIGHTS.forEach((l, i) => { const pl = refs.current[i]; if (pl) pl.intensity = l.i * k; });
  });
  return (
    <>
      {OFFICE_LIGHTS.map((l, i) => (
        <pointLight key={i} ref={(el) => { refs.current[i] = el; }} position={l.p} color={l.c} intensity={0} distance={11} decay={2} />
      ))}
    </>
  );
}
/** ?lq: giảm chất lượng (máy yếu hoặc chụp ảnh bằng render phần mềm). */
export const LQ = new URLSearchParams(location.search).has("lq");

/** Chu kỳ ngày/đêm: vị trí mặt trời/trăng, màu trời, sương mù, cường độ ánh sáng và đèn. */
export function Lighting() {
  const sun = useRef<THREE.DirectionalLight>(null!), hemi = useRef<THREE.HemisphereLight>(null!);
  const sky = useRef<THREE.Mesh & { material: THREE.ShaderMaterial }>(null!), stars = useRef<THREE.Group>(null!), moon = useRef<THREE.Mesh>(null!);
  const bloom = useRef<{ intensity: number } | null>(null);
  const { scene } = useThree();
  const bg = useRef(new THREE.Color(DAY_SKY)).current;

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.1), mode = useTime.getState().mode;
    if (mode === "auto") env.hour = (env.hour + dt * 0.09) % 24;           // một ngày ≈ 4,5 phút
    else env.hour += ((mode === "day" ? 14 : 23) - env.hour) * Math.min(1, dt * 1.6);
    const e = Math.sin(((env.hour - 6) / 24) * Math.PI * 2);               // độ cao mặt trời -1..1
    env.night = THREE.MathUtils.clamp((0.12 - e) / 0.3, 0, 1);

    const a = ((env.hour - 6) / 12) * Math.PI;
    const sunDir = new THREE.Vector3(Math.cos(a) * 0.9, Math.sin(a), 0.45).normalize();
    const up = Math.max(0, e);
    const l = sun.current;
    if (e > -0.05) { l.position.copy(sunDir).multiplyScalar(70); l.intensity = 0.1 + 1.05 * Math.pow(up, 0.6); l.color.copy(tmp.copy(SUN_WARM).lerp(SUN_WHITE, Math.min(1, up * 2.2))); }
    else { l.position.set(-30, 60, -25); l.intensity = 0.16; l.color.copy(MOON); }
    hemi.current.intensity = 0.09 + 0.31 * (1 - env.night);
    hemi.current.color.set(env.night > 0.5 ? "#3a4a7a" : "#cfe4ff");

    // màu nền/sương: ngày → hoàng hôn → đêm
    const dusk = THREE.MathUtils.clamp(1 - Math.abs(e - 0.1) / 0.35, 0, 1) * (1 - env.night * 0.6);
    bg.copy(DAY_SKY).lerp(DUSK_SKY, dusk).lerp(NIGHT_SKY, env.night);
    (scene.background as THREE.Color | null)?.copy(bg);
    if (scene.fog) (scene.fog as THREE.Fog).color.copy(bg);
    scene.environmentIntensity = 0.025 + 0.335 * (1 - env.night);

    const u = sky.current.material.uniforms;
    u.sunPosition!.value.copy(e > -0.05 ? sunDir : new THREE.Vector3(0, -1, 0)).multiplyScalar(1000);
    u.rayleigh!.value = 1 + dusk * 2.5; u.turbidity!.value = 6 + dusk * 6;
    sky.current.visible = env.night < 0.97;
    stars.current.visible = env.night > 0.35;
    moon.current.visible = env.night > 0.3; moon.current.position.set(-130, 150, -110);
    if (bloom.current) bloom.current.intensity = 0.25 + 0.85 * env.night;
    updateGlow();
  });

  return (
    <>
      <color attach="background" args={["#8fc3ee"]} />
      <fog attach="fog" args={["#8fc3ee", 90, 330]} />
      <Sky ref={sky as never} distance={4500} sunPosition={[100, 60, 40]} turbidity={6} rayleigh={1} mieCoefficient={0.004} mieDirectionalG={0.8} />
      <group ref={stars}><Stars radius={320} depth={60} count={2500} factor={7} saturation={0} fade speed={0.4} /></group>
      <mesh ref={moon}><sphereGeometry args={[9, 20, 16]} /><meshBasicMaterial color="#e8eeff" fog={false} /></mesh>
      <OfficeLights />
      <hemisphereLight ref={hemi} args={["#cfe4ff", "#7d7a70", 0.8]} />
      <directionalLight ref={sun} castShadow intensity={2.4} position={[40, 50, 20]}
        shadow-mapSize={[2048, 2048]} shadow-camera-left={-26} shadow-camera-right={26} shadow-camera-top={26} shadow-camera-bottom={-26}
        shadow-camera-near={5} shadow-camera-far={200} shadow-bias={-0.0004} shadow-normalBias={0.04} />
      <Environment resolution={128} frames={1}>
        <Lightformer form="rect" intensity={2.2} position={[0, 12, 6]} rotation-x={Math.PI / 2} scale={[40, 40, 1]} color="#fff6e6" />
        <Lightformer form="rect" intensity={1.2} position={[-20, 6, -10]} rotation-y={Math.PI / 2} scale={[30, 10, 1]} color="#cfe4ff" />
        <Lightformer form="rect" intensity={1.0} position={[20, 6, 10]} rotation-y={-Math.PI / 2} scale={[30, 10, 1]} color="#ffe2c0" />
      </Environment>
      <EffectComposer multisampling={LQ ? 0 : 4}>
        <Bloom ref={bloom as never} mipmapBlur luminanceThreshold={0.92} luminanceSmoothing={0.2} intensity={0.3} radius={0.7} />
        <Vignette eskil={false} offset={0.35} darkness={0.45} />
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      </EffectComposer>
    </>
  );
}
