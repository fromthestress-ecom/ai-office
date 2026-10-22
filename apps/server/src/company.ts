import { EventEmitter } from "node:events";
import { execFile } from "node:child_process";
import Anthropic from "@anthropic-ai/sdk";
import {
  AgentRuntime, ROLES, type OfficeBus,
} from "@ai-office/agents";
import {
  ROLE_IDS, type NewEvent, type OfficeEvent, type ProjectPhase, type Recipient, type RoleId, type Task, type TaskStatus,
} from "@ai-office/shared";
import { workspacePath, type Db } from "./db.js";

export interface CompanyOptions {
  projectId: string;
  brief: string;
  db: Db;
  client?: Anthropic;          // thiếu => chế độ mock (không gọi API)
  tokenBudget: number;
}

/** Một dự án đang chạy: hộp thư, task board, cổng duyệt của CEO, ngân sách và điều phối agent. */
export class Company extends EventEmitter<{ event: [OfficeEvent] }> {
  readonly projectId: string;
  readonly brief: string;
  readonly workspaceDir: string;
  phase: ProjectPhase = "intake";

  private db: Db;
  private client?: Anthropic;
  private agents = new Map<RoleId, AgentRuntime>();
  private inbox = new Map<RoleId, string[]>();
  private running = new Set<RoleId>();
  private halted = new Set<RoleId>();
  private tasks: Task[] = [];
  private approvals = new Map<string, (r: { approved: boolean; note?: string }) => void>();
  private tokens = 0;
  private budget: number;
  private paused = false;
  private stopped = false;
  private idleWaiters: Array<() => void> = [];
  private external = 0;

  constructor(o: CompanyOptions) {
    super();
    this.projectId = o.projectId;
    this.brief = o.brief;
    this.db = o.db;
    this.client = o.client;
    this.budget = o.tokenBudget;
    this.workspaceDir = workspacePath(o.projectId);
  }

  get isMock() { return !this.client; }
  get pendingApprovals() { return [...this.approvals.keys()]; }

  emitEvent(e: NewEvent) {
    const full = { ...e, ts: Date.now(), projectId: this.projectId } as OfficeEvent;
    this.db.insertEvent(full);
    this.emit("event", full);
  }

  async start() {
    this.db.insertProject(this.projectId, this.brief);
    await new Promise<void>((r) => execFile("git", ["init", "-q"], { cwd: this.workspaceDir }, () => r()));
    this.emitEvent({ type: "project.phase", phase: "intake" });
    this.sendMessage("ceo", "coo", `Yêu cầu dự án mới từ CEO:\n${this.brief}`);
  }

  // ---- Điều khiển từ CEO ----
  ceoMessage(text: string) { this.sendMessage("ceo", "coo", text); }

  resolveApproval(id: string, approved: boolean, note?: string) {
    const resolve = this.approvals.get(id);
    if (!resolve) return false;
    this.approvals.delete(id);
    this.emitEvent({ type: "approval.resolved", id, approved, note });
    resolve({ approved, note });
    return true;
  }
  pause() { this.paused = true; this.emitEvent({ type: "system", level: "info", text: "Đã tạm dừng." }); }
  resume() {
    if (!this.paused) return;
    this.paused = false;
    this.emitEvent({ type: "system", level: "info", text: "Tiếp tục." });
    for (const id of this.halted) this.enqueue(id, "(hệ thống: tiếp tục công việc đang dở)");
    this.halted.clear();
    this.pump();
  }
  stop(reason = "CEO dừng dự án.") {
    if (this.stopped) return;
    this.stopped = true;
    this.emitEvent({ type: "system", level: "warn", text: reason });
    for (const id of [...this.approvals.keys()]) this.resolveApproval(id, false, "Dự án đã dừng.");
    this.checkIdle();
  }

  /** Resolve khi không còn agent chạy, không còn thư chờ và không còn cổng duyệt chờ CEO. */
  whenIdle(): Promise<void> {
    return new Promise((resolve) => { this.idleWaiters.push(resolve); this.checkIdle(); });
  }

  // ---- Bus cho agent ----
  private shouldHalt = () => this.paused || this.stopped;

  sendMessage(from: Recipient, to: Recipient, text: string) {
    this.emitEvent({ type: "agent.message", from, to, text });
    if (to === "ceo") return;
    this.enqueue(to, `[${from === "ceo" ? "CEO" : ROLES[from].name + " (" + from + ")"}]: ${text}`);
    this.pump();
  }

