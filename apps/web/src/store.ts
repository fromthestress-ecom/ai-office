import { create } from "zustand";
import {
  DEFAULT_INDUSTRY, getTemplate, phaseLabel, roleList, type IndustryTemplate, type Office, type OfficeEvent, type Post, type ProjectRow, type Task,
} from "@ai-office/shared";
import { layoutFor, seatOf, visitSpot } from "./layout";

export type Status = "idle" | "thinking" | "typing" | "talking";
export interface AgentView {
  status: Status;
  statusUntil: number;            // typing/talking tự về thinking/idle sau thời điểm này
  bubble?: { text: string; until: number };
  walkTo?: { x: number; z: number; lookX: number; lookZ: number; until: number };
  tokens: number;
}
export interface Approval { id: string; projectId: string; from: string; title: string; body: string; postId?: number }
export interface Integrations { facebook: boolean; openai: boolean }
export interface FeedItem { key: number; ts: number; text: string; kind: "msg" | "tool" | "sys" | "phase" }

export const IDLE: AgentView = { status: "idle", statusUntil: 0, tokens: 0 };

interface State {
  connected: boolean;
  mock: boolean;
  /** Đã nhận danh sách văn phòng (hello) — trước đó chưa biết có cần màn chọn ngành hay không. */
  ready: boolean;
  offices: Office[];
  officeId?: string;
  /** Ngành nghề của văn phòng đang xem: quyết định nhân sự, quy trình và bố cục 3D. */
  templateId: string;
  /** projectId → officeId, để chỉ hiển thị dự án của văn phòng đang xem. */
  projectOffice: Record<string, string>;
  projectId?: string;
  phase: string;
  agents: Record<string, AgentView>;
  tasks: Record<number, Task>;
  approvals: Approval[];
  /** Bài đăng Fanpage của dự án (ngành có đội social). */
  posts: Record<number, Post>;
  /** Kết nối Facebook/OpenAI phía server (không chứa bí mật). */
  integrations: Integrations;
  feed: FeedItem[];
  totalTokens: number;
  /** Tăng mỗi khi agent có thể đã thay đổi file (write_file/run_command) hoặc đổi giai đoạn: panel Sản phẩm làm mới theo. */
  filesTick: number;
  setConnected(c: boolean, mock?: boolean): void;
  setIntegrations(i: Integrations): void;
  /** Nhận danh sách văn phòng (+ dự án) từ server/demo; chọn lại văn phòng đã xem lần trước nếu còn. */
  setOffices(offices: Office[], projects?: Pick<ProjectRow, "id" | "officeId">[]): void;
  selectOffice(id: string): void;
  apply(e: OfficeEvent): void;
  /** Dựng lại trạng thái từ lịch sử Event (không chạy hiệu ứng: bong bóng/đi lại coi như đã hết hạn). */
  replay(events: OfficeEvent[]): void;
}

const OFFICE_KEY = "ai-office.officeId";
const remembered = () => { try { return localStorage.getItem(OFFICE_KEY) ?? undefined; } catch { return undefined; } };
const remember = (id: string) => { try { localStorage.setItem(OFFICE_KEY, id); } catch { /* không lưu được vẫn chạy */ } };

export const fresh = (t: IndustryTemplate): Record<string, AgentView> =>
  Object.fromEntries(roleList(t).map((r) => [r.id, { ...IDLE }]));

/** Trạng thái sạch của văn phòng (không có dự án). */
const blank = (t: IndustryTemplate) => ({
  projectId: undefined, agents: fresh(t), tasks: {}, approvals: [], posts: {}, feed: [], totalTokens: 0, phase: t.phases[0]!.id, filesTick: 0,
});

let feedKey = 0;
const push = (feed: FeedItem[], kind: FeedItem["kind"], text: string, ts: number) =>
  [...feed.slice(-199), { key: feedKey++, ts, text, kind }];

export const useOffice = create<State>((set, get) => ({
  connected: false, mock: false, ready: false, offices: [], templateId: DEFAULT_INDUSTRY, projectOffice: {},
  integrations: { facebook: false, openai: false },
  ...blank(getTemplate(DEFAULT_INDUSTRY)),
  setConnected: (connected, mock) => set((s) => ({ connected, mock: mock ?? s.mock })),
  setIntegrations: (integrations) => set({ integrations }),
  setOffices: (offices, projects) => {
    const projectOffice = { ...get().projectOffice };
    for (const p of projects ?? []) projectOffice[p.id] = p.officeId;
    set({ offices, projectOffice, ready: true });
    const cur = get().officeId;
    if (cur && offices.some((o) => o.id === cur)) return;
    const pick = offices.find((o) => o.id === remembered()) ?? offices[0];
    if (pick) get().selectOffice(pick.id);
  },
  selectOffice: (id) => {
    const office = get().offices.find((o) => o.id === id);
    if (!office) return;
    remember(id);
    const t = getTemplate(office.industry);
    set({ officeId: id, templateId: t.id, ...blank(t) });
  },
  apply: (e) => set((s) => reduce(s, e)),
  replay: (events) => set((s) => {
    let cur: State = s;
    for (const e of events) cur = { ...cur, ...reduce(cur, e, 0) };
    // trạng thái "đang gõ/nghĩ" cũ không còn ý nghĩa sau khi tải lại
    const agents = Object.fromEntries(Object.entries(cur.agents).map(([k, a]) => [k, { ...a, status: "idle" as const }]));
    return { ...cur, agents };
  }),
}));

