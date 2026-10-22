import { describe, expect, it } from "vitest";
import type { NewEvent, OfficeEvent } from "@ai-office/shared";
import { useOffice, reduce } from "./store";

const ev = (e: NewEvent): OfficeEvent => ({ ts: 1, projectId: "p1", ...e }) as OfficeEvent;

describe("reduce", () => {
  const s0 = () => useOffice.getState();

  it("makes the sender walk to the recipient's desk and show a bubble", () => {
    const patch = reduce(s0(), ev({ type: "agent.message", from: "pm", to: "ba", text: "Viết PRD" }), 1000);
    expect(patch.agents!.pm.status).toBe("talking");
    expect(patch.agents!.pm.walkTo!.until).toBe(8000);
    expect(patch.agents!.pm.bubble!.text).toBe("Viết PRD");
  });

  it("does not move agents for messages from the CEO", () => {
    const patch = reduce(s0(), ev({ type: "agent.message", from: "ceo", to: "coo", text: "hi" }), 1000);
    expect(patch.agents!.coo.walkTo).toBeUndefined();
    expect(patch.feed).toHaveLength(1);
  });

  it("types on tool calls and resets everything when a new project starts", () => {
    const typing = reduce(s0(), ev({ type: "agent.tool_call", agent: "qa", tool: "run_command", summary: "$ npm test" }), 0);
    expect(typing.agents!.qa.status).toBe("typing");
    const other = reduce({ ...s0(), ...typing } as never, { ...ev({ type: "agent.thinking", agent: "pm" }), projectId: "p2" } as OfficeEvent, 0);
    expect(other.projectId).toBe("p2");
    expect(other.agents!.qa.status).toBe("idle");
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
