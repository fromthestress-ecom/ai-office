import { EventEmitter } from "node:events";
import { execFile } from "node:child_process";
import Anthropic from "@anthropic-ai/sdk";
import {
  AgentRuntime, createToolkit, resolveRoles, type OfficeBus, type RoleDef, type Toolkit,
} from "@ai-office/agents";
import {
  getTemplate, type IndustryTemplate, type NewEvent, type OfficeEvent, type Task, type TaskStatus,
} from "@ai-office/shared";
import { LEGACY_OFFICE, officeDir, workspacePath, type Db } from "./db.js";
import { Media, type MediaOptions } from "./media.js";
import { PostBoard } from "./posts.js";
import type { FacebookPublisher } from "./facebook.js";

export interface CompanyOptions {
  projectId: string;
  brief: string;
  db: Db;
  client?: Anthropic;          // thiếu => chế độ mock (không gọi API)
  tokenBudget: number;
  /** Ngành nghề của văn phòng; mặc định công ty phần mềm. */
  template?: IndustryTemplate;
  officeId?: string;
  /** Đội Fanpage: kết nối Facebook (thiếu ⇒ mô phỏng) và OpenAI tạo ảnh (thiếu ⇒ không tạo ảnh AI). */
  social?: { publisher?: FacebookPublisher; openai?: MediaOptions["openai"]; imageBudget?: number };
}

/** Một dự án đang chạy: hộp thư, task board, cổng duyệt của CEO, ngân sách và điều phối agent. */
export class Company extends EventEmitter<{ event: [OfficeEvent] }> {
  readonly projectId: string;
  readonly brief: string;
  readonly workspaceDir: string;
  readonly template: IndustryTemplate;
  readonly officeId: string;
  phase: string;

  private db: Db;
  private client?: Anthropic;
  private roles: Map<string, RoleDef>;
  private toolkit: Toolkit;
  private agents = new Map<string, AgentRuntime>();
  private inbox = new Map<string, string[]>();
  private running = new Set<string>();
  private halted = new Set<string>();
  private tasks: Task[] = [];
  private approvals = new Map<string, (r: { approved: boolean; note?: string }) => void>();
  private tokens = 0;
  private budget: number;
  private paused = false;
  private stopped = false;
  private idleWaiters: Array<() => void> = [];
  private external = 0;
  /** Chỉ có khi ngành có đội Fanpage (template.social). */
  readonly posts?: PostBoard;
  readonly media?: Media;

  constructor(o: CompanyOptions) {
    super();
    this.projectId = o.projectId;
    this.brief = o.brief;
    this.db = o.db;
    this.client = o.client;
    this.budget = o.tokenBudget;
    this.workspaceDir = workspacePath(o.projectId);
    this.template = o.template ?? getTemplate(undefined);
    this.officeId = o.officeId ?? LEGACY_OFFICE;
    this.phase = this.template.phases[0]!.id;
    this.roles = new Map(resolveRoles(this.template).map((r) => [r.id, r]));
    this.toolkit = createToolkit({ roleIds: [...this.roles.keys()], phases: this.template.phases, commands: this.template.workspace.commands, social: !!this.template.social });
    const social = this.template.social;
    if (social) {
      this.media = new Media({
        workspaceDir: this.workspaceDir, officeDir: officeDir(this.officeId),
        imageBudget: o.social?.imageBudget ?? 20, openai: o.social?.openai,
      });
      this.posts = new PostBoard({
        projectId: this.projectId, officeId: this.officeId, db: this.db, media: this.media, publisher: o.social?.publisher,
        roles: { writer: social.writer, designer: social.designer, moderator: social.moderator },
        emit: (e) => this.emitEvent(e),
        send: (f, t, x) => this.sendMessage(f, t, x),
        requestApproval: (from, title, body, postId) => this.requestApproval(from, title, body, postId),
      });
    }
  }

  private nameOf(id: string) { return id === "ceo" ? "CEO" : `${this.roles.get(id)?.name ?? id} (${id})`; }

  get isMock() { return !this.client; }
  get pendingApprovals() { return [...this.approvals.keys()]; }
  get isStopped() { return this.stopped; }
  get isPaused() { return this.paused; }

  /** Event mở đầu dự án: gửi lại cho client kết nối muộn để biết dự án thuộc văn phòng nào. */
  createdEvent?: OfficeEvent;

  emitEvent(e: NewEvent): OfficeEvent {
    const full = { ...e, ts: Date.now(), projectId: this.projectId } as OfficeEvent;
    this.db.insertEvent(full);
    this.emit("event", full);
    return full;
  }

