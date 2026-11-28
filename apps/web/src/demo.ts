import { getTemplate, hasTemplate, type CeoCommand, type NewEvent, type Office, type OfficeEvent } from "@ai-office/shared";
import { useOffice } from "./store";

/** Demo chạy hoàn toàn trong trình duyệt: phát lại kịch bản mock của ngành qua đúng đường Event như server. */
let run = 0;                       // tăng mỗi lần bắt đầu dự án mới để huỷ kịch bản cũ
let paused = false;
const approvals = new Map<string, () => void>();
let projectId = "demo_0";

/** Sản phẩm mẫu của demo (trong bộ nhớ): đường dẫn → nội dung + thời điểm ghi. */
export const demoFiles = new Map<string, { text: string; mtime: number }>();
export const demoProjectId = () => projectId;

const emit = (e: NewEvent) => useOffice.getState().apply({ ...e, ts: Date.now(), projectId } as OfficeEvent);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Văn phòng của demo lưu trong localStorage của trình duyệt.
const KEY = "ai-office.demoOffices";
function loadOffices(): Office[] {
  try { return (JSON.parse(localStorage.getItem(KEY) ?? "[]") as Office[]).filter((o) => hasTemplate(o.industry)); } catch { return []; }
}
function saveOffices(list: Office[]) { try { localStorage.setItem(KEY, JSON.stringify(list)); } catch { /* bỏ qua */ } }

function createOffice(industry: string, name: string): Office {
  const office: Office = { id: `o_demo${Date.now().toString(16).slice(-6)}`, industry, name: name.trim(), createdAt: Date.now() };
  const list = [office, ...loadOffices()];
  saveOffices(list);
  useOffice.getState().setOffices(list);
  useOffice.getState().selectOffice(office.id);
  return office;
}

/** Khởi động demo: nạp văn phòng đã lưu; ?industry=<id> tạo sẵn văn phòng ngành đó (bỏ qua màn chọn ngành). */
export function startDemo() {
  const st = useOffice.getState();
  const industry = new URLSearchParams(location.search).get("industry");
  const list = loadOffices();
  if (industry && hasTemplate(industry)) {
    const existing = list.find((o) => o.industry === industry);
    st.setOffices(list);
    if (existing) st.selectOffice(existing.id);
    else createOffice(industry, getTemplate(industry).name);
  } else st.setOffices(list);
  const office = useOffice.getState().officeId;
  if (office && new URLSearchParams(location.search).has("autoplay")) startProject(getTemplate(useOffice.getState().templateId).sampleBriefs[0] ?? "");
}

function startProject(brief: string) {
  const st = useOffice.getState();
  if (!st.officeId) return;
  const me = ++run;
  paused = false;
  approvals.clear();
  demoFiles.clear();
  projectId = `demo_${me}`;
  void play(me, st.officeId, st.templateId, brief);
}

async function play(me: number, officeId: string, templateId: string, brief: string) {
  const t = getTemplate(templateId);
  emit({ type: "project.created", officeId, industry: t.id, brief });
  emit({ type: "project.phase", phase: t.phases[0]!.id });
  let first = true;
  for (const s of t.mock.script) {
    while (paused && me === run) await sleep(200);
    if (me !== run) return;
    if ("say" in s) {
      emit({ type: "agent.message", from: s.say[0], to: s.say[1], text: first && s.say[0] === "ceo" ? brief : s.say[2] });
      first = false;
    } else if ("tool" in s) {
      const rel = s.tool[1] === "write_file" ? s.tool[2].replace(/^ghi /, "") : undefined;
      const text = rel !== undefined ? t.mock.files[rel] : undefined;
      if (rel && text !== undefined) demoFiles.set(rel, { text, mtime: Date.now() });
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
    case "office.create": if (hasTemplate(c.industry)) createOffice(c.industry, c.name); break;
    case "project.create": startProject(c.brief); break;
    case "ceo.message": {
      const t = getTemplate(useOffice.getState().templateId);
      const entry = t.departments.flatMap((d) => d.roles).find((r) => r.id === t.entryRole);
      emit({ type: "agent.message", from: "ceo", to: t.entryRole, text: c.text });
      setTimeout(() => emit({ type: "agent.message", from: t.entryRole, to: "ceo", text: `${entry?.name ?? "Mình"} đã ghi nhận. (Đây là bản demo nên chưa có agent thật trả lời.)` }), 900);
      break;
    }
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
