import * as THREE from "three";
import { useEffect, useRef } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import { OrbitControls, Stats } from "@react-three/drei";
import { getTemplate } from "@ai-office/shared";
import { Office } from "./scene/Office";
import { City } from "./scene/City";
import { Traffic } from "./scene/Traffic";
import { Lighting, LQ } from "./scene/Lighting";
import { LabelLayer, LabelProjector } from "./scene/labels";
import { Hud } from "./hud/Hud";
import { Onboarding, useShowOnboarding } from "./hud/Onboarding";
import { layoutFor, type Layout } from "./layout";
import { useOffice } from "./store";
import { useOnboarding } from "./ui";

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

/** Phần của OrbitControls cần dùng (không phụ thuộc trực tiếp three-stdlib). */
type OrbitImpl = { target: THREE.Vector3; update(): void };

// ?cam=x,y,z,tx,ty,tz để debug góc nhìn
const q = new URLSearchParams(location.search).get("cam")?.split(",").map(Number);
const CAM_OVERRIDE = q && q.length >= 6 ? { pos: [q[0]!, q[1]!, q[2]!], target: [q[3]!, q[4]!, q[5]!] } : undefined;

/** Đặt camera vừa toà nhà mỗi khi đổi văn phòng (toà nhà mỗi ngành có kích thước khác nhau). */
function CameraFit({ layout, controls }: { layout: Layout; controls: React.RefObject<OrbitImpl | null> }) {
  const { camera } = useThree();
  useEffect(() => {
    const { pos, target } = CAM_OVERRIDE ?? layout.camera;
    camera.position.set(pos[0]!, pos[1]!, pos[2]!);
    controls.current?.target.set(target[0]!, target[1]!, target[2]!);
    controls.current?.update();
  }, [layout, camera, controls]);
  return null;
}

export function App() {
  const templateId = useOffice((s) => s.templateId), officeId = useOffice((s) => s.officeId);
  const preview = useOnboarding((s) => s.preview);
  const template = getTemplate(preview ?? templateId);
  const layout = layoutFor(template);
  const controls = useRef<OrbitImpl>(null);
  const onboarding = useShowOnboarding();
  return (
    <>
      <Canvas shadows camera={{ position: layout.camera.pos, fov: 42, near: 0.3, far: 1200 }} dpr={LQ ? 0.7 : [1, 1.5]}
        gl={{ toneMapping: THREE.NoToneMapping, antialias: false, powerPreference: "high-performance" }}>
        <Lighting lights={layout.lights} />
        <City />
        <Traffic />
        <Office key={`${preview ? "preview" : officeId}:${template.id}`} template={template} layout={layout} />
        <ViewShift />
        <LabelProjector />
        <OrbitControls ref={controls as never} target={layout.camera.target} maxPolarAngle={Math.PI / 2.08} minDistance={6} maxDistance={110} enableDamping />
        <CameraFit layout={layout} controls={controls} />
        {import.meta.env.DEV && <Stats />}
      </Canvas>
      <LabelLayer template={template} layout={layout} />
      {onboarding ? <Onboarding /> : <Hud />}
    </>
  );
}
