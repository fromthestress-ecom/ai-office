import { Canvas } from "@react-three/fiber";
import { OrbitControls, Sky, Stats } from "@react-three/drei";
import { Office } from "./scene/Office";
import { City } from "./scene/City";
import { Hud } from "./hud/Hud";

export function App() {
  return (
    <>
      <Canvas shadows camera={{ position: [22, 20, 24], fov: 45 }} dpr={[1, 1.75]}>
        <color attach="background" args={["#9ec9ef"]} />
        <fog attach="fog" args={["#9ec9ef", 60, 160]} />
        <Sky sunPosition={[40, 30, 20]} turbidity={6} />
        <ambientLight intensity={0.7} />
        <directionalLight position={[20, 30, 15]} intensity={1.6} castShadow shadow-mapSize={[2048, 2048]}
          shadow-camera-left={-30} shadow-camera-right={30} shadow-camera-top={30} shadow-camera-bottom={-30} />
        <City />
        <Office />
        <OrbitControls target={[0, 0, 0]} maxPolarAngle={Math.PI / 2.1} minDistance={8} maxDistance={70} />
        {import.meta.env.DEV && <Stats />}
      </Canvas>
      <Hud />
    </>
  );
}
