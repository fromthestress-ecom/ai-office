import { create } from "zustand";
import { ROLE_IDS, type OfficeEvent, type RoleId, type Task, type ProjectPhase } from "@ai-office/shared";
import { seatOf, visitSpot } from "./layout";

export type Status = "idle" | "thinking" | "typing" | "talking";
export interface AgentView {
  status: Status;
  statusUntil: number;            // typing/talking tự về thinking/idle sau thời điểm này
  bubble?: { text: string; until: number };
  walkTo?: { x: number; z: number; lookX: number; lookZ: number; until: number };
  tokens: number;
}
export interface Approval { id: string; projectId: string; from: RoleId; title: string; body: string }
export interface FeedItem { key: number; ts: number; text: string; kind: "msg" | "tool" | "sys" | "phase" }

interface State {
  connected: boolean;
  mock: boolean;
  projectId?: string;
  phase: ProjectPhase;
  agents: Record<RoleId, AgentView>;
  tasks: Record<number, Task>;
  approvals: Approval[];
  feed: FeedItem[];
  totalTokens: number;
  /** Tăng mỗi khi agent có thể đã thay đổi file (write_file/run_command) hoặc đổi giai đoạn: panel Sản phẩm làm mới theo. */
  filesTick: number;
  setConnected(c: boolean, mock?: boolean): void;
  apply(e: OfficeEvent): void;
}

const fresh = (): Record<RoleId, AgentView> =>
  Object.fromEntries(ROLE_IDS.map((r) => [r, { status: "idle", statusUntil: 0, tokens: 0 }])) as Record<RoleId, AgentView>;

let feedKey = 0;
const push = (feed: FeedItem[], kind: FeedItem["kind"], text: string, ts: number) =>
  [...feed.slice(-199), { key: feedKey++, ts, text, kind }];

export const useOffice = create<State>((set) => ({
  connected: false, mock: false, phase: "intake", agents: fresh(), tasks: {}, approvals: [], feed: [], totalTokens: 0, filesTick: 0,
  setConnected: (connected, mock) => set((s) => ({ connected, mock: mock ?? s.mock })),
  apply: (e) => set((s) => reduce(s, e)),
}));

/** Ánh xạ Event → trạng thái hiển thị. Hàm thuần để test được. */
export function reduce(s: State, e: OfficeEvent, now = Date.now()): Partial<State> {
  // Chuyển sang dự án mới khi gặp projectId lạ → làm sạch bàn làm việc.
  const base: Partial<State> = e.projectId !== s.projectId
    ? { projectId: e.projectId, agents: fresh(), tasks: {}, approvals: [], feed: [], totalTokens: 0, phase: "intake", filesTick: 0 }
    : {};
  const cur = { ...s, ...base } as State;
  const agents = { ...cur.agents };
  const patch = (id: RoleId, p: Partial<AgentView>) => (agents[id] = { ...agents[id], ...p });

  switch (e.type) {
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
        const near = e.to !== "ceo" && Math.hypot(seatOf(e.from).x - seatOf(e.to).x, seatOf(e.from).z - seatOf(e.to).z) < 11;
        patch(e.from, {
          status: "talking", statusUntil: now + 3500,
          bubble: { text: e.text.slice(0, 120), until: now + 4500 },
          walkTo: near && e.to !== "ceo" ? { ...visitSpot(e.to), until: now + 7000 } : undefined,
        });
      }
      return { ...base, agents, feed: push(cur.feed, "msg", `${e.from} → ${e.to}: ${e.text}`, e.ts) };
    }
    case "task.updated": return { ...base, tasks: { ...cur.tasks, [e.task.id]: e.task } };
    case "project.phase": return { ...base, phase: e.phase, filesTick: cur.filesTick + 1, feed: push(cur.feed, "phase", `Giai đoạn: ${e.phase}`, e.ts) };
    case "approval.requested":
      return { ...base, approvals: [...cur.approvals, { id: e.id, projectId: e.projectId, from: e.from, title: e.title, body: e.body }] };
    case "approval.resolved": return { ...base, approvals: cur.approvals.filter((a) => a.id !== e.id) };
    case "usage": patch(e.agent, { tokens: agents[e.agent].tokens + e.inputTokens + e.outputTokens }); return { ...base, agents, totalTokens: e.totalTokens };
    case "system": return { ...base, feed: push(cur.feed, "sys", `[${e.level}] ${e.text}`, e.ts) };
  }
  return { ...base, agents };
}
