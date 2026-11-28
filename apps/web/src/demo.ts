import { getTemplate, hasTemplate, type CeoCommand, type MockImage, type MockPost, type NewEvent, type Office, type OfficeEvent, type Post } from "@ai-office/shared";
import { useOffice } from "./store";

/** Demo chạy hoàn toàn trong trình duyệt: phát lại kịch bản mock của ngành qua đúng đường Event như server. */
let run = 0;                       // tăng mỗi lần bắt đầu dự án mới để huỷ kịch bản cũ
let paused = false;
const approvals = new Map<string, (d?: { approved: boolean; note?: string }) => void>();
let projectId = "demo_0";

/** Sản phẩm mẫu của demo (trong bộ nhớ): đường dẫn → nội dung + thời điểm ghi. */
export const demoFiles = new Map<string, { text: string; mtime: number }>();
export const demoProjectId = () => projectId;
/** Ảnh mẫu của demo: đường dẫn → data URL (SVG vẽ gradient + chữ). */
export const demoImages = new Map<string, string>();
const demoPosts = new Map<number, Post>();

const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
/** Ảnh mẫu dạng SVG (tương đương ảnh server vẽ bằng canvas trong chế độ mock). */
export function mockImageSvg(m: MockImage): string {
  const size = Math.round(Math.min(m.w, m.h) * 0.09);
  const words = m.text.split(" "), lines: string[] = [];
  const max = Math.max(6, Math.floor((m.w * 0.8) / (size * 0.55)));
  for (const w of words) { const last = lines.at(-1); if (last !== undefined && (last + " " + w).length <= max) lines[lines.length - 1] = last + " " + w; else lines.push(w); }
  const y0 = m.h * 0.45 - ((lines.length - 1) * size * 1.25) / 2;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${m.w}" height="${m.h}" viewBox="0 0 ${m.w} ${m.h}">` +
    `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${m.bg[0]}"/><stop offset="1" stop-color="${m.bg[1]}"/></linearGradient></defs>` +
    `<rect width="100%" height="100%" fill="url(#g)"/>` +
    lines.map((l, i) => `<text x="50%" y="${y0 + i * size * 1.25}" text-anchor="middle" dominant-baseline="middle" font-family="'Be Vietnam Pro',system-ui,sans-serif" font-weight="700" font-size="${size}" fill="#fff">${esc(l)}</text>`).join("") +
    `</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/** "+Nd HH:mm" → giờ cụ thể (giờ Việt Nam) tính từ hôm nay. */
function relativeVn(spec: string): number {
  const m = /^\+(\d+)d (\d{2}):(\d{2})$/.exec(spec);
  const vn = new Date(Date.now() + 7 * 3600_000);
  if (!m) return Date.now() + 86_400_000;
  return Date.UTC(vn.getUTCFullYear(), vn.getUTCMonth(), vn.getUTCDate() + Number(m[1]), Number(m[2]), Number(m[3])) - 7 * 3600_000;
}

function demoPost(m: MockPost): Post {
  const cur = demoPosts.get(m.id);
  const p: Post = cur ? structuredClone(cur) : {
    id: m.id, projectId, officeId: useOffice.getState().officeId ?? "", status: "content_review",
    title: "", caption: "", hashtags: [], layout: "single_portrait", imageBriefs: [], images: [], notes: [], updatedAt: Date.now(),
  };
  for (const k of ["title", "caption", "hashtags", "layout", "imageBriefs", "timeReason"] as const) if (m[k] !== undefined) (p as Record<string, unknown>)[k] = m[k];
  if (m.images) {
    for (const im of m.images) demoImages.set(im.path, mockImageSvg(im));
    p.images = m.images.map(({ path, w, h }) => ({ path, w, h }));
  }
  if (m.scheduledAt) p.scheduledAt = relativeVn(m.scheduledAt);
  p.status = m.status as Post["status"];
  p.updatedAt = Date.now();
  if (m.note) p.notes.push({ by: m.by, ts: p.updatedAt, text: m.note, kind: m.status.startsWith("revise") ? "reject" : "approve" });
  demoPosts.set(p.id, p);
  return p;
}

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
  demoImages.clear();
  demoPosts.clear();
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
      await new Promise<void>((resolve) => approvals.set(id, () => resolve()));
      if (me !== run) return;
    } else if ("post" in s) {
      const p = demoPost(s.post);
      emit({ type: "post.updated", post: p });
      if (p.status === "awaiting_ceo") void askCeo(me, p);
    } else await sleep(s.wait);
    if (!("wait" in s)) await sleep(450);
  }
}

/** Thẻ duyệt bài của CEO trong demo: duyệt → hẹn giờ mô phỏng; từ chối → quay về kiểm duyệt vòng 2. */
async function askCeo(me: number, p: Post) {
  const id = `ap_${me}_post${p.id}_${Date.now()}`;
  let decision: { approved: boolean; note?: string } = { approved: false };
  emit({ type: "approval.requested", id, from: "social", title: `Duyệt bài #${p.id}: ${p.title}`, body: `${p.timeReason ?? ""}\n\n${p.caption}`, postId: p.id });
  await new Promise<void>((resolve) => approvals.set(id, (d?: { approved: boolean; note?: string }) => { if (d) decision = d; resolve(); }));
  if (me !== run) return;
  const cur = structuredClone(demoPosts.get(p.id)!);
  cur.updatedAt = Date.now();
  if (decision.approved) {
    cur.status = "scheduled"; cur.simulated = true;
    cur.notes.push({ by: "ceo", ts: cur.updatedAt, kind: "ceo_approve", text: decision.note || "CEO duyệt." });
  } else {
    cur.status = "final_review";
    cur.notes.push({ by: "ceo", ts: cur.updatedAt, kind: "ceo_reject", text: decision.note || "CEO từ chối." });
  }
  demoPosts.set(cur.id, cur);
  emit({ type: "post.updated", post: cur });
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
      done({ approved: c.approved, note: c.note });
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
