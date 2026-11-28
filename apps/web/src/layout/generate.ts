import type { DepartmentTemplate, IndustryTemplate } from "@ai-office/shared";
import { assemble } from "./assemble";
import { CEO_SIZE, MEETING_SIZE, PANTRY_SIZE, SERVER_SIZE, receptionDesk } from "./rooms";
import type { DecorItem, DeskPlace, Light, Poi, Room, Zone } from "./types";

const CELL = 4;          // bước lưới bàn làm việc trong một phòng ban
const GAP = 0.8;         // lối đi giữa các khối phòng ban
const ROW_MAX = 22;      // chiều rộng tối đa một hàng phòng ban
const WEST = 7.4;        // cột phía tây: phòng CEO, bàn điều hành, sảnh lễ tân
const NORTH = 0.6;       // khoảng trống sát tường kính phía bắc
const BAND = 4.4;        // dải phía nam: pantry, lounge, phòng họp
const MIN_DEPTH = 17;    // đủ chỗ cho cột phía tây

interface Block { dept: DepartmentTemplate; cols: number; rows: number; w: number; d: number; x: number; row: number }

/**
 * Sinh văn phòng từ template: cột tây (CEO – điều hành – sảnh), các phòng ban xếp thành hàng từ bắc xuống nam,
 * dải phía nam (pantry, lounge, phòng họp) và phòng máy chủ ở góc đông bắc nếu ngành cần.
 * Hàm thuần, tất định: cùng template luôn cho cùng bố cục.
 */
