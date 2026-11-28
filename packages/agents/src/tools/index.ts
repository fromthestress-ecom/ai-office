import fs from "node:fs";
import path from "node:path";
import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { TaskStatus, type PhaseTemplate, type Task, type ToolName } from "@ai-office/shared";
import { ALLOWED_BINARIES, resolveInside, runCommand, truncate } from "./sandbox";

/** Cầu nối từ tool sang công ty (do orchestrator của server hiện thực). Id vai trò/giai đoạn đã được toolkit kiểm tra. */
export interface OfficeBus {
  workspaceDir: string;
  sendMessage(from: string, to: string, text: string): void;
  listTasks(): Task[];
  createTask(by: string, t: { title: string; description?: string; assignee: string }): Task;
  updateTask(by: string, id: number, patch: { status?: TaskStatus; note?: string }): Task | undefined;
  requestApproval(from: string, title: string, body: string): Promise<{ approved: boolean; note?: string }>;
  setPhase(by: string, phase: string): void;
  toolCalled(agent: string, tool: string, summary: string): void;
}

interface ToolImpl<S extends z.ZodTypeAny> {
  description: string;
  schema: S;
  json: Anthropic.Tool["input_schema"];
  run(input: z.infer<S>, ctx: { agent: string; bus: OfficeBus }): Promise<string> | string;
  summary(input: z.infer<S>): string;
}
const def = <S extends z.ZodTypeAny>(t: ToolImpl<S>) => t;

const obj = (properties: Record<string, unknown>, required: string[]): Anthropic.Tool["input_schema"] =>
  ({ type: "object", properties, required, additionalProperties: false }) as Anthropic.Tool["input_schema"];

const enumOf = (values: string[]) => z.enum(values as [string, ...string[]]);

export interface ToolkitSpec {
  /** Id các vai trò trong công ty (không gồm "ceo"). */
  roleIds: string[];
  phases: PhaseTemplate[];
  /** false ⇒ không có run_command. */
  commands: boolean;
}

