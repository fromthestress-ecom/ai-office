import * as THREE from "three";
import { useEffect } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { OrbitControls, Stats } from "@react-three/drei";
import { Office } from "./scene/Office";
import { City } from "./scene/City";
import { Traffic } from "./scene/Traffic";
import { Lighting, LQ } from "./scene/Lighting";
import { Hud } from "./hud/Hud";

/** Dịch khung nhìn sang phải để toà nhà không bị bảng HUD bên trái che (màn rộng). */
function ViewShift() {
  const { camera, size } = useThree();
  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera;
    if (size.width > 900) cam.setViewOffset(size.width, size.height, -170, 0, size.width, size.height);
    else cam.clearViewOffset();
    return () => cam.clearViewOffset();
  }, [camera, size.width, size.height]);
  return null;
}

// ?cam=x,y,z,tx,ty,tz để debug góc nhìn
const q = new URLSearchParams(location.search).get("cam")?.split(",").map(Number);
const CAM_POS: [number, number, number] = q && q.length >= 6 ? [q[0]!, q[1]!, q[2]!] : [25, 20, 29];
const CAM_TGT: [number, number, number] = q && q.length >= 6 ? [q[3]!, q[4]!, q[5]!] : [0, 0.5, 1];

export function App() {
  return (
    <>
      <Canvas shadows camera={{ position: CAM_POS, fov: 42, near: 0.3, far: 1200 }} dpr={LQ ? 0.7 : [1, 1.5]}
        gl={{ toneMapping: THREE.NoToneMapping, antialias: false, powerPreference: "high-performance" }}>
        <Lighting />
        <City />
        <Traffic />
        <Office />
        <ViewShift />
        <OrbitControls target={CAM_TGT} maxPolarAngle={Math.PI / 2.08} minDistance={6} maxDistance={110} enableDamping />
        {import.meta.env.DEV && <Stats />}
      </Canvas>
      <Hud />
    </>
  );
}