/** Ánh xạ Event → trạng thái hiển thị. Hàm thuần để test được. */
export function reduce(s: State, e: OfficeEvent, now = Date.now()): Partial<State> {
  // Ghi nhận dự án thuộc văn phòng nào; bỏ qua Event của văn phòng khác.
  let projectOffice = s.projectOffice;
  if (e.type === "project.created" && projectOffice[e.projectId] !== e.officeId) projectOffice = { ...projectOffice, [e.projectId]: e.officeId };
  const po: Partial<State> = projectOffice !== s.projectOffice ? { projectOffice } : {};
  // Dự án chưa rõ văn phòng (chưa nhận project.created / danh sách dự án) cũng bị bỏ qua khi đang xem một văn phòng.
  const owner = projectOffice[e.projectId];
  if (s.officeId && owner !== s.officeId) return po;

  const t = getTemplate(s.templateId);
  const layout = layoutFor(t);
  // Chuyển sang dự án mới khi gặp projectId lạ → làm sạch bàn làm việc.
  const base: Partial<State> = e.projectId !== s.projectId ? { ...blank(t), projectId: e.projectId, ...po } : po;
  const cur = { ...s, ...base } as State;
  const agents = { ...cur.agents };
  /** Chỉ cập nhật nhân viên có trong ngành của văn phòng (id lạ bị bỏ qua thay vì làm hỏng cảnh). */
  const patch = (id: string, p: Partial<AgentView>) => { if (agents[id]) agents[id] = { ...agents[id], ...p }; };

  switch (e.type) {
    case "project.created": return { ...base };
    case "agent.thinking": patch(e.agent, { status: "thinking" }); break;
    case "agent.idle": patch(e.agent, { status: "idle" }); break;
    case "agent.tool_call":
      patch(e.agent, { status: "typing", statusUntil: now + 2500, bubble: { text: `${e.tool}: ${e.summary}`, until: now + 2500 } });
      return {
        ...base, agents, feed: push(cur.feed, "tool", `${e.agent}: ${e.tool} ${e.summary}`, e.ts),
        filesTick: cur.filesTick + (e.tool === "write_file" || e.tool === "run_command" ? 1 : 0),
      };
    case "agent.message": {
      if (e.from !== "ceo") {
        // Chỉ đi sang bàn người nhận khi ở gần; ở xa thì chỉ hiện bong bóng thoại.
        const a = seatOf(layout, e.from), b = seatOf(layout, e.to);
        const near = e.to !== "ceo" && !!layout.desks[e.to] && Math.hypot(a.x - b.x, a.z - b.z) < 11;
        patch(e.from, {
          status: "talking", statusUntil: now + 3500,
          bubble: { text: e.text.slice(0, 120), until: now + 4500 },
          walkTo: near ? { ...visitSpot(layout, e.to), until: now + 7000 } : undefined,
        });
      }
      return { ...base, agents, feed: push(cur.feed, "msg", `${e.from} → ${e.to}: ${e.text}`, e.ts) };
    }
    case "task.updated": return { ...base, tasks: { ...cur.tasks, [e.task.id]: e.task } };
    case "project.phase":
      return { ...base, phase: e.phase, filesTick: cur.filesTick + 1, feed: push(cur.feed, "phase", `Giai đoạn: ${phaseLabel(t, e.phase)}`, e.ts) };
    case "approval.requested":
      return { ...base, approvals: [...cur.approvals, { id: e.id, projectId: e.projectId, from: e.from, title: e.title, body: e.body, postId: e.postId }] };
    case "post.updated": return { ...base, posts: { ...cur.posts, [e.post.id]: e.post }, filesTick: cur.filesTick + 1 };
    case "approval.resolved": return { ...base, approvals: cur.approvals.filter((a) => a.id !== e.id) };
    case "usage":
      patch(e.agent, { tokens: (agents[e.agent]?.tokens ?? 0) + e.inputTokens + e.outputTokens });
      return { ...base, agents, totalTokens: e.totalTokens };
    case "system": return { ...base, feed: push(cur.feed, "sys", `[${e.level}] ${e.text}`, e.ts) };
  }
  return { ...base, agents };
}
