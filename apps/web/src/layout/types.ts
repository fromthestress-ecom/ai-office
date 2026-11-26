import type { ScreenKind } from "@ai-office/shared";

/** Hình chữ nhật trên mặt sàn: tâm (x, z) + kích thước (w theo X, d theo Z). */
export interface Rect { x: number; z: number; w: number; d: number }
/** Vật cản cho tìm đường: [x0, z0, x1, z1]. */
export type Obstacle = [number, number, number, number];
export type V3 = [number, number, number];

/** rot=0: bàn quay mặt về -Z (ghế ở +Z). rot=π: bàn quay mặt về +Z (ghế ở -Z). */
export interface DeskPlace { x: number; z: number; rot: number }

/** Phòng dùng chung. Với "lobby", (x, z) là vị trí quầy lễ tân. */
export type RoomKind = "ceo" | "meeting" | "pantry" | "lobby" | "lounge" | "server";
export interface Room extends Rect { kind: RoomKind }

export interface Zone { rect: Rect; color: string; label?: string; deptId?: string }

export type DecorItem =
  | { kind: "bookshelf"; p: V3; rot?: number; w: number; h: number }
  | { kind: "whiteboard"; p: V3; w: number }
  | { kind: "tv"; p: V3; screen: ScreenKind; w: number }
  | { kind: "poster"; p: V3; n: number; rot?: number; w?: number }
  | { kind: "plant"; p: V3; size: number; tall?: boolean }
  | { kind: "floorlamp"; p: V3 };

export interface Poi { name: string; x: number; z: number; face: number }
export interface Light { p: V3; c: string; i: number }

/** Văn phòng 3D dựng từ template ngành nghề: scene chỉ hiển thị giá trị này. */
export interface Layout {
  /** Mép trong tường toà nhà. */
  bounds: { x0: number; x1: number; z0: number; z1: number };
  /** Lối vào ở lan can phía nam (+Z). */
  entrance: { x: number; w: number };
  zones: Zone[];
  desks: Record<string, DeskPlace>;
  rooms: Room[];
  decor: DecorItem[];
  obstacles: Obstacle[];
  pois: Poi[];
  lights: Light[];
  camera: { pos: V3; target: V3 };
  banner: V3;
}

/** Vùng đi lại được (lùi vào trong tường). */
export const walkBounds = (b: Layout["bounds"]) => ({ x0: b.x0 + 0.3, x1: b.x1 - 0.3, z0: b.z0 + 0.4, z1: b.z1 - 0.4 });
