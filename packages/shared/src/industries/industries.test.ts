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