  async start() {
    this.db.insertProject(this.projectId, this.brief, this.phase, this.officeId);
    if (this.template.workspace.git) await new Promise<void>((r) => execFile("git", ["init", "-q"], { cwd: this.workspaceDir }, () => r()));
    this.createdEvent = this.emitEvent({ type: "project.created", officeId: this.officeId, industry: this.template.id, brief: this.brief });
    this.emitEvent({ type: "project.phase", phase: this.phase });
    this.sendMessage("ceo", this.template.entryRole, `Yêu cầu dự án mới từ CEO:\n${this.brief}`);
  }

  // ---- Điều khiển từ CEO ----
  ceoMessage(text: string) { this.sendMessage("ceo", this.template.entryRole, text); }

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

  sendMessage(from: string, to: string, text: string) {
    if (to !== "ceo" && !this.roles.has(to)) return; // người nhận không thuộc công ty này
    this.emitEvent({ type: "agent.message", from, to, text });
    if (to === "ceo") return;
    this.enqueue(to, `[${from === "ceo" ? "CEO" : this.nameOf(from)}]: ${text}`);
    this.pump();
  }

  /** Theo dõi công việc ngoài vòng agent (vd. kịch bản mock) để whenIdle() không kết thúc sớm. */
  track(work: Promise<unknown>) {
    this.external++;
    void work.finally(() => { this.external--; this.checkIdle(); });
  }

  private enqueue(to: string, line: string) {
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
        if (!this.roles.has(t.assignee)) throw new Error(`Không có vai trò ${t.assignee} trong công ty.`);
        const task: Task = { id: this.tasks.length + 1, projectId: this.projectId, title: t.title, description: t.description ?? "", assignee: t.assignee, status: "todo", createdBy: by };
        this.tasks.push(task);
        this.db.saveTask(task);
        this.emitEvent({ type: "task.updated", task });
        this.enqueue(t.assignee, `[${this.nameOf(by)}]: Task mới #${task.id} giao cho bạn: ${task.title}\n${task.description}`);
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
      requestApproval: (from, title, body) => this.requestApproval(from, title, body),
      setPhase: (_by, phase) => {
        if (!this.template.phases.some((p) => p.id === phase)) throw new Error(`Giai đoạn không hợp lệ: ${phase}`);
        this.phase = phase;
        this.db.setPhase(this.projectId, phase);
        this.emitEvent({ type: "project.phase", phase });
      },
      toolCalled: (agent, tool, summary) => this.emitEvent({ type: "agent.tool_call", agent, tool, summary }),
      posts: this.posts,
      media: this.media,
    };
  }

  private approvalSeq = 0;
  requestApproval(from: string, title: string, body: string, postId?: number): Promise<{ approved: boolean; note?: string }> {
    if (this.stopped) return Promise.resolve({ approved: false, note: "Dự án đã dừng." });
    const id = `ap_${Date.now().toString(36)}_${this.approvalSeq++}`;
    // Đăng ký resolver TRƯỚC khi phát Event: listener có thể duyệt ngay đồng bộ.
    return new Promise((resolve) => {
      this.approvals.set(id, resolve);
      this.emitEvent({ type: "approval.requested", id, from, title, body, ...(postId !== undefined ? { postId } : {}) });
    });
  }

  private agent(id: string): AgentRuntime {
    let a = this.agents.get(id);
    if (!a) {
      if (!this.client) throw new Error("mock mode: no agents");
      a = new AgentRuntime(this.roles.get(id)!, [...this.roles.values()], this.template, this.toolkit, this.client, this.busFor(), {
        thinking: (agent) => this.emitEvent({ type: "agent.thinking", agent }),
        usage: (agent, u) => this.onUsage(agent, u),
        shouldHalt: this.shouldHalt,
      });
      this.agents.set(id, a);
    }
    return a;
  }

  private onUsage(agent: string, u: { input: number; output: number }) {
    this.tokens += u.input + u.output;
    this.emitEvent({ type: "usage", agent, inputTokens: u.input, outputTokens: u.output, totalTokens: this.tokens });
    if (this.tokens > this.budget) this.stop(`Hết ngân sách token (${this.budget.toLocaleString()}).`);
  }

  /** Đánh thức mọi agent có thư chờ (song song giữa các agent, tuần tự trong từng agent). */
  private pump() {
    if (this.isMock || this.paused || this.stopped) return;
    for (const id of this.roles.keys()) {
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
