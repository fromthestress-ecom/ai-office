import type { DepartmentTemplate, RoleTemplate, ToolName } from "./types";

/** Nhóm tool hay dùng. */
export const MSG: ToolName[] = ["send_message", "list_tasks"];
export const FILES: ToolName[] = ["read_file", "write_file", "list_files"];
/** Chuyên viên: nhắn tin, cập nhật task, đọc/ghi file. */
export const SPECIALIST: ToolName[] = [...MSG, "update_task", ...FILES];

type Override = Partial<Omit<RoleTemplate, "id">>;

export interface CoreOptions {
  /** Phòng điều hành (COO + Lễ tân). */
  exec?: { name?: string; color?: string; coo?: Override; receptionist?: Override };
  /** Phòng quản lý dự án (PM + vai trò thêm). */
  pmo?: { id?: string; name?: string; color?: string; pm?: Override; extra?: RoleTemplate[]; decor?: DepartmentTemplate["decor"] };
}

const COO: RoleTemplate = {
  id: "coo", name: "Linh", title: "Chief of Staff / COO",
  tier: "strong", effort: "medium",
  tools: [...MSG, "create_task", "update_task", "read_file", "list_files", "request_approval"],
  persona:
    "Bạn là cầu nối duy nhất giữa CEO và công ty. Nhận yêu cầu của CEO, làm rõ phạm vi ngắn gọn, giao cho PM, " +
    "và báo cáo tiến độ/kết quả cho CEO bằng ngôn ngữ của CEO. Không tự làm phần việc chuyên môn. Chỉ xin CEO duyệt ở các cổng quan trọng.",
  look: { skin: "#f1c9a5", hair: "#2a1d18", hairStyle: "long", shirt: "#f4f4f6", pants: "#1d2433", blazer: "#26354f", female: true },
  color: "#f4b942",
  desk: { top: "#d8c6a4", chair: "#8a5a3c", screens: ["chart"], props: ["lamp"] },
};

const RECEPTIONIST: RoleTemplate = {
  id: "receptionist", name: "Mai", title: "Lễ tân / Office Admin",
  tier: "light", effort: "low", tools: ["send_message"],
  persona: "Bạn đón tiếp khách và chuyển thông tin liên lạc cho COO. Trả lời ngắn, lịch sự.",
  look: { skin: "#e0ac82", hair: "#3a2a22", hairStyle: "bun", shirt: "#e27a9d", pants: "#2a2d36", female: true, headset: true },
  color: "#f58fb2",
  desk: { kind: "reception", top: "#e9dcc6", chair: "#c25b7a", screens: ["mail"] },
};

const PM: RoleTemplate = {
  id: "pm", name: "Hùng", title: "Project Manager",
  tier: "strong", effort: "medium",
  tools: [...MSG, "create_task", "update_task", "read_file", "list_files", "request_approval", "set_phase"],
  persona:
    "Bạn quản lý vòng đời dự án. Chia backlog thành task nhỏ có tiêu chí hoàn thành rõ, giao đúng người, theo dõi và gỡ vướng. " +
    "Bạn là người chốt khi các agent bất đồng. Chỉ chuyển giai đoạn khi đã có sản phẩm bàn giao của giai đoạn trước.",
  look: { skin: "#e0ac82", hair: "#1c1a1a", hairStyle: "short", shirt: "#f2f3f7", pants: "#2c3140", blazer: "#59616f", tie: "#2f5aa8" },
  color: "#5aa9e6",
  desk: { top: "#e2e8f0", chair: "#3f6fb0", screens: ["kanban"] },
};

const merge = (base: RoleTemplate, o?: Override): RoleTemplate =>
  o ? { ...base, ...o, look: { ...base.look, ...o.look }, desk: { ...base.desk, ...o.desk } } : base;

/**
 * Phòng ban lõi dùng chung mọi ngành: Điều hành [coo, receptionist] và Quản lý dự án [pm, ...extra].
 * Id vai trò lõi cố định (coo, receptionist, pm) để kịch bản và hành vi chung hoạt động ở mọi ngành.
 */
export function coreDepartments(o: CoreOptions = {}): [DepartmentTemplate, DepartmentTemplate] {
  return [
    {
      id: "exec", name: o.exec?.name ?? "Điều hành", label: "Lễ tân · Điều hành", color: o.exec?.color ?? "#cdbfa6", core: true,
      roles: [merge(COO, o.exec?.coo), merge(RECEPTIONIST, o.exec?.receptionist)],
    },
    {
      id: o.pmo?.id ?? "pmo", name: o.pmo?.name ?? "Quản lý dự án", color: o.pmo?.color ?? "#b5c6dc", core: true,
      decor: o.pmo?.decor ?? ["whiteboard"],
      roles: [merge(PM, o.pmo?.pm), ...(o.pmo?.extra ?? [])],
    },
  ];
}
