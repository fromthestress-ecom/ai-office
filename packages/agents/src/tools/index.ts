import fs from "node:fs";
import path from "node:path";
import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { FB_LAYOUT_IDS, SOCIAL_TOOLS, TaskStatus, fbLayout, type PhaseTemplate, type Post, type Task, type ToolName } from "@ai-office/shared";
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
  /** Chỉ có ở công ty có đội Fanpage (template.social). */
  posts?: PostsApi;
  media?: MediaApi;
}

/** Quy trình bài đăng (server kiểm tra vai trò + trạng thái; lỗi ném ra thành is_error cho agent). */
export interface PostsApi {
  submit(by: string, p: { id?: number; title: string; caption: string; hashtags: string[]; layout: string; imageBriefs: string[] }): Post;
  review(by: string, r: { id: number; approved: boolean; note: string; sendBackTo?: "writer" | "designer" }): Post;
  attach(by: string, a: { id: number; images: string[] }): Promise<Post>;
  /** Chờ CEO duyệt rồi đăng/hẹn giờ. Trả về kết quả dạng chữ. */
  schedule(by: string, s: { id: number; time: string; reason: string }): Promise<string>;
  list(): Post[];
  history(): Promise<string>;
}

/** Ảnh: tạo bằng AI, chèn chữ bằng code, xem lại (ảnh thu nhỏ base64), tài sản của khách. */
export interface MediaApi {
  generate(by: string, g: { prompt: string; out: string; w: number; h: number; references?: string[] }): Promise<string>;
  compose(by: string, c: ComposeSpec): Promise<string>;
  view(path: string): Promise<{ data: string; mediaType: "image/jpeg" | "image/png"; w: number; h: number }>;
  assets(): string;
}

