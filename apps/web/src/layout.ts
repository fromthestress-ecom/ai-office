import type { RoleId } from "@ai-office/shared";
import type { Look } from "./scene/Human";

/** rot=0: bàn quay mặt về -Z (ghế ở +Z). rot=π: bàn quay mặt về +Z (ghế ở -Z). */
export interface DeskDef { x: number; z: number; rot: number }
export const DESKS: Record<RoleId, DeskDef> = {
  receptionist: { x: -9, z: 6.2, rot: Math.PI },
  coo: { x: -9, z: -1, rot: 0 },
  pm: { x: -4, z: -4, rot: 0 }, ba: { x: -4, z: 0, rot: 0 },
  designer: { x: 1, z: -4, rot: 0 },
  tech_lead: { x: 6, z: -4, rot: 0 }, frontend: { x: 6, z: 0, rot: 0 }, backend: { x: 10, z: 0, rot: 0 },
  qa: { x: 1, z: 4, rot: 0 }, devops: { x: 10, z: 4, rot: 0 },
};
export const DESK_TOP: Record<RoleId, string> = {
  coo: "#d8c6a4", receptionist: "#e9dcc6", pm: "#e2e8f0", ba: "#e2e8f0", designer: "#ece3f5",
  tech_lead: "#dff0ec", frontend: "#dff0ec", backend: "#dff0ec", qa: "#f5ebc8", devops: "#dff0ec",
};
export const CHAIR_COLOR: Record<RoleId, string> = {
  coo: "#8a5a3c", receptionist: "#c25b7a", pm: "#3f6fb0", ba: "#3f8f6f", designer: "#8b63b8",
  tech_lead: "#b8453f", frontend: "#2f9b94", backend: "#4f66c4", qa: "#c89a2a", devops: "#6b7280",
};

/** Vị trí ngồi và hướng nhìn (Human nhìn về +Z khi rotation.y = 0). */
export const seatOf = (id: RoleId) => {
  const d = DESKS[id];
  return { x: d.x, z: d.z + 0.95 * Math.cos(d.rot), face: d.rot + Math.PI };
};
/** Chỗ đứng cạnh ghế của đồng nghiệp để trao đổi. */
export const visitSpot = (id: RoleId) => {
  const s = seatOf(id), side = Math.cos(DESKS[id].rot) >= 0 ? 1 : -1;
  return { x: s.x + side * 1.25, z: s.z - side * 0.1, lookX: s.x, lookZ: s.z };
};

export const CEO_ROOM = { x: -11.6, z: -7.6, w: 5.2, d: 4.2 };
export const SERVER_ROOM = { x: 12.9, z: -7.6, w: 3.2, d: 4.2 };
export const MEET_ROOM = { x: 6.2, z: 6.8, w: 5.2, d: 4.0 };

export const BOUNDS = { x0: -14.2, x1: 14.2, z0: -9.4, z1: 10.4 };

/** Vật cản cho tìm đường: [x0, z0, x1, z1]. */
export const OBSTACLES: [number, number, number, number][] = [
  ...(Object.keys(DESKS) as RoleId[]).map((id) => { const d = DESKS[id]; return [d.x - 0.95, d.z - 0.5, d.x + 0.95, d.z + 0.5] as [number, number, number, number]; }),
  // quầy lễ tân
  [-10.8, 6.6, -7.2, 7.4],
  // phòng họp (3 vách kính, chừa cửa phía tây ở z 6.0..7.2) + bàn họp
  [MEET_ROOM.x - 2.6, 4.75, MEET_ROOM.x + 2.6, 4.85], [MEET_ROOM.x - 2.6, 8.75, MEET_ROOM.x + 2.6, 8.85], [MEET_ROOM.x + 2.55, 4.8, MEET_ROOM.x + 2.65, 8.8],
  [MEET_ROOM.x - 2.65, 4.8, MEET_ROOM.x - 2.55, 5.9], [MEET_ROOM.x - 2.65, 7.3, MEET_ROOM.x - 2.55, 8.8],
  [MEET_ROOM.x - 1.7, MEET_ROOM.z - 0.65, MEET_ROOM.x + 1.7, MEET_ROOM.z + 0.65],
  // phòng CEO
  [-14.4, -5.55, -9.4, -5.45], [-9.1, -9.6, -9.0, -5.5],
  // server room
  [11.3, -9.6, 11.4, -5.5], [11.3, -5.55, 14.4, -5.45],
  // bếp + bàn bar
  [-6.8, 9.5, -1.2, 10.4], [-2.6, 7.2, -1.4, 8.4],
  // sofa lounge
  [0.4, -1.15, 2.6, -0.25], [0.4, 1.45, 2.6, 2.35], [1.0, 0.2, 2.0, 1.0],
  // tủ sách / bảng
  [-14.4, -4.5, -14.0, -1.5], [-14.4, 1.5, -14.0, 4.5],
];

