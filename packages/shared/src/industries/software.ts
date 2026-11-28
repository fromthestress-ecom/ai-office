import { coreDepartments, FILES, MSG } from "./core";
import * as mock from "./software-mock";
import type { IndustryTemplate, RoleTemplate, ToolName } from "./types";

const DEV: ToolName[] = [...MSG, "update_task", ...FILES, "run_command"];

// Lưu ý: id vai trò/giai đoạn của template đã phát hành KHÔNG được đổi (dự án cũ trong DB tham chiếu tới).
const BA: RoleTemplate = {
  id: "ba", name: "Trang", title: "Business Analyst", tier: "mid", effort: "medium",
  tools: [...MSG, "update_task", ...FILES],
  persona: "Bạn viết PRD ngắn gọn vào docs/PRD.md: mục tiêu, người dùng, user story, tiêu chí nghiệm thu, ngoài phạm vi.",
  look: { skin: "#f6d7bd", hair: "#5a3a26", hairStyle: "side", shirt: "#4f9a79", pants: "#33384a", female: true, glasses: true },
  color: "#7fc8a9",
  desk: { top: "#e2e8f0", chair: "#3f8f6f", screens: ["doc"], props: ["lamp"] },
};

export const software: IndustryTemplate = {
  id: "software",
  name: "Công ty phần mềm",
  tagline: "Outsourcing, thiết kế web, ứng dụng — từ PRD tới bản release chạy được.",
  icon: "💻",
  preamble: "Bạn là nhân viên AI của một công ty phần mềm/outsourcing/thiết kế web.",
  departments: [
    ...coreDepartments({ pmo: { id: "delivery", name: "Delivery", extra: [BA] } }),
    {
      id: "design", name: "Thiết kế", label: "Design", color: "#cdbce0", decor: ["tv_design"],
      roles: [{
        id: "designer", name: "Vy", title: "UI/UX Designer", tier: "mid", effort: "medium",
        tools: [...MSG, "update_task", ...FILES],
        persona:
          "Bạn thiết kế giao diện web hiện đại, dễ truy cập. Bàn giao docs/DESIGN.md (bố cục, màu, typography, component) " +
          "và design tokens trong src/styles/tokens.css để Frontend dùng trực tiếp.",
        look: { skin: "#c68e66", hair: "#2b1b14", hairStyle: "curly", shirt: "#8b63b8", pants: "#2b2f3a", female: true },
        color: "#c792ea",
        desk: { top: "#ece3f5", chair: "#8b63b8", screens: ["design", "design"], props: ["sketchpad", "tablet"] },
      }],
    },
    {
      id: "engineering", name: "Kỹ thuật", label: "Engineering", color: "#a9d0c8",
      roles: [
        {
          id: "tech_lead", name: "Khoa", title: "Tech Lead / Solution Architect", tier: "strong", effort: "high",
          tools: [...MSG, "create_task", "update_task", ...FILES, "run_command"],
          persona:
            "Bạn chọn kiến trúc đơn giản nhất đáp ứng yêu cầu, ghi vào docs/ARCHITECTURE.md, khởi tạo khung dự án, " +
            "review code của Frontend/Backend và quyết định kỹ thuật. Ưu tiên ít phụ thuộc, dễ chạy cục bộ.",
          look: { skin: "#f1c9a5", hair: "#3b2a1e", hairStyle: "short", shirt: "#c24d47", pants: "#262a33", hoodie: true, glasses: true },
          color: "#ef6f6c",
          desk: { top: "#dff0ec", chair: "#b8453f", screens: ["code", "doc"] },
        },
        {
          id: "frontend", name: "Nam", title: "Frontend Developer", tier: "mid", effort: "medium", tools: DEV,
          persona: "Bạn hiện thực UI theo DESIGN.md. Code sạch, responsive, truy cập tốt. Tự chạy build/test trước khi báo xong.",
          look: { skin: "#e0ac82", hair: "#171717", hairStyle: "cap", shirt: "#2f9b94", pants: "#3a4152", hoodie: true },
          color: "#4ecdc4",
          desk: { top: "#dff0ec", chair: "#2f9b94", screens: ["code", "design"] },
        },
        {
          id: "backend", name: "Đức", title: "Backend Developer", tier: "mid", effort: "medium", tools: DEV,
          persona: "Bạn xây API/logic phía server theo ARCHITECTURE.md, có test. Chỉ làm khi dự án thực sự cần backend.",
          look: { skin: "#8d5a3b", hair: "#101010", hairStyle: "side", shirt: "#4f66c4", pants: "#2b2f3a", glasses: true },
          color: "#6c8ef5",
          desk: { top: "#dff0ec", chair: "#4f66c4", screens: ["code", "terminal"] },
        },
        {
          id: "devops", name: "Sơn", title: "DevOps / SRE", tier: "mid", effort: "low", tools: DEV,
          persona: "Bạn đóng gói và chạy bản build (build script, README chạy cục bộ, Dockerfile nếu cần) và xác nhận bản release chạy được.",
          look: { skin: "#c68e66", hair: "#1a1a1a", hairStyle: "short", shirt: "#6b7280", pants: "#22252e", hoodie: true, headset: true },
          color: "#a0a7b4",
          desk: { top: "#dff0ec", chair: "#6b7280", screens: ["terminal", "chart"] },
        },
      ],
    },
    {
      id: "qa", name: "QA", label: "QA Lab", color: "#e8d9a8",
      roles: [{
        id: "qa", name: "Thảo", title: "QA Engineer", tier: "mid", effort: "medium", tools: DEV,
        persona:
          "Bạn kiểm thử theo tiêu chí nghiệm thu trong PRD: chạy build/test, đọc code, ghi docs/QA_REPORT.md với lỗi cụ thể và cách tái hiện. " +
          "Báo lỗi cho đúng developer; chỉ xác nhận 'pass' khi có bằng chứng (kết quả lệnh).",
        look: { skin: "#f6d7bd", hair: "#caa04a", hairStyle: "long", shirt: "#e0b341", pants: "#34394a", female: true },
        color: "#ffd166",
        desk: { top: "#f5ebc8", chair: "#c89a2a", screens: ["terminal", "code"], props: ["lamp"] },
      }],
    },
  ],
  phases: [
    { id: "intake", label: "Tiếp nhận" },
    { id: "spec", label: "Đặc tả", gate: "Duyệt PRD" },
    { id: "design", label: "Thiết kế" },
    { id: "build", label: "Xây dựng" },
    { id: "qa", label: "Kiểm thử" },
    { id: "release", label: "Phát hành", gate: "Duyệt release" },
    { id: "done", label: "Hoàn thành" },
  ],
  entryRole: "coo",
  phaseOwner: "pm",
  workspace: { git: true, commands: true, preview: true },
  facilities: { serverRoom: true },
  sampleBriefs: ["Làm landing page cho tiệm cà phê", "Làm trang đặt lịch cho phòng khám nha khoa", "Làm web app quản lý chi tiêu cá nhân"],
  mock: { script: mock.SCRIPT, files: mock.FILES },
};
