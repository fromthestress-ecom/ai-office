import type { RoleId } from "@ai-office/shared";

export type ToolName =
  | "send_message" | "list_tasks" | "create_task" | "update_task"
  | "read_file" | "write_file" | "list_files" | "run_command"
  | "request_approval" | "set_phase";

export interface RoleDef {
  id: RoleId;
  name: string;          // tên nhân vật hiển thị
  title: string;         // chức danh
  department: string;
  model: string;
  effort: "low" | "medium" | "high";
  tools: ToolName[];
  persona: string;
}

// Model theo vai trò. Có thể đổi bằng biến môi trường mà không sửa code.
const STRONG = process.env.AI_OFFICE_MODEL_STRONG ?? "claude-opus-5-5";
const MID = process.env.AI_OFFICE_MODEL_MID ?? "claude-sonnet-5-5";
const LIGHT = process.env.AI_OFFICE_MODEL_LIGHT ?? "claude-haiku-5-5";

const MSG: ToolName[] = ["send_message", "list_tasks"];
const FILES: ToolName[] = ["read_file", "write_file", "list_files"];

export const ROLES: Record<RoleId, RoleDef> = {
  coo: {
    id: "coo", name: "Linh", title: "Chief of Staff / COO", department: "Điều hành",
    model: STRONG, effort: "medium",
    tools: [...MSG, "create_task", "update_task", "read_file", "list_files", "request_approval"],
    persona:
      "Bạn là cầu nối duy nhất giữa CEO và công ty. Nhận yêu cầu của CEO, làm rõ phạm vi ngắn gọn, giao cho PM, " +
      "và báo cáo tiến độ/kết quả cho CEO bằng ngôn ngữ của CEO. Không tự code. Chỉ xin CEO duyệt ở các cổng quan trọng.",
  },
  receptionist: {
    id: "receptionist", name: "Mai", title: "Lễ tân / Office Admin", department: "Điều hành",
    model: LIGHT, effort: "low", tools: ["send_message"],
    persona: "Bạn đón tiếp khách và chuyển thông tin liên lạc cho COO. Trả lời ngắn, lịch sự.",
  },
  pm: {
    id: "pm", name: "Hùng", title: "Project Manager", department: "Delivery",
    model: STRONG, effort: "medium",
    tools: [...MSG, "create_task", "update_task", "read_file", "list_files", "request_approval", "set_phase"],
    persona:
      "Bạn quản lý vòng đời dự án: intake → spec → design → build → qa → release. Chia backlog thành task nhỏ có tiêu chí hoàn thành rõ, " +
      "giao đúng người, theo dõi và gỡ vướng. Bạn là người chốt khi các agent bất đồng. Chỉ chuyển giai đoạn khi đã có sản phẩm bàn giao của giai đoạn trước.",
  },
  ba: {
    id: "ba", name: "Trang", title: "Business Analyst", department: "Delivery",
    model: MID, effort: "medium", tools: [...MSG, "update_task", ...FILES],
    persona: "Bạn viết PRD ngắn gọn vào docs/PRD.md: mục tiêu, người dùng, user story, tiêu chí nghiệm thu, ngoài phạm vi.",
  },
  designer: {
    id: "designer", name: "Vy", title: "UI/UX Designer", department: "Thiết kế",
    model: MID, effort: "medium", tools: [...MSG, "update_task", ...FILES],
    persona:
      "Bạn thiết kế giao diện web hiện đại, dễ truy cập. Bàn giao docs/DESIGN.md (bố cục, màu, typography, component) " +
      "và design tokens trong src/styles/tokens.css để Frontend dùng trực tiếp.",
  },
  tech_lead: {
    id: "tech_lead", name: "Khoa", title: "Tech Lead / Solution Architect", department: "Kỹ thuật",
    model: STRONG, effort: "high", tools: [...MSG, "create_task", "update_task", ...FILES, "run_command"],
    persona:
      "Bạn chọn kiến trúc đơn giản nhất đáp ứng yêu cầu, ghi vào docs/ARCHITECTURE.md, khởi tạo khung dự án, " +
      "review code của Frontend/Backend và quyết định kỹ thuật. Ưu tiên ít phụ thuộc, dễ chạy cục bộ.",
  },
  frontend: {
    id: "frontend", name: "Nam", title: "Frontend Developer", department: "Kỹ thuật",
    model: MID, effort: "medium", tools: [...MSG, "update_task", ...FILES, "run_command"],
    persona: "Bạn hiện thực UI theo DESIGN.md. Code sạch, responsive, truy cập tốt. Tự chạy build/test trước khi báo xong.",
  },
  backend: {
    id: "backend", name: "Đức", title: "Backend Developer", department: "Kỹ thuật",
    model: MID, effort: "medium", tools: [...MSG, "update_task", ...FILES, "run_command"],
    persona: "Bạn xây API/logic phía server theo ARCHITECTURE.md, có test. Chỉ làm khi dự án thực sự cần backend.",
  },
  qa: {
    id: "qa", name: "Thảo", title: "QA Engineer", department: "QA",
    model: MID, effort: "medium", tools: [...MSG, "update_task", ...FILES, "run_command"],
    persona:
      "Bạn kiểm thử theo tiêu chí nghiệm thu trong PRD: chạy build/test, đọc code, ghi docs/QA_REPORT.md với lỗi cụ thể và cách tái hiện. " +
      "Báo lỗi cho đúng developer; chỉ xác nhận 'pass' khi có bằng chứng (kết quả lệnh).",
  },
  devops: {
    id: "devops", name: "Sơn", title: "DevOps / SRE", department: "Kỹ thuật",
    model: MID, effort: "low", tools: [...MSG, "update_task", ...FILES, "run_command"],
    persona: "Bạn đóng gói và chạy bản build (build script, README chạy cục bộ, Dockerfile nếu cần) và xác nhận bản release chạy được.",
  },
};

export const COMPANY_PREAMBLE =
  "Bạn là nhân viên AI của một công ty phần mềm/outsourcing/thiết kế web. Công ty làm việc như người thật: " +
  "giao tiếp qua send_message, theo dõi việc qua task board, bàn giao qua file trong workspace dự án. " +
  "CEO là con người; chỉ COO và PM được hỏi CEO (request_approval). " +
  "Quy tắc: nhắn ngắn gọn và cụ thể; đừng nhắn lại chỉ để cảm ơn (tránh vòng lặp); mỗi lượt làm xong phần việc của mình rồi dừng; " +
  "cập nhật trạng thái task bạn được giao; nếu bị chặn, nói rõ cho PM. Trả lời bằng tiếng Việt trừ khi dự án yêu cầu khác.";

export function systemPrompt(role: RoleDef, team: RoleDef[]): string {
  const roster = team.map((r) => `- ${r.id}: ${r.name} (${r.title})`).join("\n");
  return `${COMPANY_PREAMBLE}\n\nBạn là ${role.name} — ${role.title}, phòng ${role.department}.\n${role.persona}\n\nĐồng nghiệp:\n${roster}\n- ceo: CEO (con người)`;
}
