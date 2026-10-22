import type { RoleId, ProjectPhase } from "@ai-office/shared";
import type { Company } from "./company.js";

type Step =
  | { say: [from: RoleId | "ceo", to: RoleId | "ceo", text: string] }
  | { tool: [agent: RoleId, tool: string, summary: string] }
  | { think: RoleId }
  | { idle: RoleId }
  | { phase: ProjectPhase }
  | { approve: [from: RoleId, title: string, body: string] }
  | { wait: number };

/** Kịch bản giả lập cho phát triển UI 3D mà không tốn token. Đi qua đúng đường Event như agent thật. */
const SCRIPT: Step[] = [
  { say: ["ceo", "coo", "Làm landing page cho tiệm cà phê"] },
  { think: "coo" }, { wait: 800 },
  { say: ["coo", "pm", "CEO cần landing page tiệm cà phê. Lập backlog giúp chị."] },
  { idle: "coo" }, { think: "pm" }, { wait: 800 },
  { tool: ["pm", "create_task", 'task "Viết PRD" → ba'] },
  { say: ["pm", "ba", "Viết PRD ngắn cho landing page cà phê."] },
  { idle: "pm" }, { think: "ba" }, { wait: 800 },
  { tool: ["ba", "write_file", "ghi docs/PRD.md"] }, { wait: 1200 },
  { say: ["ba", "pm", "PRD xong tại docs/PRD.md."] }, { idle: "ba" },
  { phase: "spec" },
  { approve: ["pm", "Duyệt PRD", "Xem docs/PRD.md — bản PRD landing page tiệm cà phê."] },
  { phase: "design" }, { say: ["pm", "designer", "Thiết kế giao diện theo PRD."] },
  { think: "designer" }, { tool: ["designer", "write_file", "ghi docs/DESIGN.md"] }, { wait: 1200 },
  { say: ["designer", "frontend", "Design tokens ở src/styles/tokens.css."] }, { idle: "designer" },
  { phase: "build" }, { think: "frontend" },
  { say: ["frontend", "tech_lead", "Anh review PR giúp em."] },
  { tool: ["frontend", "write_file", "ghi src/index.html"] }, { wait: 1200 },
  { tool: ["frontend", "run_command", "$ npm run build"] }, { wait: 1200 }, { idle: "frontend" },
  { phase: "qa" }, { think: "qa" }, { tool: ["qa", "run_command", "$ node test.js"] }, { wait: 1200 },
  { say: ["qa", "pm", "Pass: build OK, 6/6 tiêu chí nghiệm thu."] }, { idle: "qa" },
  { phase: "release" }, { think: "devops" }, { tool: ["devops", "write_file", "ghi README.md"] }, { wait: 1000 },
  { idle: "devops" },
  { approve: ["pm", "Duyệt release", "Bản build sẵn sàng. Xem README.md để chạy cục bộ."] },
  { phase: "done" }, { say: ["coo", "ceo", "Xong! Landing page đã sẵn sàng trong workspaces/."] },
];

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
