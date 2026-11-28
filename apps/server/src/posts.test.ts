import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import type { NewEvent } from "@ai-office/shared";
import { openDb } from "./db.js";
import { Media } from "./media.js";
import { PostBoard, fmtVn, parseVnTime, relativeVn } from "./posts.js";
import { FacebookPublisher } from "./facebook.js";

const NOW = Date.UTC(2026, 10, 28, 2, 0); // 09:00 giờ Việt Nam
const roles = { writer: "copywriter", designer: "designer", moderator: "social" };

function setup(opts: { approve?: boolean; publisher?: FacebookPublisher } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "posts-"));
  const ws = path.join(dir, "ws"), office = path.join(dir, "office");
  fs.mkdirSync(path.join(office, "assets"), { recursive: true });
  fs.mkdirSync(ws);
  const db = openDb(path.join(dir, "t.sqlite"));
  const media = new Media({ workspaceDir: ws, officeDir: office, imageBudget: 0 });
  const events: NewEvent[] = [], msgs: [string, string, string][] = [], approvals: { title: string; postId: number }[] = [];
  const board = new PostBoard({
    projectId: "p_00000001", officeId: "o_test", roles, db, media, publisher: opts.publisher, now: () => NOW,
    emit: (e) => events.push(e),
    send: (f, t, x) => msgs.push([f, t, x]),
    requestApproval: async (_f, title, _b, postId) => { approvals.push({ title, postId }); return { approved: opts.approve ?? true, note: opts.approve === false ? "Đổi sang buổi tối" : undefined }; },
  });
  return { board, media, db, events, msgs, approvals };
}
const draft = { title: "Mousse xoài", caption: "Mùa hè gọi tên mousse xoài", hashtags: ["#BanhMay"], layout: "single_portrait", imageBriefs: ["bánh"] };

describe("Vietnam time", () => {
  it("parses and formats UTC+7 and resolves mock relative times", () => {
    expect(parseVnTime("2026-11-28 09:00")).toBe(NOW);
    expect(fmtVn(NOW)).toBe("2026-11-28 09:00");
    expect(fmtVn(relativeVn("+1d 11:30", NOW))).toBe("2026-11-29 11:30");
    expect(() => parseVnTime("2026-02-30 10:00")).toThrow();
  });
});

