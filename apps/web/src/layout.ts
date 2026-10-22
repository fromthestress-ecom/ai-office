import type { RoleId } from "@ai-office/shared";

/** Vị trí bàn của từng vai trò trên mặt sàn (x, z). Mỗi phòng ban một khu. */
export const DESKS: Record<RoleId, [number, number]> = {
  receptionist: [-9, 5],
  coo: [-9, -1],
  pm: [-4, -4], ba: [-4, 0],
  designer: [1, -4],
  tech_lead: [6, -4], frontend: [6, 0], backend: [10, 0],
  qa: [1, 4], devops: [10, 4],
};
export const CEO_ROOM: [number, number] = [-11, -7];
export const COLORS: Record<RoleId, string> = {
  coo: "#f4b942", receptionist: "#f58fb2", pm: "#5aa9e6", ba: "#7fc8a9", designer: "#c792ea",
  tech_lead: "#ef6f6c", frontend: "#4ecdc4", backend: "#6c8ef5", qa: "#ffd166", devops: "#a0a7b4",
};
