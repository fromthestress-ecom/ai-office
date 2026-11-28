import type { Layout, Light, Obstacle, Poi, Room } from "./types";

/**
 * Hình học của từng loại phòng dùng chung, tính theo vị trí phòng (thay cho toạ độ tuyệt đối viết tay).
 * Phần hiển thị tương ứng nằm ở scene/Rooms.tsx và dùng cùng các offset này.
 */
export interface RoomKit {
  obstacles(r: Room, b: Layout["bounds"]): Obstacle[];
  pois(r: Room): Poi[];
  lights(r: Room): Light[];
}

export const MEETING_SIZE = { w: 5.2, d: 4.0 };
export const CEO_SIZE = { w: 5.2, d: 4.2 };
export const SERVER_SIZE = { w: 3.2, d: 4.2 };
export const PANTRY_SIZE = { w: 5.4, d: 3.8 };
export const LOUNGE_SIZE = { w: 4.6, d: 3.4 };

export const KITS: Record<Room["kind"], RoomKit> = {
  // Góc tây bắc: vách kính phía nam + phía đông.
  ceo: {
    obstacles: ({ x, z, w, d }) => [
      [x - w / 2 - 0.2, z + d / 2 - 0.05, x + w / 2 - 0.4, z + d / 2 + 0.05],
      [x + w / 2 - 0.1, z - d / 2 + 0.1, x + w / 2, z + d / 2],
    ],
    pois: () => [],
    lights: ({ x, z }) => [{ p: [x, 2.8, z], c: "#ffcf94", i: 10 }],
  },
  // Góc đông bắc: vách kính phía tây + phía nam.
  server: {
    obstacles: ({ x, z, w, d }) => [
      [x - w / 2, z - d / 2 + 0.1, x - w / 2 + 0.1, z + d / 2],
      [x - w / 2, z + d / 2 - 0.05, x + w / 2 + 0.1, z + d / 2 + 0.05],
    ],
    pois: ({ x, z, w, d }) => [{ name: "máy chủ", x: x - w / 2 - 0.3, z: z + d / 2 + 0.9, face: 0 }],
    lights: ({ x, z }) => [{ p: [x, 2.6, z], c: "#8fb4ff", i: 7 }],
  },
  // 4 vách kính, cửa ở vách phía tây (z-0.8..z+0.4) + bàn họp.
  meeting: {
    obstacles: ({ x, z, w, d }) => [
      [x - w / 2, z - d / 2 - 0.05, x + w / 2, z - d / 2 + 0.05],
      [x - w / 2, z + d / 2 - 0.05, x + w / 2, z + d / 2 + 0.05],
      [x + w / 2 - 0.05, z - d / 2, x + w / 2 + 0.05, z + d / 2],
      [x - w / 2 - 0.05, z - d / 2, x - w / 2 + 0.05, z - 0.9],
      [x - w / 2 - 0.05, z + 0.5, x - w / 2 + 0.05, z + d / 2],
      [x - 1.7, z - 0.65, x + 1.7, z + 0.65],
    ],
    pois: () => [],
    lights: ({ x, z }) => [{ p: [x, 2.8, z], c: "#fff6e6", i: 14 }],
  },
  // Sát tường phía nam: bếp + bàn bar.
  pantry: {
    obstacles: ({ x, z }) => [[x - 3.6, z + 1.0, x + 2.0, z + 1.9], [x + 0.6, z - 1.3, x + 1.8, z - 0.1]],
    pois: ({ x, z }) => [
      { name: "cà phê", x: x - 0.1, z: z + 0.4, face: Math.PI },
      { name: "bar", x: x + 0.2, z: z - 0.7, face: -Math.PI / 2 },
    ],
    lights: ({ x, z }) => [{ p: [x, 3.0, z + 0.1], c: "#ffe9c4", i: 12 }],
  },
  // 2 sofa đối diện + 1 sofa bên + bàn tròn.
  lounge: {
    obstacles: ({ x, z }) => [
      [x - 1.1, z - 1.75, x + 1.1, z - 0.85], [x - 1.1, z + 0.85, x + 1.1, z + 1.75],
      [x - 0.5, z - 0.4, x + 0.5, z + 0.4], [x - 2.6, z - 0.5, x - 1.8, z + 0.5],
    ],
    pois: ({ x, z }) => [{ name: "sofa", x: x + 1.8, z, face: -Math.PI / 2 }],
    lights: ({ x, z }) => [{ p: [x, 3.0, z], c: "#ffd9a8", i: 10 }],
  },
  // (x, z) = quầy lễ tân; ghế sofa chờ sát tường phía tây.
  lobby: {
    obstacles: ({ x, z }) => [[x - 1.8, z - 0.7, x + 1.8, z + 0.1], [x - 4.6, z + 0.3, x - 3.8, z + 2.3]],
    pois: () => [],
    lights: ({ x, z }) => [{ p: [x - 0.5, 3.0, z + 0.2], c: "#ffe2b8", i: 12 }],
  },
};

/** Vị trí bàn của lễ tân (phía sau quầy, quay mặt ra cửa). */
export const receptionDesk = (lobby: Room) => ({ x: lobby.x, z: lobby.z - 1.1, rot: Math.PI });