/** Bộ tool cho một công ty: enum người nhận/người được giao/giai đoạn sinh từ template ngành nghề. */
export function createToolkit(spec: ToolkitSpec) {
  const recipients = ["ceo", ...spec.roleIds];
  const phaseIds = spec.phases.map((p) => p.id);
  const gates = spec.phases.filter((p) => p.gate).map((p) => `${p.id}: ${p.gate}`).join("; ");

  const REGISTRY = {
    send_message: def({
      description: "Gửi tin nhắn cho đồng nghiệp hoặc CEO. Người nhận sẽ được đánh thức để xử lý.",
      schema: z.object({ to: enumOf(recipients), text: z.string().min(1) }),
      json: obj({ to: { type: "string", enum: recipients, description: "id vai trò hoặc 'ceo'" }, text: { type: "string" } }, ["to", "text"]),
      run: ({ to, text }, { agent, bus }) => {
        if (to === agent) return "Không thể nhắn cho chính mình.";
        bus.sendMessage(agent, to, text);
        return "Đã gửi.";
      },
      summary: (i) => `→ ${i.to}`,
    }),
    list_tasks: def({
      description: "Xem toàn bộ task board của dự án.",
      schema: z.object({}),
      json: obj({}, []),
      run: (_i, { bus }) => JSON.stringify(bus.listTasks().map(({ id, title, assignee, status }) => ({ id, title, assignee, status }))),
      summary: () => "xem task board",
    }),
    create_task: def({
      description: "Tạo task và giao cho một vai trò.",
      schema: z.object({ title: z.string().min(1), description: z.string().optional(), assignee: enumOf(spec.roleIds) }),
      json: obj({ title: { type: "string" }, description: { type: "string" }, assignee: { type: "string", enum: spec.roleIds } }, ["title", "assignee"]),
      run: (i, { agent, bus }) => `Đã tạo task #${bus.createTask(agent, i).id}.`,
      summary: (i) => `task "${i.title}" → ${i.assignee}`,
    }),
    update_task: def({
      description: "Cập nhật trạng thái task (todo|doing|review|done|blocked).",
      schema: z.object({ id: z.number().int(), status: TaskStatus.optional(), note: z.string().optional() }),
      json: obj({ id: { type: "integer" }, status: { type: "string", enum: TaskStatus.options }, note: { type: "string" } }, ["id"]),
      run: (i, { agent, bus }) => (bus.updateTask(agent, i.id, i) ? "Đã cập nhật." : `Không có task #${i.id}.`),
      summary: (i) => `task #${i.id} → ${i.status ?? "ghi chú"}`,
    }),
    read_file: def({
      description: "Đọc file text trong workspace dự án (đường dẫn tương đối).",
      schema: z.object({ path: z.string() }),
      json: obj({ path: { type: "string" } }, ["path"]),
      run: ({ path: p }, { bus }) => truncate(fs.readFileSync(resolveInside(bus.workspaceDir, p), "utf8"), 20000),
      summary: (i) => `đọc ${i.path}`,
    }),
    write_file: def({
      description: "Ghi (tạo/ghi đè) file text trong workspace. Tự tạo thư mục cha.",
      schema: z.object({ path: z.string(), contents: z.string() }),
      json: obj({ path: { type: "string" }, contents: { type: "string" } }, ["path", "contents"]),
      run: ({ path: p, contents }, { bus }) => {
        const target = resolveInside(bus.workspaceDir, p);
        fs.mkdirSync(path.dirname(target), { recursive: true });
        fs.writeFileSync(target, contents);
        return `Đã ghi ${p} (${contents.length} ký tự).`;
      },
      summary: (i) => `ghi ${i.path}`,
    }),
    list_files: def({
      description: "Liệt kê file/thư mục trong một thư mục của workspace (mặc định '.').",
      schema: z.object({ path: z.string().default(".") }),
      json: obj({ path: { type: "string" } }, []),
      run: ({ path: p }, { bus }) => {
        const dir = resolveInside(bus.workspaceDir, p);
        return fs.readdirSync(dir, { withFileTypes: true })
          .filter((e) => e.name !== "node_modules" && e.name !== ".git")
          .map((e) => e.name + (e.isDirectory() ? "/" : "")).join("\n") || "(trống)";
      },
      summary: (i) => `ls ${i.path}`,
    }),
    run_command: def({
      description: `Chạy lệnh trong workspace (không qua shell; chỉ ${[...ALLOWED_BINARIES].join("/")}). Không dùng pipe hay &&.`,
      schema: z.object({ command: z.string().min(1) }),
      json: obj({ command: { type: "string" } }, ["command"]),
      run: async ({ command }, { bus }) => {
        const r = await runCommand(bus.workspaceDir, command);
        return truncate(`exit=${r.code}${r.timedOut ? " (timeout)" : ""}\n--stdout--\n${r.stdout}\n--stderr--\n${r.stderr}`, 8000);
      },
      summary: (i) => `$ ${i.command.slice(0, 60)}`,
    }),
    request_approval: def({
      description: `Xin CEO duyệt một cổng quan trọng${gates ? ` (${gates})` : ""}. Chờ CEO trả lời.`,
      schema: z.object({ title: z.string(), body: z.string() }),
      json: obj({ title: { type: "string" }, body: { type: "string", description: "Tóm tắt + đường dẫn file để CEO xem" } }, ["title", "body"]),
      run: async (i, { agent, bus }) => {
        const r = await bus.requestApproval(agent, i.title, i.body);
        return r.approved ? `CEO đã DUYỆT.${r.note ? " Ghi chú: " + r.note : ""}` : `CEO TỪ CHỐI.${r.note ? " Lý do: " + r.note : ""}`;
      },
      summary: (i) => `xin duyệt: ${i.title}`,
    }),
    set_phase: def({
      description: `Chuyển giai đoạn dự án (${phaseIds.join("|")}).`,
      schema: z.object({ phase: enumOf(phaseIds) }),
      json: obj({ phase: { type: "string", enum: phaseIds } }, ["phase"]),
      run: ({ phase }, { agent, bus }) => { bus.setPhase(agent, phase); return `Giai đoạn: ${phase}`; },
      summary: (i) => `giai đoạn → ${i.phase}`,
    }),
  } satisfies Record<ToolName, ToolImpl<z.ZodTypeAny>>;

  const available = (n: string): n is ToolName => n in REGISTRY && (spec.commands || n !== "run_command");

  return {
    /** Định nghĩa tool gửi cho Claude (bỏ tool không khả dụng ở công ty này). */
    definitions(names: ToolName[]): Anthropic.Tool[] {
      return names.filter(available).map((n) => ({ name: n, description: REGISTRY[n].description, input_schema: REGISTRY[n].json }));
    },
    /** Thực thi 1 tool_use. Lỗi (kể cả vi phạm sandbox) trả về cho model dưới dạng is_error, không làm sập vòng lặp. */
    async execute(
      name: string, rawInput: unknown, ctx: { agent: string; bus: OfficeBus; allowed: ToolName[] },
    ): Promise<{ content: string; isError: boolean }> {
      if (!available(name) || !ctx.allowed.includes(name)) {
        return { content: `Tool không khả dụng cho vai trò của bạn: ${name}`, isError: true };
      }
      const impl = REGISTRY[name] as ToolImpl<z.ZodTypeAny>;
      const parsed = impl.schema.safeParse(rawInput);
      if (!parsed.success) return { content: `Input không hợp lệ: ${parsed.error.message}`, isError: true };
      ctx.bus.toolCalled(ctx.agent, name, impl.summary(parsed.data));
      try {
        return { content: String(await impl.run(parsed.data, ctx)), isError: false };
      } catch (e) {
        return { content: `Lỗi: ${e instanceof Error ? e.message : String(e)}`, isError: true };
      }
    },
  };
}
export type Toolkit = ReturnType<typeof createToolkit>;
