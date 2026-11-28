import { z } from "zod";

import { ID_RE } from "./industries";

/**
 * Id vai trò/giai đoạn là chuỗi; schema chỉ kiểm tra định dạng. Việc id có thuộc ngành của dự án hay không
 * được kiểm tra ở Company (server) và khi hiển thị (web), dựa trên template ngành nghề.
 */
export const AgentId = z.string().regex(ID_RE);
export const RoleId = AgentId;
export type RoleId = string;

/** Người gửi/nhận: id vai trò hoặc "ceo". */
export const Recipient = AgentId;
export type Recipient = string;

export const ProjectPhase = z.string().regex(ID_RE);
export type ProjectPhase = string;

/** File đánh dấu workspace chỉ chứa sản phẩm mẫu (do kịch bản mock ghi), không phải do agent tạo. */
export const SAMPLE_MARKER = ".ai-office-sample";

export const TaskStatus = z.enum(["todo", "doing", "review", "done", "blocked"]);
export type TaskStatus = z.infer<typeof TaskStatus>;

export const Task = z.object({
  id: z.number().int(),
  projectId: z.string(),
  title: z.string(),
  description: z.string().default(""),
  assignee: RoleId,
  status: TaskStatus,
  createdBy: Recipient,
});
export type Task = z.infer<typeof Task>;

/**
 * Bài đăng mạng xã hội (Fanpage). Trạng thái do server kiểm soát (máy trạng thái), agent chỉ gọi tool chuyển bước:
 * content_review → design → final_review → ready → awaiting_ceo → scheduled/published; bị trả lại → revise_content/revise_design.
 */
export const PostStatus = z.enum([
  "content_review", "revise_content", "design", "revise_design", "final_review", "ready",
  "awaiting_ceo", "scheduled", "published", "failed",
]);
export type PostStatus = z.infer<typeof PostStatus>;
export const PostImage = z.object({ path: z.string(), w: z.number().int(), h: z.number().int() });
export type PostImage = z.infer<typeof PostImage>;
export const PostNote = z.object({
  by: Recipient, ts: z.number(), text: z.string(),
  kind: z.enum(["submit", "approve", "reject", "ceo_reject", "ceo_approve", "info", "error"]),
});
export type PostNote = z.infer<typeof PostNote>;
export const Post = z.object({
  id: z.number().int(),
  projectId: z.string(),
  officeId: z.string(),
  status: PostStatus,
  title: z.string(),
  caption: z.string(),
  hashtags: z.array(z.string()),
  layout: z.string(),
  imageBriefs: z.array(z.string()),
  images: z.array(PostImage),
  /** Epoch ms. */
  scheduledAt: z.number().optional(),
  timeReason: z.string().optional(),
  fbPostId: z.string().optional(),
  /** Không có cấu hình Facebook: đăng/hẹn giờ chỉ là mô phỏng. */
  simulated: z.boolean().optional(),
  notes: z.array(PostNote),
  updatedAt: z.number(),
});
export type Post = z.infer<typeof Post>;

/**
 * Event là hợp đồng duy nhất giữa "bộ não" (server) và "hình hài" (3D).
 * Mọi thứ hiển thị trong văn phòng đều suy ra từ luồng Event này.
 */
const base = { ts: z.number(), projectId: z.string() };

export const OfficeEvent = z.discriminatedUnion("type", [
  z.object({ ...base, type: z.literal("agent.thinking"), agent: RoleId }),
  z.object({ ...base, type: z.literal("agent.idle"), agent: RoleId }),
  z.object({
    ...base, type: z.literal("agent.tool_call"), agent: RoleId,
    tool: z.string(), summary: z.string(),
  }),
  z.object({
    ...base, type: z.literal("agent.message"), from: Recipient, to: Recipient, text: z.string(),
  }),
  z.object({ ...base, type: z.literal("task.updated"), task: Task }),
  z.object({ ...base, type: z.literal("project.created"), officeId: z.string(), industry: z.string(), brief: z.string() }),
  z.object({ ...base, type: z.literal("project.phase"), phase: ProjectPhase }),
  z.object({
    ...base, type: z.literal("approval.requested"), id: z.string(),
    from: RoleId, title: z.string(), body: z.string(),
    /** Duyệt một bài đăng: web hiện bản xem trước của bài. */
    postId: z.number().int().optional(),
  }),
  z.object({ ...base, type: z.literal("post.updated"), post: Post }),
  z.object({ ...base, type: z.literal("approval.resolved"), id: z.string(), approved: z.boolean(), note: z.string().optional() }),
  z.object({
    ...base, type: z.literal("usage"), agent: RoleId,
    inputTokens: z.number(), outputTokens: z.number(), totalTokens: z.number(),
  }),
  z.object({ ...base, type: z.literal("system"), level: z.enum(["info", "warn", "error"]), text: z.string() }),
]);
export type OfficeEvent = z.infer<typeof OfficeEvent>;

/** Distributive Omit, để phát Event mà không cần điền ts/projectId thủ công. */
export type NewEvent = OfficeEvent extends infer E ? (E extends unknown ? Omit<E, "ts" | "projectId"> : never) : never;

/** Lệnh từ CEO (web HUD / CLI) gửi lên server. */
export const CeoCommand = z.discriminatedUnion("type", [
  z.object({ type: z.literal("office.create"), industry: z.string().regex(ID_RE), name: z.string().trim().min(1).max(60) }),
  z.object({ type: z.literal("project.create"), brief: z.string().min(1), officeId: z.string().optional() }),
  z.object({ type: z.literal("ceo.message"), projectId: z.string(), text: z.string().min(1) }),
  z.object({ type: z.literal("approval.resolve"), projectId: z.string(), id: z.string(), approved: z.boolean(), note: z.string().optional() }),
  z.object({ type: z.literal("project.pause"), projectId: z.string() }),
  z.object({ type: z.literal("project.resume"), projectId: z.string() }),
  z.object({ type: z.literal("project.stop"), projectId: z.string() }),
]);
export type CeoCommand = z.infer<typeof CeoCommand>;

/** Văn phòng (công ty) của khách hàng: một ngành nghề, nhiều dự án. */
export interface Office { id: string; industry: string; name: string; createdAt: number }
export interface ProjectRow { id: string; brief: string; phase: string; createdAt: number; officeId: string }

export * from "./industries";
