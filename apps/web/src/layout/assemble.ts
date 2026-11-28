import { KITS } from "./rooms";
import type { DecorItem, DeskPlace, Layout, Light, Obstacle, Poi, Room, V3, Zone } from "./types";

export const MAX_LIGHTS = 14;

/** Ô chiếm chỗ của một bàn làm việc (không tính ghế). */
export const deskBox = (d: DeskPlace): Obstacle => [d.x - 0.95, d.z - 0.5, d.x + 0.95, d.z + 0.5];

function decorObstacle(it: DecorItem): Obstacle | undefined {
  if (it.kind !== "bookshelf") return;
  const [x, , z] = it.p;
  return Math.abs(Math.sin(it.rot ?? 0)) > 0.5
    ? [x - 0.2, z - it.w / 2, x + 0.2, z + it.w / 2]
    : [x - it.w / 2, z - 0.2, x + it.w / 2, z + 0.2];
}

/** Camera mặc định (góc nhìn chéo từ đông nam) co giãn theo kích thước toà nhà. */
export function fitCamera(b: Layout["bounds"]): Layout["camera"] {
  const cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2;
  const k = Math.max(1, (b.x1 - b.x0) / 29, (b.z1 - b.z0) / 20.6);
  return { pos: [cx + 25 * k, 20 * k, cz - 0.5 + 29 * k], target: [cx, 0.5, cz + 0.5] };
}

export interface LayoutDraft {
  bounds: Layout["bounds"];
  entrance: Layout["entrance"];
  zones: Zone[];
  desks: Record<string, DeskPlace>;
  rooms: Room[];
  decor: DecorItem[];
  /** Đèn trần của các khu làm việc (đèn của phòng dùng chung lấy từ room kit). */
  zoneLights: Light[];
  extraPois?: Poi[];
  extraObstacles?: Obstacle[];
  camera?: Layout["camera"];
  banner?: V3;
}

/** Ghép bản nháp thành Layout: vật cản, điểm tham quan và đèn được suy ra từ bàn + phòng + đồ trang trí. */
export function assemble(d: LayoutDraft): Layout {
  const b = d.bounds;
  return {
    bounds: b, entrance: d.entrance, zones: d.zones, desks: d.desks, rooms: d.rooms, decor: d.decor,
    obstacles: [
      ...Object.values(d.desks).map(deskBox),
      ...d.rooms.flatMap((r) => KITS[r.kind].obstacles(r, b)),
      ...d.decor.map(decorObstacle).filter((o): o is Obstacle => !!o),
      ...(d.extraObstacles ?? []),
    ],
    pois: [...d.rooms.flatMap((r) => KITS[r.kind].pois(r)), ...(d.extraPois ?? [])],
    lights: [...d.zoneLights, ...d.rooms.flatMap((r) => KITS[r.kind].lights(r))].slice(0, MAX_LIGHTS),
    camera: d.camera ?? fitCamera(b),
    banner: d.banner ?? [(b.x0 + b.x1) / 2, 6.2, (b.z0 + b.z1) / 2 - 0.5],
  };
}
