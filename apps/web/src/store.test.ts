import { describe, expect, it } from "vitest";
import type { NewEvent, OfficeEvent } from "@ai-office/shared";
import { useOffice, reduce } from "./store";

const ev = (e: NewEvent): OfficeEvent => ({ ts: 1, projectId: "p1", ...e }) as OfficeEvent;

describe("reduce", () => {
  const s0 = () => useOffice.getState();

  it("makes the sender walk to the recipient's desk and show a bubble", () => {
    const patch = reduce(s0(), ev({ type: "agent.message", from: "pm", to: "ba", text: "Viết PRD" }), 1000);
    expect(patch.agents!.pm!.status).toBe("talking");
    expect(patch.agents!.pm!.walkTo!.until).toBe(8000);
    expect(patch.agents!.pm!.bubble!.text).toBe("Viết PRD");
  });

  it("does not move agents for messages from the CEO", () => {
    const patch = reduce(s0(), ev({ type: "agent.message", from: "ceo", to: "coo", text: "hi" }), 1000);
    expect(patch.agents!.coo!.walkTo).toBeUndefined();
    expect(patch.feed).toHaveLength(1);
  });

  it("types on tool calls and resets everything when a new project starts", () => {
    const typing = reduce(s0(), ev({ type: "agent.tool_call", agent: "qa", tool: "run_command", summary: "$ npm test" }), 0);
    expect(typing.agents!.qa!.status).toBe("typing");
    const other = reduce({ ...s0(), ...typing } as never, { ...ev({ type: "agent.thinking", agent: "pm" }), projectId: "p2" } as OfficeEvent, 0);
    expect(other.projectId).toBe("p2");
    expect(other.agents!.qa!.status).toBe("idle");
  });

  it("tracks approvals until resolved", () => {
    const added = reduce(s0(), ev({ type: "approval.requested", id: "a1", from: "pm", title: "t", body: "b" }));
    expect(added.approvals).toHaveLength(1);
    const gone = reduce({ ...s0(), ...added } as never, ev({ type: "approval.resolved", id: "a1", approved: true }));
    expect(gone.approvals).toHaveLength(0);
  });

  it("bumps filesTick only when files may have changed", () => {
    const t0 = s0().filesTick;
    const w = reduce(s0(), ev({ type: "agent.tool_call", agent: "ba", tool: "write_file", summary: "ghi docs/PRD.md" }));
    expect(w.filesTick).toBe(t0 + 1);
    const r = reduce(s0(), ev({ type: "agent.tool_call", agent: "ba", tool: "list_tasks", summary: "xem task board" }));
    expect(r.filesTick).toBe(t0);
    const p = reduce(s0(), ev({ type: "project.phase", phase: "design" }));
    expect(p.filesTick).toBe(t0 + 1);
  });
});

describe("offices & industries", () => {
  const offices = [
    { id: "o_soft", industry: "software", name: "Soft", createdAt: 2 },
    { id: "o_mkt", industry: "marketing", name: "Mkt", createdAt: 1 },
  ];
  const at = (projectId: string, e: NewEvent): OfficeEvent => ({ ts: 1, projectId, ...e }) as OfficeEvent;

  it("selecting an office loads its industry's staff and first phase", () => {
    useOffice.getState().setOffices(offices, []);
    useOffice.getState().selectOffice("o_mkt");
    const s = useOffice.getState();
    expect(s.templateId).toBe("marketing");
    expect(Object.keys(s.agents)).toContain("copywriter");
    expect(s.agents.frontend).toBeUndefined();
    expect(s.phase).toBe("intake");
  });

  it("ignores events from projects of another office (and of unknown offices)", () => {
    useOffice.getState().setOffices(offices, [{ id: "p_soft", officeId: "o_soft" }]);
    useOffice.getState().selectOffice("o_mkt");
    const s = useOffice.getState();
    expect(reduce(s, at("p_soft", { type: "agent.thinking", agent: "pm" }))).toEqual({});
    expect(reduce(s, at("p_unknown", { type: "agent.thinking", agent: "pm" }))).toEqual({});
    const created = reduce(s, at("p_new", { type: "project.created", officeId: "o_soft", industry: "software", brief: "x" }));
    expect(created).toEqual({ projectOffice: expect.objectContaining({ p_new: "o_soft" }) });
    const mine = reduce(s, at("p_m", { type: "project.created", officeId: "o_mkt", industry: "marketing", brief: "x" }));
    expect(mine.projectId).toBe("p_m");
  });

  it("drops unknown agents without crashing and labels phases from the template", () => {
    useOffice.getState().setOffices(offices, [{ id: "p_m", officeId: "o_mkt" }]);
    useOffice.getState().selectOffice("o_mkt");
    const s = useOffice.getState();
    const p = reduce(s, at("p_m", { type: "agent.tool_call", agent: "frontend", tool: "write_file", summary: "x" }));
    expect(p.agents!.frontend).toBeUndefined();
    const u = reduce(s, at("p_m", { type: "usage", agent: "ghost", inputTokens: 1, outputTokens: 1, totalTokens: 2 }));
    expect(u.totalTokens).toBe(2);
    const ph = reduce(s, at("p_m", { type: "project.phase", phase: "strategy" }));
    expect(ph.feed!.at(-1)!.text).toBe("Giai đoạn: Kế hoạch nội dung");
  });
});
