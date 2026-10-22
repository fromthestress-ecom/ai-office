import { MOCK_FILES, MOCK_SCRIPT, type CeoCommand, type OfficeEvent, type NewEvent } from "@ai-office/shared";
import { useOffice } from "./store";

/** Demo chạy hoàn toàn trong trình duyệt: phát lại kịch bản mock qua đúng đường Event như server. */
let run = 0;                       // tăng mỗi lần bắt đầu dự án mới để huỷ kịch bản cũ
let paused = false;
const approvals = new Map<string, () => void>();
let projectId = "demo_0";

/** Sản phẩm mẫu của demo (trong bộ nhớ): đường dẫn → nội dung + thời điểm ghi. */
export const demoFiles = new Map<string, { text: string; mtime: number }>();
export const demoProjectId = () => projectId;

const emit = (e: NewEvent) => useOffice.getState().apply({ ...e, ts: Date.now(), projectId } as OfficeEvent);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function startDemo(brief = "Làm landing page cho tiệm cà phê") {
  const me = ++run;
  paused = false;
  approvals.clear();
  demoFiles.clear();
  projectId = `demo_${me}`;
  void play(me, brief);
}

async function play(me: number, brief: string) {
  let first = true;
  for (const s of MOCK_SCRIPT) {
    while (paused && me === run) await sleep(200);
    if (me !== run) return;
    if ("say" in s) {
      emit({ type: "agent.message", from: s.say[0], to: s.say[1], text: first ? brief : s.say[2] });
      first = false;
    } else if ("tool" in s) {
      const rel = s.tool[1] === "write_file" ? s.tool[2].replace(/^ghi /, "") : undefined;
      if (rel && MOCK_FILES[rel] !== undefined) demoFiles.set(rel, { text: MOCK_FILES[rel], mtime: Date.now() });
      emit({ type: "agent.tool_call", agent: s.tool[0], tool: s.tool[1], summary: s.tool[2] });
    }
    else if ("think" in s) emit({ type: "agent.thinking", agent: s.think });
    else if ("idle" in s) emit({ type: "agent.idle", agent: s.idle });
    else if ("phase" in s) emit({ type: "project.phase", phase: s.phase });
    else if ("approve" in s) {
      const id = `ap_${me}_${approvals.size}_${Date.now()}`;
      emit({ type: "approval.requested", id, from: s.approve[0], title: s.approve[1], body: s.approve[2] });
      await new Promise<void>((resolve) => approvals.set(id, resolve));
      if (me !== run) return;
    } else await sleep(s.wait);
    if (!("wait" in s)) await sleep(450);
  }
}

export function demoCommand(c: CeoCommand) {
  switch (c.type) {
    case "project.create": startDemo(c.brief); break;
    case "ceo.message":
      emit({ type: "agent.message", from: "ceo", to: "coo", text: c.text });
      setTimeout(() => emit({ type: "agent.message", from: "coo", to: "ceo", text: "Linh đã ghi nhận. (Đây là bản demo nên chưa có agent thật trả lời.)" }), 900);
      break;
    case "approval.resolve": {
      const done = approvals.get(c.id);
      if (!done) break;
      approvals.delete(c.id);
      emit({ type: "approval.resolved", id: c.id, approved: c.approved, note: c.note });
      done();
      break;
    }
    case "project.pause": paused = true; emit({ type: "system", level: "info", text: "Đã tạm dừng." }); break;
    case "project.resume": paused = false; emit({ type: "system", level: "info", text: "Tiếp tục." }); break;
    case "project.stop":
      run++;                                  // huỷ kịch bản đang chạy
      for (const done of approvals.values()) done();
      approvals.clear();
      emit({ type: "system", level: "warn", text: "CEO dừng dự án." });
      break;
  }
}
