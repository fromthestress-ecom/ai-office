import { describe, expect, it } from "vitest";
import { TEMPLATES, roleList } from "@ai-office/shared";
import { buildLayout, layoutFor, navFor, seatOf, visitSpot, type Layout } from "./index";
import { deskBox, MAX_LIGHTS } from "./assemble";
import { KITS } from "./rooms";

const overlap = (a: number[], b: number[]) => a[0]! < b[2]! && b[0]! < a[2]! && a[1]! < b[3]! && b[1]! < a[3]!;

/** Bố cục ở dạng dùng thật (preset hoặc sinh tự động) + bản sinh tự động của mọi ngành. */
const cases: [string, Layout, (typeof TEMPLATES)[number]][] = TEMPLATES.flatMap((t) => [
  [`${t.id}`, layoutFor(t), t] as [string, Layout, typeof t],
  ...(JSON.stringify(layoutFor(t)) !== JSON.stringify(buildLayout(t)) ? [[`${t.id} (auto)`, buildLayout(t), t] as [string, Layout, typeof t]] : []),
]);

describe.each(cases)("layout %s", (_name, l, t) => {
  it("fits inside the city block and has a desk for every role", () => {
    const { x0, x1, z0, z1 } = l.bounds;
    expect(x0).toBeGreaterThanOrEqual(-18);
    expect(x1).toBeLessThanOrEqual(18);
    expect(z0).toBeGreaterThanOrEqual(-13);
    expect(z1).toBeLessThanOrEqual(18);
    for (const r of roleList(t)) expect(l.desks[r.id], r.id).toBeDefined();
    for (const d of Object.values(l.desks)) {
      expect(d.x - 1).toBeGreaterThan(x0);
      expect(d.x + 1).toBeLessThan(x1);
      expect(d.z - 1).toBeGreaterThan(z0);
      expect(d.z + 1.5).toBeLessThan(z1);
    }
  });

  it("does not overlap desks with each other or with room furniture", () => {
    const desks = Object.entries(l.desks);
    for (let i = 0; i < desks.length; i++) for (let j = i + 1; j < desks.length; j++) {
      expect(overlap(deskBox(desks[i]![1]), deskBox(desks[j]![1])), `${desks[i]![0]} × ${desks[j]![0]}`).toBe(false);
    }
    // Bàn lễ tân cố ý nằm sát sau quầy, nên bỏ qua vật cản của sảnh với bàn đó.
    const reception = new Set(roleList(t).filter((r) => r.desk.kind === "reception").map((r) => r.id));
    for (const room of l.rooms) for (const o of KITS[room.kind].obstacles(room, l.bounds)) {
      for (const [id, d] of desks) if (!(room.kind === "lobby" && reception.has(id))) expect(overlap(deskBox(d), o), `${id} × ${room.kind}`).toBe(false);
    }
  });

  it("lets every agent walk from the lobby to every seat, colleague and idle spot", () => {
    const nav = navFor(l);
    const lobby = l.rooms.find((r) => r.kind === "lobby")!;
    const start = { x: lobby.x, z: lobby.z + 1.6 };
    expect(nav.isBlocked(start.x, start.z)).toBe(false);
    const targets = [
      ...roleList(t).map((r) => ({ name: `seat ${r.id}`, ...seatOf(l, r.id) })),
      ...roleList(t).map((r) => ({ name: `visit ${r.id}`, ...visitSpot(l, r.id) })),
      ...l.pois,
    ];
    for (const g of targets) {
      const path = nav.findPath(start.x, start.z, g.x, g.z);
      const end = path[path.length - 1]!;
      expect(Math.hypot(end.x - g.x, end.z - g.z), g.name).toBeLessThan(0.5);
      // đường đi không xuyên vật cản (trừ điểm đầu/cuối có thể nằm sát ghế)
      for (const p of path.slice(0, -1)) expect(nav.isBlocked(p.x, p.z), `${g.name} via ${p.x.toFixed(1)},${p.z.toFixed(1)}`).toBe(false);
    }
  });

  it("caps point lights and labels every department zone", () => {
    expect(l.lights.length).toBeLessThanOrEqual(MAX_LIGHTS);
    for (const d of t.departments) expect(l.zones.some((z) => z.deptId === d.id && z.label), d.id).toBe(true);
    expect(l.pois.length).toBeGreaterThanOrEqual(3);
  });
});

describe("buildLayout", () => {
  it("is deterministic", () => {
    for (const t of TEMPLATES) expect(JSON.stringify(buildLayout(t))).toBe(JSON.stringify(buildLayout(t)));
  });
  it("adds a server room only when the industry needs one", () => {
    for (const t of TEMPLATES) expect(buildLayout(t).rooms.some((r) => r.kind === "server")).toBe(!!t.facilities.serverRoom);
  });
});
