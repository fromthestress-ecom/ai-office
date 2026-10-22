import * as THREE from "three";
import { create } from "zustand";

export type TimeMode = "auto" | "day" | "night";
export const useTime = create<{ mode: TimeMode; setMode(m: TimeMode): void }>((set) => ({ mode: "auto", setMode: (mode) => set({ mode }) }));

/** Trạng thái môi trường dùng chung cho các vật liệu phát sáng (đèn, cửa sổ, đèn xe...). */
export const env = { night: 0, hour: 15.5 };

const glow: { mat: THREE.MeshStandardMaterial | THREE.MeshBasicMaterial; day: number; night: number }[] = [];

/** Vật liệu phát sáng, cường độ nội suy giữa ban ngày và ban đêm. */
export function glowMaterial(color: string, day: number, night: number, base = "#2a2a2a") {
  const mat = new THREE.MeshStandardMaterial({ color: base, emissive: color, emissiveIntensity: day, roughness: 0.4 });
  glow.push({ mat, day, night });
  return mat;
}
export function registerGlow(mat: THREE.MeshStandardMaterial, day: number, night: number) { glow.push({ mat, day, night }); }

export function updateGlow() {
  for (const g of glow) {
    const v = g.day + (g.night - g.day) * env.night;
    if ("emissiveIntensity" in g.mat) (g.mat as THREE.MeshStandardMaterial).emissiveIntensity = v;
  }
}
