import { walkBounds, type Layout } from "./types";

export type P = { x: number; z: number };
export interface Nav {
  findPath(sx: number, sz: number, gx: number, gz: number): P[];
  /** true nếu điểm (x, z) nằm trong ô bị chặn (dùng cho test). */
  isBlocked(x: number, z: number): boolean;
}

const cache = new WeakMap<Layout, Nav>();
/** Lưới tìm đường cho một bố cục (tạo một lần, dùng lại). */
export function navFor(layout: Layout): Nav {
  let n = cache.get(layout);
  if (!n) { n = createNav(layout); cache.set(layout, n); }
  return n;
}

/** Lưới tìm đường A* (8 hướng) + làm thẳng đường đi bằng kiểm tra tầm nhìn. */
export function createNav(layout: Pick<Layout, "bounds" | "obstacles">): Nav {
  const CELL = 0.4, R = 0.3;
  const BOUNDS = walkBounds(layout.bounds), OBSTACLES = layout.obstacles;
  const NX = Math.ceil((BOUNDS.x1 - BOUNDS.x0) / CELL), NZ = Math.ceil((BOUNDS.z1 - BOUNDS.z0) / CELL);
  const blocked = new Uint8Array(NX * NZ);
  const cx = (i: number) => BOUNDS.x0 + (i + 0.5) * CELL;
  const cz = (j: number) => BOUNDS.z0 + (j + 0.5) * CELL;
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
    const x = cx(i), z = cz(j);
    if (OBSTACLES.some(([x0, z0, x1, z1]) => x > x0 - R && x < x1 + R && z > z0 - R && z < z1 + R)) blocked[j * NX + i] = 1;
  }
  const idx = (i: number, j: number) => j * NX + i;
  const cell = (x: number, z: number): [number, number] => [
    Math.min(NX - 1, Math.max(0, Math.floor((x - BOUNDS.x0) / CELL))), Math.min(NZ - 1, Math.max(0, Math.floor((z - BOUNDS.z0) / CELL))),
  ];

  function nearestFree(i: number, j: number): [number, number] {
    if (!blocked[idx(i, j)]) return [i, j];
    for (let r = 1; r < 12; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
      if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue;
      const a = i + di, b = j + dj;
      if (a >= 0 && b >= 0 && a < NX && b < NZ && !blocked[idx(a, b)]) return [a, b];
    }
    return [i, j];
  }

  function clear(x0: number, z0: number, x1: number, z1: number) {
    const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / (CELL * 0.5));
    for (let k = 0; k <= n; k++) {
      const [i, j] = cell(x0 + ((x1 - x0) * k) / n, z0 + ((z1 - z0) * k) / n);
      if (blocked[idx(i, j)]) return false;
    }
    return true;
  }

  function findPath(sx: number, sz: number, gx: number, gz: number): P[] {
    const [si, sj] = nearestFree(...cell(sx, sz)), [gi, gj] = nearestFree(...cell(gx, gz));
    const g = new Float32Array(NX * NZ).fill(Infinity), from = new Int32Array(NX * NZ).fill(-1), closed = new Uint8Array(NX * NZ);
    const open: [number, number][] = [];
    const h = (i: number, j: number) => Math.hypot(i - gi, j - gj);
    g[idx(si, sj)] = 0; open.push([h(si, sj), idx(si, sj)]);
    while (open.length) {
      let bi = 0;
      for (let k = 1; k < open.length; k++) if (open[k]![0] < open[bi]![0]) bi = k;
      const [, cur] = open.splice(bi, 1)[0]!;
      if (closed[cur]) continue;
      closed[cur] = 1;
      const ci = cur % NX, cj = Math.floor(cur / NX);
      if (ci === gi && cj === gj) break;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue;
        const a = ci + di, b = cj + dj;
        if (a < 0 || b < 0 || a >= NX || b >= NZ || blocked[idx(a, b)]) continue;
        if (di && dj && (blocked[idx(ci + di, cj)] || blocked[idx(ci, cj + dj)])) continue; // không cắt góc
        const ng = g[cur]! + Math.hypot(di, dj);
        if (ng < g[idx(a, b)]!) { g[idx(a, b)] = ng; from[idx(a, b)] = cur; open.push([ng + h(a, b), idx(a, b)]); }
      }
    }
    const raw: P[] = [];
    for (let c = idx(gi, gj); c !== -1 && raw.length < 2000; c = from[c]!) raw.push({ x: cx(c % NX), z: cz(Math.floor(c / NX)) });
    raw.reverse();
    if (!raw.length || from[idx(gi, gj)] === -1 && (si !== gi || sj !== gj)) return [{ x: gx, z: gz }];
    // làm thẳng: giữ điểm xa nhất còn nhìn thấy được
    const pts: P[] = [{ x: sx, z: sz }, ...raw.slice(1), { x: gx, z: gz }];
    const out: P[] = [];
    let a = 0;
    while (a < pts.length - 1) {
      let b = pts.length - 1;
      while (b > a + 1 && !clear(pts[a]!.x, pts[a]!.z, pts[b]!.x, pts[b]!.z)) b--;
      out.push(pts[b]!); a = b;
    }
    return out;
  }

  return { findPath, isBlocked: (x, z) => !!blocked[idx(...cell(x, z))] };
}
