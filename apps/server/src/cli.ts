import readline from "node:readline/promises";
import { TEMPLATES, displayName, getTemplate, hasTemplate, phaseLabel, type OfficeEvent } from "@ai-office/shared";
import { Manager } from "./manager.js";

const args = process.argv.slice(2);
const mock = args.includes("--mock");
const auto = args.includes("--auto-approve");
const opt = (k: string) => args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3);
const industry = opt("industry");
const officeArg = opt("office");
const brief = args.filter((a) => !a.startsWith("--")).join(" ").trim();
if (!brief || (industry && !hasTemplate(industry))) {
  console.error('Usage: pnpm cli [--mock] [--auto-approve] [--industry=<ngành>] [--office=<id>] "yêu cầu của CEO"');
  console.error(`Ngành: ${TEMPLATES.map((t) => t.id).join(", ")}`);
  process.exit(1);
}

const mgr = new Manager({ forceMock: mock });
console.log(`[AI Office] chế độ: ${mgr.mock ? "MOCK" : "Claude thật"}`);
const rl = readline.createInterface({ input: process.stdin, output: process.stdout });

let company!: Awaited<ReturnType<typeof mgr.create>>;
const onEvent = async (e: OfficeEvent) => {
  switch (e.type) {
    case "agent.message": console.log(`💬 ${name(e.from)} → ${name(e.to)}: ${e.text.slice(0, 300)}`); break;
    case "agent.tool_call": console.log(`🔧 ${name(e.agent)}: ${e.tool} ${e.summary}`); break;
    case "task.updated": console.log(`📋 #${e.task.id} [${e.task.status}] ${e.task.title} (${e.task.assignee})`); break;
    case "project.phase": console.log(`🚩 giai đoạn: ${phaseLabel(company.template, e.phase)} (${e.phase})`); break;
    case "usage": if (e.totalTokens % 5 < 1) console.log(`   tokens: ${e.totalTokens}`); break;
    case "post.updated": console.log(`📰 bài #${e.post.id} [${e.post.status}] ${e.post.title}${e.post.notes.at(-1) ? ` — ${e.post.notes.at(-1)!.text.slice(0, 120)}` : ""}`); break;
    case "system": console.log(`⚙️  [${e.level}] ${e.text}`); break;
    case "approval.requested": {
      console.log(`\n✅ CẦN DUYỆT (${name(e.from)}): ${e.title}\n${e.body}\n`);
      const ans = auto ? "y" : (await rl.question("Duyệt? (y/n + ghi chú): ")).trim();
      company.resolveApproval(e.id, /^y/i.test(ans), ans.slice(1).trim() || undefined);
      break;
    }
  }
};
const office = officeArg ? mgr.db.getOffice(officeArg) : mgr.defaultOffice(industry);
if (!office) { console.error(`Không có văn phòng ${officeArg}`); process.exit(1); }
console.log(`[AI Office] văn phòng: ${office.name} (${getTemplate(office.industry).name}, ${office.id})`);
const name = (r: string) => displayName(getTemplate(office.industry), r);
await mgr.create(brief, { officeId: office.id, onReady: (c) => { company = c; c.on("event", onEvent); } });

await company.whenIdle();
console.log(`\nXong. Workspace: ${company.workspaceDir}`);
rl.close();
process.exit(0);
