import fs from "node:fs";
import path from "node:path";
import { SAMPLE_MARKER } from "@ai-office/shared";
import type { Company } from "./company.js";
import { renderMockImage } from "./media.js";

/** Phát lại kịch bản mock của ngành nghề (không tốn token) qua đúng đường Event như agent thật. */
export async function runMock(c: Company, speed = 1) {
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms / speed));
  const bus = c.busFor();
  const { script, files } = c.template.mock;
  fs.writeFileSync(path.join(c.workspaceDir, SAMPLE_MARKER), "Sản phẩm mẫu do kịch bản mock ghi; không phải do agent tạo.\n");
  // Brief của CEO đã được Company.start() gửi cho entryRole; bỏ bước đầu của kịch bản để không phát trùng.
  const steps = script.filter((s, i) => !(i === 0 && "say" in s && s.say[0] === "ceo" && s.say[1] === c.template.entryRole));
  for (const s of steps) {
    while (c.isPaused && !c.isStopped) await sleep(200);
    if (c.isStopped) return;
    if ("say" in s) c.emitEvent({ type: "agent.message", from: s.say[0], to: s.say[1], text: s.say[2] });
    else if ("tool" in s) {
      // "ghi <path>" → ghi file mẫu thật vào workspace để mục Sản phẩm/preview có nội dung.
      const rel = s.tool[1] === "write_file" ? s.tool[2].replace(/^ghi /, "") : undefined;
      if (rel && files[rel] !== undefined) {
        const target = path.join(c.workspaceDir, rel);
        fs.mkdirSync(path.dirname(target), { recursive: true });
        fs.writeFileSync(target, files[rel]);
      }
      c.emitEvent({ type: "agent.tool_call", agent: s.tool[0], tool: s.tool[1], summary: s.tool[2] });
    }
    else if ("think" in s) c.emitEvent({ type: "agent.thinking", agent: s.think });
    else if ("idle" in s) c.emitEvent({ type: "agent.idle", agent: s.idle });
    else if ("phase" in s) bus.setPhase(c.template.phaseOwner, s.phase);
    else if ("approve" in s) await bus.requestApproval(...s.approve);
    else if ("post" in s) {
      if (!c.posts) continue;
      for (const im of s.post.images ?? []) {
        const target = path.join(c.workspaceDir, im.path);
        fs.mkdirSync(path.dirname(target), { recursive: true });
        fs.writeFileSync(target, await renderMockImage(im));
      }
      const tool = { content_review: "submit_post", revise_content: "review_post", design: "review_post", revise_design: "review_post", final_review: "attach_images", ready: "review_post", awaiting_ceo: "schedule_post" }[s.post.status];
      if (tool) c.emitEvent({ type: "agent.tool_call", agent: s.post.by, tool, summary: `bài #${s.post.id} → ${s.post.status}` });
      await c.posts.mockStep(s.post);
    }
    else await sleep(s.wait);
    if (!("wait" in s)) await sleep(350);
  }
}
