import readline from "node:readline/promises";
import { ROLES } from "@ai-office/agents";
import type { OfficeEvent } from "@ai-office/shared";
import { Manager } from "./manager.js";

const args = process.argv.slice(2);
const mock = args.includes("--mock");
const auto = args.includes("--auto-approve");
const brief = args.filter((a) => !a.startsWith("--")).join(" ").trim();
if (!brief) {
  console.error('Usage: pnpm cli [--mock] [--auto-approve] "yêu cầu của CEO"');
  process.exit(1);
}

const mgr = new Manager({ forceMock: mock });
console.log(`[AI Office] chế độ: ${mgr.mock ? "MOCK" : "Claude thật"}`);
const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const name = (r: string) => (r === "ceo" ? "CEO" : ROLES[r as keyof typeof ROLES]?.name ?? r);

let company!: Awaited<ReturnType<typeof mgr.create>>;
const onEvent = async (e: OfficeEvent) => {
  switch (e.type) {
    case "agent.message": console.log(`💬 ${name(e.from)} → ${name(e.to)}: ${e.text.slice(0, 300)}`); break;
    case "agent.tool_call": console.log(`🔧 ${name(e.agent)}: ${e.tool} ${e.summary}`); break;
    case "task.updated": console.log(`📋 #${e.task.id} [${e.task.status}] ${e.task.title} (${e.task.assignee})`); break;
    case "project.phase": console.log(`🚩 giai đoạn: ${e.phase}`); break;
    case "usage": if (e.totalTokens % 5 < 1) console.log(`   tokens: ${e.totalTokens}`); break;
    case "system": console.log(`⚙️  [${e.level}] ${e.text}`); break;
    case "approval.requested": {
      console.log(`\n✅ CẦN DUYỆT (${name(e.from)}): ${e.title}\n${e.body}\n`);
      const ans = auto ? "y" : (await rl.question("Duyệt? (y/n + ghi chú): ")).trim();
      company.resolveApproval(e.id, /^y/i.test(ans), ans.slice(1).trim() || undefined);
      break;
    }
  }
};
await mgr.create(brief, (c) => { company = c; c.on("event", onEvent); });

await company.whenIdle();
console.log(`\nXong. Workspace: ${company.workspaceDir}`);
rl.close();
process.exit(0);