const Color = z.string().regex(/^(#[0-9a-fA-F]{3,8}|rgba?\([^)]*\))$/, "màu dạng #rrggbb hoặc rgba(...)");
const Frac = z.number().min(0).max(1);
export const ComposeSpec = z.object({
  out: z.string(),
  w: z.number().int().min(64).max(4096),
  h: z.number().int().min(64).max(4096),
  background: z.object({
    image: z.string().optional(),
    color: Color.optional(),
    gradient: z.tuple([Color, Color]).optional(),
  }),
  texts: z.array(z.object({
    text: z.string().min(1).max(200),
    x: Frac, y: Frac,
    width: Frac.optional(),
    size: z.number().min(8).max(400),
    color: Color.optional(),
    weight: z.enum(["normal", "bold"]).optional(),
    align: z.enum(["left", "center", "right"]).optional(),
    box: Color.optional(),
  })).max(6).default([]),
  logo: z.object({ image: z.string(), x: Frac, y: Frac, width: Frac }).optional(),
});
export type ComposeSpec = z.infer<typeof ComposeSpec>;

type Blocks = Array<Anthropic.TextBlockParam | Anthropic.ImageBlockParam>;

interface ToolImpl<S extends z.ZodTypeAny> {
  description: string;
  schema: S;
  json: Anthropic.Tool["input_schema"];
  run(input: z.infer<S>, ctx: { agent: string; bus: OfficeBus }): Promise<string | Blocks> | string | Blocks;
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
  /** true ⇒ có nhóm tool bài đăng (Fanpage). */
  social?: boolean;
}

const posts = (bus: OfficeBus) => { if (!bus.posts) throw new Error("Công ty này không có quy trình bài đăng."); return bus.posts; };
const media = (bus: OfficeBus) => { if (!bus.media) throw new Error("Công ty này không có công cụ ảnh."); return bus.media; };
const postLine = (p: Post) => `#${p.id} [${p.status}] ${p.title} · ${p.layout} · ${p.images.length} ảnh${p.scheduledAt ? ` · ${new Date(p.scheduledAt).toISOString()}` : ""}`;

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

    // ---- Fanpage ----
    submit_post: def({
      description: "Content Writer gửi bài cho kiểm duyệt (bài mới), hoặc kèm id để gửi lại bài bị trả về. image_briefs: mô tả từng ảnh theo đúng thứ tự và số ảnh của layout.",
      schema: z.object({
        id: z.number().int().optional(), title: z.string().min(1).max(80), caption: z.string().min(1).max(5000),
        hashtags: z.array(z.string()).max(15).default([]), layout: enumOf(FB_LAYOUT_IDS), image_briefs: z.array(z.string().min(1)).min(1).max(10),
      }),
      json: obj({
        id: { type: "integer", description: "Chỉ khi sửa bài bị trả lại" }, title: { type: "string" }, caption: { type: "string" },
        hashtags: { type: "array", items: { type: "string" } }, layout: { type: "string", enum: FB_LAYOUT_IDS },
        image_briefs: { type: "array", items: { type: "string" } },
      }, ["title", "caption", "layout", "image_briefs"]),
      run: (i, { agent, bus }) => {
        const need = fbLayout(i.layout)!.images.length;
        if (i.image_briefs.length !== need) throw new Error(`Layout ${i.layout} cần đúng ${need} mô tả ảnh (đang ${i.image_briefs.length}).`);
        const p = posts(bus).submit(agent, { id: i.id, title: i.title, caption: i.caption, hashtags: i.hashtags, layout: i.layout, imageBriefs: i.image_briefs });
        return `Đã gửi bài #${p.id} cho kiểm duyệt.`;
      },
      summary: (i) => (i.id ? `gửi lại bài #${i.id}` : `gửi bài "${i.title}"`),
    }),
    review_post: def({
      description: "Kiểm duyệt bài đang chờ duyệt (vòng 1: nội dung; vòng 2: ảnh + chữ). approved=false thì note phải nói rõ cần sửa gì; ở vòng 2 có thể trả về writer hoặc designer (mặc định designer).",
      schema: z.object({ id: z.number().int(), approved: z.boolean(), note: z.string().min(1), send_back_to: z.enum(["writer", "designer"]).optional() }),
      json: obj({ id: { type: "integer" }, approved: { type: "boolean" }, note: { type: "string" }, send_back_to: { type: "string", enum: ["writer", "designer"] } }, ["id", "approved", "note"]),
      run: (i, { agent, bus }) => {
        const p = posts(bus).review(agent, { id: i.id, approved: i.approved, note: i.note, sendBackTo: i.send_back_to });
        return `Bài #${p.id} → ${p.status}.`;
      },
      summary: (i) => `${i.approved ? "duyệt" : "trả lại"} bài #${i.id}`,
    }),
    attach_images: def({
      description: "Designer nộp ảnh cho bài (đường dẫn trong workspace, đúng thứ tự và kích thước của layout). Hệ thống kiểm tra kích thước.",
      schema: z.object({ id: z.number().int(), images: z.array(z.string()).min(1).max(10) }),
      json: obj({ id: { type: "integer" }, images: { type: "array", items: { type: "string" } } }, ["id", "images"]),
      run: async (i, { agent, bus }) => `Bài #${(await posts(bus).attach(agent, i)).id} đã nộp ảnh, chờ kiểm duyệt vòng 2.`,
      summary: (i) => `nộp ${i.images.length} ảnh cho bài #${i.id}`,
    }),
    schedule_post: def({
      description: "Chọn giờ đăng cho bài đã đạt kiểm duyệt rồi xin CEO duyệt. time: 'YYYY-MM-DD HH:mm' giờ Việt Nam. Chờ CEO trả lời; được duyệt thì hệ thống đăng/hẹn giờ trên Facebook.",
      schema: z.object({ id: z.number().int(), time: z.string().regex(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/), reason: z.string().min(1) }),
      json: obj({ id: { type: "integer" }, time: { type: "string", description: "YYYY-MM-DD HH:mm (Asia/Ho_Chi_Minh)" }, reason: { type: "string" } }, ["id", "time", "reason"]),
      run: (i, { agent, bus }) => posts(bus).schedule(agent, i),
      summary: (i) => `hẹn giờ bài #${i.id} lúc ${i.time}`,
    }),
    list_posts: def({
      description: "Xem bảng bài viết của dự án (trạng thái từng bài). Có id thì xem chi tiết một bài.",
      schema: z.object({ id: z.number().int().optional() }),
      json: obj({ id: { type: "integer" } }, []),
      run: ({ id }, { bus }) => {
        const all = posts(bus).list();
        if (id === undefined) return all.map(postLine).join("\n") || "(chưa có bài)";
        const p = all.find((x) => x.id === id);
        if (!p) return `Không có bài #${id}.`;
        return JSON.stringify({ ...p, notes: p.notes.slice(-6) }, null, 1);
      },
      summary: (i) => (i.id ? `xem bài #${i.id}` : "xem bảng bài viết"),
    }),
    post_history: def({
      description: "Số liệu các bài đã đăng của page (giờ đăng, tương tác) gộp theo khung giờ, để chọn giờ đăng.",
      schema: z.object({}),
      json: obj({}, []),
      run: (_i, { bus }) => posts(bus).history(),
      summary: () => "xem số liệu bài cũ",
    }),
    generate_image: def({
      description: "Tạo ảnh nền bằng AI (không có chữ) rồi cắt đúng w×h, lưu vào out (.png). references: ảnh khách (asset:<tên>) hoặc ảnh trong workspace để AI dựa vào.",
      schema: z.object({ prompt: z.string().min(1).max(3000), out: z.string(), w: z.number().int().min(64).max(4096), h: z.number().int().min(64).max(4096), references: z.array(z.string()).max(4).optional() }),
      json: obj({
        prompt: { type: "string" }, out: { type: "string" }, w: { type: "integer" }, h: { type: "integer" },
        references: { type: "array", items: { type: "string" } },
      }, ["prompt", "out", "w", "h"]),
      run: (i, { agent, bus }) => media(bus).generate(agent, i),
      summary: (i) => `tạo ảnh ${i.w}×${i.h} → ${i.out}`,
    }),
    compose_image: def({
      description:
        "Dựng ảnh cuối bằng code: nền (ảnh trong workspace, asset:<tên>, màu hoặc gradient; ảnh được cắt phủ đúng w×h) + chữ tiếng Việt + logo. " +
        "Toạ độ x,y,width là tỉ lệ 0–1 của ảnh (y là mép trên khối chữ; x theo align: left=mép trái, center=giữa, right=mép phải). size là cỡ chữ px.",
      schema: ComposeSpec,
      json: obj({
        out: { type: "string" }, w: { type: "integer" }, h: { type: "integer" },
        background: { type: "object", properties: { image: { type: "string" }, color: { type: "string" }, gradient: { type: "array", items: { type: "string" } } } },
        texts: { type: "array", items: { type: "object", properties: {
          text: { type: "string" }, x: { type: "number" }, y: { type: "number" }, width: { type: "number" }, size: { type: "number" },
          color: { type: "string" }, weight: { type: "string", enum: ["normal", "bold"] }, align: { type: "string", enum: ["left", "center", "right"] },
          box: { type: "string", description: "màu nền sau chữ, vd. rgba(0,0,0,0.45)" },
        }, required: ["text", "x", "y", "size"] } },
        logo: { type: "object", properties: { image: { type: "string" }, x: { type: "number" }, y: { type: "number" }, width: { type: "number" } } },
      }, ["out", "w", "h", "background"]),
      run: (i, { agent, bus }) => media(bus).compose(agent, i),
      summary: (i) => `dựng ảnh ${i.w}×${i.h} → ${i.out}`,
    }),
    view_image: def({
      description: "Xem một ảnh (trong workspace hoặc asset:<tên>) để kiểm tra bằng mắt; trả về ảnh thu nhỏ kèm kích thước gốc.",
      schema: z.object({ path: z.string() }),
      json: obj({ path: { type: "string" } }, ["path"]),
      run: async ({ path: p }, { bus }) => {
        const v = await media(bus).view(p);
        return [
          { type: "text", text: `${p}: ${v.w}×${v.h}px` },
          { type: "image", source: { type: "base64", media_type: v.mediaType, data: v.data } },
        ] satisfies Blocks;
      },
      summary: (i) => `xem ${i.path}`,
    }),
    list_assets: def({
      description: "Hồ sơ thương hiệu của khách (BRAND) và danh sách ảnh khách đã gửi (dùng bằng asset:<tên>).",
      schema: z.object({}),
      json: obj({}, []),
      run: (_i, { bus }) => media(bus).assets(),
      summary: () => "hồ sơ thương hiệu + ảnh khách",
    }),
  } satisfies Record<ToolName, ToolImpl<z.ZodTypeAny>>;

  const available = (n: string): n is ToolName =>
    n in REGISTRY && (spec.commands || n !== "run_command") && (!!spec.social || !SOCIAL_TOOLS.includes(n as ToolName));

  return {
    /** Định nghĩa tool gửi cho Claude (bỏ tool không khả dụng ở công ty này). */
    definitions(names: ToolName[]): Anthropic.Tool[] {
      return names.filter(available).map((n) => ({ name: n, description: REGISTRY[n].description, input_schema: REGISTRY[n].json }));
    },
    /** Thực thi 1 tool_use. Lỗi (kể cả vi phạm sandbox) trả về cho model dưới dạng is_error, không làm sập vòng lặp. */
    async execute(
      name: string, rawInput: unknown, ctx: { agent: string; bus: OfficeBus; allowed: ToolName[] },
    ): Promise<{ content: string | Blocks; isError: boolean }> {
      if (!available(name) || !ctx.allowed.includes(name)) {
        return { content: `Tool không khả dụng cho vai trò của bạn: ${name}`, isError: true };
      }
      const impl = REGISTRY[name] as ToolImpl<z.ZodTypeAny>;
      const parsed = impl.schema.safeParse(rawInput);
      if (!parsed.success) return { content: `Input không hợp lệ: ${parsed.error.message}`, isError: true };
      ctx.bus.toolCalled(ctx.agent, name, impl.summary(parsed.data));
      try {
        const out = await impl.run(parsed.data, ctx);
        return { content: typeof out === "string" ? out : Array.isArray(out) ? out : String(out), isError: false };
      } catch (e) {
        return { content: `Lỗi: ${e instanceof Error ? e.message : String(e)}`, isError: true };
      }
    },
  };
}
export type Toolkit = ReturnType<typeof createToolkit>;
