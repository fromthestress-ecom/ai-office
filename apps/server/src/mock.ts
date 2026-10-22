import { MOCK_SCRIPT as SCRIPT } from "@ai-office/shared";
import type { Company } from "./company.js";

export async function runMock(c: Company, speed = 1) {
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms / speed));
  const bus = c.busFor();
  for (const s of SCRIPT) {
    if ("say" in s) c.emitEvent({ type: "agent.message", from: s.say[0], to: s.say[1], text: s.say[2] });
    else if ("tool" in s) c.emitEvent({ type: "agent.tool_call", agent: s.tool[0], tool: s.tool[1], summary: s.tool[2] });
    else if ("think" in s) c.emitEvent({ type: "agent.thinking", agent: s.think });
    else if ("idle" in s) c.emitEvent({ type: "agent.idle", agent: s.idle });
    else if ("phase" in s) bus.setPhase("pm", s.phase);
    else if ("approve" in s) await bus.requestApproval(...s.approve);
    else await sleep(s.wait);
    if (!("wait" in s)) await sleep(350);
  }
}