  /** Theo dõi công việc ngoài vòng agent (vd. kịch bản mock) để whenIdle() không kết thúc sớm. */
  track(work: Promise<unknown>) {
    this.external++;
    void work.finally(() => { this.external--; this.checkIdle(); });
  }

  private enqueue(to: RoleId, line: string) {
    if (this.isMock) return;
    const q = this.inbox.get(to) ?? [];
    q.push(line);
    this.inbox.set(to, q);
  }

  busFor(): OfficeBus {
    return {
      workspaceDir: this.workspaceDir,
      sendMessage: (f, t, x) => this.sendMessage(f, t, x),
      listTasks: () => this.tasks,
      createTask: (by, t) => {
        const task: Task = { id: this.tasks.length + 1, projectId: this.projectId, title: t.title, description: t.description ?? "", assignee: t.assignee, status: "todo", createdBy: by };
        this.tasks.push(task);
        this.db.saveTask(task);
        this.emitEvent({ type: "task.updated", task });
        this.enqueue(t.assignee, `[${ROLES[by].name} (${by})]: Task mới #${task.id} giao cho bạn: ${task.title}\n${task.description}`);
        this.pump();
        return task;
      },
      updateTask: (_by, id, patch: { status?: TaskStatus }) => {
        const task = this.tasks.find((x) => x.id === id);
        if (!task) return undefined;
        if (patch.status) task.status = patch.status;
        this.db.saveTask(task);
        this.emitEvent({ type: "task.updated", task });
        return task;
      },
      requestApproval: (from, title, body) => {
        if (this.stopped) return Promise.resolve({ approved: false, note: "Dự án đã dừng." });
        const id = `ap_${Date.now().toString(36)}_${this.approvals.size}`;
        // Đăng ký resolver TRƯỚC khi phát Event: listener có thể duyệt ngay đồng bộ.
        return new Promise((resolve) => {
          this.approvals.set(id, resolve);
          this.emitEvent({ type: "approval.requested", id, from, title, body });
        });
      },
      setPhase: (_by, phase) => {
        this.phase = phase;
        this.db.setPhase(this.projectId, phase);
        this.emitEvent({ type: "project.phase", phase });
      },
      toolCalled: (agent, tool, summary) => this.emitEvent({ type: "agent.tool_call", agent, tool, summary }),
    };
  }

  private agent(id: RoleId): AgentRuntime {
    let a = this.agents.get(id);
    if (!a) {
      if (!this.client) throw new Error("mock mode: no agents");
      a = new AgentRuntime(id, this.client, this.busFor(), {
        thinking: (agent) => this.emitEvent({ type: "agent.thinking", agent }),
        usage: (agent, u) => this.onUsage(agent, u),
        shouldHalt: this.shouldHalt,
      });
      this.agents.set(id, a);
    }
    return a;
  }

  private onUsage(agent: RoleId, u: { input: number; output: number }) {
    this.tokens += u.input + u.output;
    this.emitEvent({ type: "usage", agent, inputTokens: u.input, outputTokens: u.output, totalTokens: this.tokens });
    if (this.tokens > this.budget) this.stop(`Hết ngân sách token (${this.budget.toLocaleString()}).`);
  }

  /** Đánh thức mọi agent có thư chờ (song song giữa các agent, tuần tự trong từng agent). */
  private pump() {
    if (this.isMock || this.paused || this.stopped) return;
    for (const id of ROLE_IDS) {
      const q = this.inbox.get(id);
      if (!q?.length || this.running.has(id)) continue;
      this.inbox.set(id, []);
      this.running.add(id);
      void this.agent(id).wake(q)
        .catch((e) => this.emitEvent({ type: "system", level: "error", text: `${id}: ${e instanceof Anthropic.APIError ? `API ${e.status}: ${e.message}` : String(e)}` }))
        .finally(() => {
          this.running.delete(id);
          if (this.shouldHalt()) this.halted.add(id);
          this.emitEvent({ type: "agent.idle", agent: id });
          this.pump();
          this.checkIdle();
        });
    }
  }

  private checkIdle() {
    const busy = this.external > 0 || this.running.size > 0 || [...this.inbox.values()].some((q) => q.length) || this.approvals.size > 0;
    if ((!busy || this.stopped) && !this.paused) {
      const ws = this.idleWaiters.splice(0);
      ws.forEach((w) => w());
    }
  }
}