export function buildLayout(t: IndustryTemplate) {
  const exec = t.departments.find((d) => d.id === "exec");
  const work = t.departments.filter((d) => d !== exec);
  const serverW = t.facilities.serverRoom ? SERVER_SIZE.w + GAP : 0;

  // ---- xếp khối phòng ban theo hàng ----
  const rows: { blocks: Block[]; w: number; d: number }[] = [{ blocks: [], w: 0, d: 0 }];
  for (const dept of work) {
    const n = dept.roles.length, cols = Math.min(n, 2), r = Math.ceil(n / cols);
    const b: Block = { dept, cols, rows: r, w: cols * CELL, d: r * CELL, x: 0, row: 0 };
    let row = rows[rows.length - 1]!;
    const limit = ROW_MAX - (rows.length === 1 ? serverW : 0);
    if (row.blocks.length && row.w + GAP + b.w > limit) { row = { blocks: [], w: 0, d: 0 }; rows.push(row); }
    b.x = row.w + (row.blocks.length ? GAP : 0);
    b.row = rows.length - 1;
    row.w = b.x + b.w;
    row.d = Math.max(row.d, b.d);
    row.blocks.push(b);
  }
  const bandW = (PANTRY_SIZE.w + 0.6) + GAP + 4.9 + GAP + MEETING_SIZE.w + 0.3;
  const workW = Math.max(bandW, ...rows.map((r, i) => r.w + (i === 0 ? serverW : 0)));
  const rowsDepth = rows.reduce((s, r) => s + r.d, 0) + GAP * (rows.length - 1);

  const W = WEST + workW + 0.6;
  const D = Math.max(MIN_DEPTH, NORTH + rowsDepth + 1.2 + BAND + 0.4);
  const x0 = -W / 2, x1 = W / 2, z0 = -D / 2, z1 = D / 2;
  const workX0 = x0 + WEST;

  const desks: Record<string, DeskPlace> = {};
  const zones: Zone[] = [];
  const decor: DecorItem[] = [];
  const zoneLights: Light[] = [];
  const pois: Poi[] = [];

  // ---- cột phía tây ----
  const lobby: Room = { kind: "lobby", x: x0 + 5.5, z: z1 - 3.5, w: 5.5, d: 4.4 };
  const rooms: Room[] = [{ kind: "ceo", x: x0 + 2.9, z: z0 + CEO_SIZE.d / 2 + 0.1, ...CEO_SIZE }, lobby];
  const cooZ = Math.min(z0 + 8.8, lobby.z - 4.4);
  const execRoles = exec?.roles ?? [];
  execRoles.filter((r) => r.desk.kind !== "reception").forEach((r, i) => { desks[r.id] = { x: x0 + 5.5 - 3.6 * i, z: cooZ, rot: 0 }; });
  for (const r of execRoles.filter((x) => x.desk.kind === "reception")) desks[r.id] = receptionDesk(lobby);
  if (exec) {
    const top = z0 + CEO_SIZE.d + 0.4;
    zones.push({ rect: { x: x0 + 5, z: (top + z1) / 2, w: 5.5, d: z1 - top }, color: exec.color, label: exec.label ?? exec.name, deptId: exec.id });
  }
  zoneLights.push({ p: [x0 + 5, 3.0, cooZ + 0.5], c: "#ffe2b8", i: 15 });
  decor.push({ kind: "bookshelf", p: [x0 + 0.3, 0, z0 + 6.8], rot: Math.PI / 2, w: 3, h: 2.1 });
  pois.push({ name: "kệ sách", x: x0 + 1.2, z: z0 + 6.8, face: -Math.PI / 2 });
  if (z0 + 11.8 < lobby.z - 0.5) decor.push({ kind: "bookshelf", p: [x0 + 0.3, 0, z0 + 10.2], rot: Math.PI / 2, w: 3, h: 2.1 });

  // ---- các phòng ban ----
  let rowTop = z0 + NORTH;
  rows.forEach((row, ri) => {
    for (const b of row.blocks) {
      const bx = workX0 + b.x + b.w / 2, bz = rowTop + b.d / 2;
      b.dept.roles.forEach((r, i) => {
        const c = i % b.cols, k = Math.floor(i / b.cols);
        desks[r.id] = { x: bx - b.w / 2 + CELL / 2 + c * CELL, z: bz - b.d / 2 + CELL / 2 - 0.3 + k * CELL, rot: 0 };
      });
      zones.push({ rect: { x: bx, z: bz, w: b.w - 0.2, d: b.d - 0.2 }, color: b.dept.color, label: b.dept.label ?? b.dept.name, deptId: b.dept.id });
      zoneLights.push({ p: [bx, 3.0, bz], c: "#ffeccc", i: 14 });
      // Đồ treo tường chỉ cho phòng ban sát tường kính phía bắc; cây xanh đặt ở khe giữa các khối.
      const wall = ri === 0 ? (b.dept.decor ?? []).filter((k) => k !== "plants") : [];
      wall.forEach((kind, i) => {
        const x = bx - b.w / 2 + ((i + 0.5) * b.w) / wall.length;
        if (kind === "whiteboard") decor.push({ kind: "whiteboard", p: [x, 1.75, z0 + 0.2], w: 2.4 });
        else if (kind === "tv_chart" || kind === "tv_design") decor.push({ kind: "tv", p: [x, 1.8, z0 + 0.2], screen: kind === "tv_chart" ? "chart" : "design", w: 1.6 });
        else if (kind === "poster") decor.push({ kind: "poster", p: [x, 1.9, z0 + 0.2], n: 1 + ((i + row.blocks.indexOf(b)) % 4) });
        else if (kind === "bookshelf") decor.push({ kind: "bookshelf", p: [x, 0, z0 + 0.35], w: 2, h: 2 });
      });
      if (b.dept.decor?.includes("plants")) decor.push({ kind: "plant", p: [bx + b.w / 2 + GAP / 2, 0, rowTop + 0.4], size: 1.1, tall: true });
    }
    // Chỗ đứng ngắm cửa sổ ở khe giữa hai khối đầu tiên của hàng sát tường.
    if (ri === 0 && row.blocks.length > 1) {
      const b = row.blocks[0]!;
      pois.push({ name: "cửa sổ", x: workX0 + b.x + b.w + GAP / 2, z: z0 + 1.1, face: Math.PI });
    }
    rowTop += row.d + GAP;
  });

  // ---- dải phía nam + phòng máy chủ ----
  const pantry: Room = { kind: "pantry", x: workX0 + 0.3 + 3.3, z: z1 - 0.4 - PANTRY_SIZE.d / 2, ...PANTRY_SIZE };
  const lounge: Room = { kind: "lounge", x: pantry.x + 2.7 + GAP + 2.6, z: z1 - 2.6, w: 4.6, d: 3.4 };
  const meeting: Room = { kind: "meeting", x: lounge.x + 2.3 + GAP + MEETING_SIZE.w / 2, z: z1 - 2.6, ...MEETING_SIZE };
  rooms.push(pantry, lounge, meeting);
  zones.push({ rect: pantry, color: "#dedad2", label: "Pantry" }, { rect: meeting, color: "#7d8798", label: "Phòng họp" });
  if (t.facilities.serverRoom) {
    const server: Room = { kind: "server", x: x1 - SERVER_SIZE.w / 2, z: z0 + SERVER_SIZE.d / 2 + 0.1, ...SERVER_SIZE };
    rooms.push(server);
    zones.push({ rect: server, color: "#3a404c", label: "Server" });
  }
  rooms.forEach((r) => { if (r.kind === "ceo") zones.push({ rect: r, color: "#54607a", label: "Phòng CEO" }); });
  decor.push({ kind: "plant", p: [x1 - 0.7, 0, z1 - 0.8], size: 1.2 });

  return assemble({
    bounds: { x0, x1, z0, z1 },
    entrance: { x: lobby.x - 0.3, w: 2.4 },
    zones, desks, rooms, decor, zoneLights, extraPois: pois,
  });
}
