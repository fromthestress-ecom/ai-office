import type { IndustryTemplate } from "@ai-office/shared";
import { buildLayout } from "./generate";
import { SOFTWARE_PRESET } from "./software";
import type { Layout } from "./types";

export * from "./types";
export { buildLayout } from "./generate";
export { navFor, type Nav, type P } from "./nav";

/** Bố cục vẽ tay cho một số ngành (giữ nguyên văn phòng gốc); ngành khác dùng bộ sinh tự động. */
const PRESETS: Record<string, Layout> = { software: SOFTWARE_PRESET };
// ?layout=auto: dùng bộ sinh cho cả ngành có preset (để so sánh/debug).
const FORCE_AUTO = typeof location !== "undefined" && new URLSearchParams(location.search).get("layout") === "auto";

const cache = new Map<string, Layout>();
export function layoutFor(t: IndustryTemplate): Layout {
  let l = cache.get(t.id);
  if (!l) {
    l = (!FORCE_AUTO && PRESETS[t.id]) || buildLayout(t);
    cache.set(t.id, l);
  }
  return l;
}

const NOWHERE = { x: 0, z: 0, rot: 0 };
/** Vị trí ngồi và hướng nhìn (Human nhìn về +Z khi rotation.y = 0). */
export function seatOf(l: Layout, id: string) {
  const d = l.desks[id] ?? NOWHERE;
  return { x: d.x, z: d.z + 0.95 * Math.cos(d.rot), face: d.rot + Math.PI };
}
/** Chỗ đứng cạnh ghế của đồng nghiệp để trao đổi. */
export function visitSpot(l: Layout, id: string) {
  const s = seatOf(l, id), side = Math.cos((l.desks[id] ?? NOWHERE).rot) >= 0 ? 1 : -1;
  return { x: s.x + side * 1.25, z: s.z - side * 0.1, lookX: s.x, lookZ: s.z };
}