/** Điểm tham quan khi nhân viên rảnh: [x, z, hướng nhìn (rad)]. */
export const POIS: { name: string; x: number; z: number; face: number }[] = [
  { name: "cà phê", x: -3.3, z: 8.9, face: Math.PI },
  { name: "bar", x: -3.0, z: 7.8, face: -Math.PI / 2 },
  { name: "sofa", x: 3.3, z: 0.6, face: -Math.PI / 2 },
  { name: "cửa sổ", x: -1.0, z: -8.7, face: Math.PI },
  { name: "bảng sprint", x: -4.0, z: -8.6, face: Math.PI },
  { name: "máy chủ", x: 11.0, z: -4.6, face: 0 },
  { name: "cây xanh", x: 13.0, z: 2.2, face: Math.PI / 2 },
];

export const LOOKS: Record<RoleId, Look> = {
  coo: { skin: "#f1c9a5", hair: "#2a1d18", hairStyle: "long", shirt: "#f4f4f6", pants: "#1d2433", blazer: "#26354f", female: true },
  receptionist: { skin: "#e0ac82", hair: "#3a2a22", hairStyle: "bun", shirt: "#e27a9d", pants: "#2a2d36", female: true, headset: true },
  pm: { skin: "#e0ac82", hair: "#1c1a1a", hairStyle: "short", shirt: "#f2f3f7", pants: "#2c3140", blazer: "#59616f", tie: "#2f5aa8" },
  ba: { skin: "#f6d7bd", hair: "#5a3a26", hairStyle: "side", shirt: "#4f9a79", pants: "#33384a", female: true, glasses: true },
  designer: { skin: "#c68e66", hair: "#2b1b14", hairStyle: "curly", shirt: "#8b63b8", pants: "#2b2f3a", female: true },
  tech_lead: { skin: "#f1c9a5", hair: "#3b2a1e", hairStyle: "short", shirt: "#c24d47", pants: "#262a33", hoodie: true, glasses: true },
  frontend: { skin: "#e0ac82", hair: "#171717", hairStyle: "cap", shirt: "#2f9b94", pants: "#3a4152", hoodie: true },
  backend: { skin: "#8d5a3b", hair: "#101010", hairStyle: "side", shirt: "#4f66c4", pants: "#2b2f3a", glasses: true },
  qa: { skin: "#f6d7bd", hair: "#caa04a", hairStyle: "long", shirt: "#e0b341", pants: "#34394a", female: true },
  devops: { skin: "#c68e66", hair: "#1a1a1a", hairStyle: "short", shirt: "#6b7280", pants: "#22252e", hoodie: true, headset: true },
};
export const COLORS: Record<RoleId, string> = {
  coo: "#f4b942", receptionist: "#f58fb2", pm: "#5aa9e6", ba: "#7fc8a9", designer: "#c792ea",
  tech_lead: "#ef6f6c", frontend: "#4ecdc4", backend: "#6c8ef5", qa: "#ffd166", devops: "#a0a7b4",
};