describe("PostBoard workflow", () => {
  let s: ReturnType<typeof setup>;
  beforeEach(() => { s = setup(); });

  it("runs writer → moderator → designer → moderator → CEO → (simulated) schedule", async () => {
    const p = s.board.submit("copywriter", draft);
    expect(p).toMatchObject({ id: 1, status: "content_review" });
    expect(s.msgs.at(-1)!.slice(0, 2)).toEqual(["copywriter", "social"]);

    s.board.review("social", { id: 1, approved: true, note: "Đạt" });
    expect(s.board.get(1)!.status).toBe("design");
    expect(s.msgs.at(-1)![1]).toBe("designer");
    expect(s.msgs.at(-1)![2]).toContain("1080×1350");

    await s.media.compose("designer", { out: "posts/1/1.png", w: 1080, h: 1350, background: { color: "#f97316" }, texts: [] });
    await s.board.attach("designer", { id: 1, images: ["posts/1/1.png"] });
    expect(s.board.get(1)!.status).toBe("final_review");

    s.board.review("social", { id: 1, approved: true, note: "Ảnh đạt" });
    const out = await s.board.schedule("social", { id: 1, time: "2026-11-29 11:30", reason: "trước bữa trưa" });
    expect(out).toContain("mô phỏng");
    expect(s.approvals).toEqual([{ title: "Duyệt bài #1: Mousse xoài", postId: 1 }]);
    expect(s.board.get(1)).toMatchObject({ status: "scheduled", simulated: true, scheduledAt: parseVnTime("2026-11-29 11:30") });
    expect(s.db.posts("p_00000001")[0]!.status).toBe("scheduled");
    expect(s.events.filter((e) => e.type === "post.updated").length).toBeGreaterThanOrEqual(6);
  });

  it("enforces roles, states and exact image sizes", async () => {
    expect(() => s.board.submit("designer", draft)).toThrow(/copywriter/);
    expect(() => s.board.submit("copywriter", { ...draft, imageBriefs: ["a", "b"] })).toThrow(/đúng 1/);
    s.board.submit("copywriter", draft);
    expect(() => s.board.review("copywriter", { id: 1, approved: true, note: "x" })).toThrow(/social/);
    await expect(s.board.attach("designer", { id: 1, images: ["posts/1/1.png"] })).rejects.toThrow(/content_review/);
    s.board.review("social", { id: 1, approved: true, note: "ok" });
    await s.media.compose("designer", { out: "posts/1/1.png", w: 1200, h: 1200, background: {}, texts: [] });
    await expect(s.board.attach("designer", { id: 1, images: ["posts/1/1.png"] })).rejects.toThrow(/1200×1200.*1080×1350/);
    await expect(s.board.schedule("social", { id: 1, time: "2026-11-29 11:30", reason: "x" })).rejects.toThrow(/design/);
  });

  it("sends rejected posts back to the right person", async () => {
    s.board.submit("copywriter", draft);
    s.board.review("social", { id: 1, approved: false, note: "Thiếu giá" });
    expect(s.board.get(1)!.status).toBe("revise_content");
    expect(s.msgs.at(-1)!.slice(1)).toEqual(["copywriter", 'Bài #1 "Mousse xoài" cần sửa nội dung: Thiếu giá']);
    s.board.submit("copywriter", { ...draft, id: 1, caption: "Có giá 59k" });
    s.board.review("social", { id: 1, approved: true, note: "ok" });
    await s.media.compose("designer", { out: "posts/1/1.png", w: 1080, h: 1350, background: {}, texts: [] });
    await s.board.attach("designer", { id: 1, images: ["posts/1/1.png"] });
    s.board.review("social", { id: 1, approved: false, note: "Chữ mờ" });
    expect(s.board.get(1)!.status).toBe("revise_design");
    await s.board.attach("designer", { id: 1, images: ["posts/1/1.png"] });
    s.board.review("social", { id: 1, approved: false, note: "Sai giá", sendBackTo: "writer" });
    expect(s.board.get(1)!.status).toBe("revise_content");
  });

  it("returns CEO-rejected posts to final review and rejects past times", async () => {
    const r = setup({ approve: false });
    r.board.submit("copywriter", draft);
    r.board.review("social", { id: 1, approved: true, note: "ok" });
    await r.media.compose("designer", { out: "posts/1/1.png", w: 1080, h: 1350, background: {}, texts: [] });
    await r.board.attach("designer", { id: 1, images: ["posts/1/1.png"] });
    r.board.review("social", { id: 1, approved: true, note: "ok" });
    await expect(r.board.schedule("social", { id: 1, time: "2026-11-27 11:30", reason: "x" })).rejects.toThrow(/đã qua/);
    expect(await r.board.schedule("social", { id: 1, time: "2026-11-29 11:30", reason: "x" })).toContain("TỪ CHỐI");
    expect(r.board.get(1)).toMatchObject({ status: "final_review" });
    expect(r.board.get(1)!.notes.at(-1)).toMatchObject({ by: "ceo", kind: "ceo_reject", text: "Đổi sang buổi tối" });
  });

  it("publishes to Facebook when configured and records the post id", async () => {
    const http = (async (url: string) => new Response(JSON.stringify({ id: url.endsWith("/feed") ? "P_1" : "PH" }))) as unknown as typeof fetch;
    const r = setup({ publisher: new FacebookPublisher({ pageId: "PAGE", token: "t", version: "v27.0" }, http) });
    r.board.submit("copywriter", draft);
    r.board.review("social", { id: 1, approved: true, note: "ok" });
    await r.media.compose("designer", { out: "posts/1/1.png", w: 1080, h: 1350, background: {}, texts: [] });
    await r.board.attach("designer", { id: 1, images: ["posts/1/1.png"] });
    r.board.review("social", { id: 1, approved: true, note: "ok" });
    expect(await r.board.schedule("social", { id: 1, time: "2026-11-29 11:30", reason: "x" })).toContain("P_1");
    expect(r.board.get(1)).toMatchObject({ status: "scheduled", fbPostId: "P_1", simulated: false });
    expect(await r.board.history()).toContain("chưa tới giờ đăng");
  });
});
