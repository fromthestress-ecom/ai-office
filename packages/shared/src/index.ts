import { z } from "zod";

export const ROLE_IDS = [
  "coo", "receptionist", "pm", "ba", "designer",
  "tech_lead", "frontend", "backend", "qa", "devops",
] as const;
export const RoleId = z.enum(ROLE_IDS);

/** Thông tin hiển thị của nhân viên (dùng chung cho server và 3D). */
export const ROLE_META: Record<(typeof ROLE_IDS)[number], { name: string; title: string; department: string }> = {
  coo: { name: "Linh", title: "Chief of Staff / COO", department: "Điều hành" },
  receptionist: { name: "Mai", title: "Lễ tân / Office Admin", department: "Điều hành" },
  pm: { name: "Hùng", title: "Project Manager", department: "Delivery" },
  ba: { name: "Trang", title: "Business Analyst", department: "Delivery" },
  designer: { name: "Vy", title: "UI/UX Designer", department: "Thiết kế" },
  tech_lead: { name: "Khoa", title: "Tech Lead / Solution Architect", department: "Kỹ thuật" },
  frontend: { name: "Nam", title: "Frontend Developer", department: "Kỹ thuật" },
  backend: { name: "Đức", title: "Backend Developer", department: "Kỹ thuật" },
  qa: { name: "Thảo", title: "QA Engineer", department: "QA" },
  devops: { name: "Sơn", title: "DevOps / SRE", department: "Kỹ thuật" },
};
export type RoleId = z.infer<typeof RoleId>;

export const Recipient = z.union([RoleId, z.literal("ceo")]);
export type Recipient = z.infer<typeof Recipient>;

/** Dự án đi qua các giai đoạn; mỗi cổng (gate) cần CEO duyệt. */
export const PROJECT_PHASES = ["intake", "spec", "design", "build", "qa", "release", "done"] as const;
export const ProjectPhase = z.enum(PROJECT_PHASES);
export type ProjectPhase = z.infer<typeof ProjectPhase>;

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
  z.object({ ...base, type: z.literal("project.phase"), phase: ProjectPhase }),
  z.object({
    ...base, type: z.literal("approval.requested"), id: z.string(),
    from: RoleId, title: z.string(), body: z.string(),
  }),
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
  z.object({ type: z.literal("project.create"), brief: z.string().min(1) }),
  z.object({ type: z.literal("ceo.message"), projectId: z.string(), text: z.string().min(1) }),
  z.object({ type: z.literal("approval.resolve"), projectId: z.string(), id: z.string(), approved: z.boolean(), note: z.string().optional() }),
  z.object({ type: z.literal("project.pause"), projectId: z.string() }),
  z.object({ type: z.literal("project.resume"), projectId: z.string() }),
  z.object({ type: z.literal("project.stop"), projectId: z.string() }),
]);
export type CeoCommand = z.infer<typeof CeoCommand>;

export * from "./mock-script";
