import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

/** Tòa nhà xung quanh (instanced) + đường có xe chạy. Sinh ngẫu nhiên có seed để cố định giữa các lần tải. */
function rng(seed: number) { return () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296; }

export function City() {
  const towers = useMemo(() => {
    const r = rng(7), out: { p: [number, number, number]; s: [number, number, number]; c: string }[] = [];
    for (let i = 0; i < 70; i++) {
      const x = (r() - 0.5) * 220, z = (r() - 0.5) * 220;
      if (Math.abs(x) < 32 && Math.abs(z) < 24) continue;           // chừa chỗ cho văn phòng
      if (Math.abs(z - 34) < 5 || Math.abs(x + 40) < 5) continue;    // chừa đường
      const h = 6 + r() * 38;
      out.push({ p: [x, h / 2, z], s: [4 + r() * 6, h, 4 + r() * 6], c: ["#c9d3df", "#aebccd", "#8fa3b8", "#d9e0e8"][Math.floor(r() * 4)]! });
    }
    return out;
  }, []);

  return (
    <group>
      <mesh rotation-x={-Math.PI / 2} position-y={-0.05} receiveShadow>
        <planeGeometry args={[400, 400]} /><meshStandardMaterial color="#7d8b78" />
      </mesh>
      <Road a={[-120, 0.02, 34]} b={[120, 0.02, 34]} />
      <Road a={[-40, 0.02, -120]} b={[-40, 0.02, 120]} />
      {towers.map((t, i) => (
        <mesh key={i} position={t.p} castShadow receiveShadow>
          <boxGeometry args={t.s} /><meshStandardMaterial color={t.c} roughness={0.6} metalness={0.2} />
        </mesh>
      ))}
      <Cars />
    </group>
  );
}

function Road({ a, b }: { a: [number, number, number]; b: [number, number, number] }) {
  const horizontal = Math.abs(a[2] - b[2]) < 0.01;
  return (
    <mesh position={[(a[0] + b[0]) / 2, a[1], (a[2] + b[2]) / 2]} rotation-x={-Math.PI / 2} rotation-z={horizontal ? 0 : Math.PI / 2}>
      <planeGeometry args={[240, 7]} /><meshStandardMaterial color="#3a3f47" />
    </mesh>
  );
}

const N = 24;
function Cars() {
  const ref = useRef<THREE.InstancedMesh>(null!);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const cars = useMemo(() => {
    const r = rng(3);
    return Array.from({ length: N }, (_, i) => ({ lane: i % 2 ? 1.6 : -1.6, speed: (6 + r() * 6) * (i % 2 ? 1 : -1), off: r() * 240, vertical: i % 3 === 0 }));
  }, []);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    cars.forEach((c, i) => {
      const pos = ((c.off + t * c.speed) % 240 + 240) % 240 - 120;
      if (c.vertical) dummy.position.set(-40 + c.lane, 0.5, pos);
      else dummy.position.set(pos, 0.5, 34 + c.lane);
      dummy.rotation.y = c.vertical ? 0 : Math.PI / 2;
      dummy.updateMatrix();
      ref.current.setMatrixAt(i, dummy.matrix);
    });
    ref.current.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, N]} castShadow>
      <boxGeometry args={[1.8, 1, 3.6]} /><meshStandardMaterial color="#e63946" />
    </instancedMesh>
  );
}
