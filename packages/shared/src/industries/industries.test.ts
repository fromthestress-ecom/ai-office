import { describe, expect, it } from "vitest";
import { OfficeEvent, CeoCommand } from "../index";
import { TEMPLATES, getTemplate, roleList, validateTemplate, phaseIds } from "./index";

describe("industry templates", () => {
  it.each(TEMPLATES.map((t) => [t.id, t] as const))("%s is consistent", (_id, t) => {
    expect(validateTemplate(t)).toEqual([]);
  });

  it("every industry has the shared core roles", () => {
    for (const t of TEMPLATES) {
      const ids = roleList(t).map((r) => r.id);
      expect(ids).toEqual(expect.arrayContaining(["coo", "receptionist", "pm"]));
      expect(t.departments.filter((d) => d.core).length).toBe(2);
    }
  });

  // Id đã phát hành không được đổi: dự án cũ trong DB tham chiếu tới chúng.
  it("keeps the published software ids stable", () => {
    const t = getTemplate("software");
    expect(roleList(t).map((r) => r.id).sort()).toEqual(
      ["ba", "backend", "coo", "designer", "devops", "frontend", "pm", "qa", "receptionist", "tech_lead"]);
    expect(phaseIds(t)).toEqual(["intake", "spec", "design", "build", "qa", "release", "done"]);
    expect(roleList(t).find((r) => r.id === "pm")!.name).toBe("Hùng");
  });

  it("falls back to software for unknown ids", () => {
    expect(getTemplate("nope").id).toBe("software");
    expect(getTemplate(undefined).id).toBe("software");
  });

  it("validator catches broken templates", () => {
    const t = getTemplate("software");
    const bad = { ...t, entryRole: "ghost", phases: t.phases.slice(0, -1), mock: { ...t.mock, script: [{ think: "ghost" }] } };
    const errs = validateTemplate(bad);
    expect(errs.some((e) => e.includes("entryRole"))).toBe(true);
    expect(errs.some((e) => e.includes('"done"'))).toBe(true);
    expect(errs.some((e) => e.includes("ghost"))).toBe(true);
  });
});

describe("wire schemas", () => {
  it("accepts any well-formed role/phase id and rejects malformed ones", () => {
    const ok = OfficeEvent.safeParse({ ts: 1, projectId: "p", type: "agent.thinking", agent: "copywriter" });
    expect(ok.success).toBe(true);
    const bad = OfficeEvent.safeParse({ ts: 1, projectId: "p", type: "agent.thinking", agent: "Bad Id!" });
    expect(bad.success).toBe(false);
    expect(OfficeEvent.safeParse({ ts: 1, projectId: "p", type: "project.phase", phase: "strategy" }).success).toBe(true);
  });

  it("parses office commands", () => {
    expect(CeoCommand.safeParse({ type: "office.create", industry: "marketing", name: "  Agency A " }).success).toBe(true);
    expect(CeoCommand.safeParse({ type: "office.create", industry: "marketing", name: "" }).success).toBe(false);
    expect(CeoCommand.safeParse({ type: "project.create", brief: "x" }).success).toBe(true);
  });
});

describe("facebook skills", () => {
  it("lists every layout with exact sizes from the article", async () => {
    const { FB_LAYOUTS, fbLayout, skillText } = await import("./index");
    expect(fbLayout("single_portrait")!.images).toEqual([{ w: 1080, h: 1350, role: "main" }]);
    expect(fbLayout("three_main_landscape")!.images.map((i) => `${i.w}x${i.h}`)).toEqual(["1920x960", "1920x1920", "1920x1920"]);
    expect(fbLayout("five_portrait")!.images).toHaveLength(5);
    for (const l of FB_LAYOUTS) expect(skillText("fb_image_sizes")).toContain(l.id);
    expect(skillText("fb_posting_time")).toContain("Asia/Ho_Chi_Minh");
  });

  it("marketing runs the fanpage team", () => {
    const t = getTemplate("marketing");
    expect(t.social).toEqual({ platform: "facebook", writer: "copywriter", designer: "designer", moderator: "social" });
    expect(roleList(t)).toHaveLength(9);
    expect(roleList(t).find((r) => r.id === "social")!.skills).toEqual(["fb_image_sizes", "fb_posting_time"]);
  });

  it("validator rejects social tools without social and mock images that break the layout", () => {
    const t = getTemplate("marketing");
    expect(validateTemplate({ ...t, social: undefined }).some((e) => e.includes("social"))).toBe(true);
    const badMock = { ...t, mock: { ...t.mock, script: [
      { post: { id: 9, by: "copywriter", status: "content_review", layout: "single_square" } },
      { post: { id: 9, by: "designer", status: "final_review", images: [{ path: "a.png", w: 100, h: 100, bg: ["#000", "#fff"] as [string, string], text: "x" }] } },
    ] } };
    expect(validateTemplate(badMock).some((e) => e.includes("không khớp layout"))).toBe(true);
  });
});
