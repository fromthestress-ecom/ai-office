/**
 * Mẫu ngành nghề (IndustryTemplate): dữ liệu thuần mô tả một loại công ty — phòng ban, nhân sự, quy trình,
 * kịch bản mock. Server dùng để dựng agent, web dùng để dựng văn phòng 3D. Thêm ngành mới = thêm 1 file template.
 */

import type { SkillId } from "./skills/facebook";

/** Định dạng id của vai trò/giai đoạn/phòng ban. "ceo" được dành riêng cho con người. */
export const ID_RE = /^[a-z][a-z0-9_]{0,31}$/;

export const TOOL_NAMES = [
  "send_message", "list_tasks", "create_task", "update_task",
  "read_file", "write_file", "list_files", "run_command",
  "request_approval", "set_phase",
  // Fanpage (chỉ có ở ngành có template.social)
  "submit_post", "review_post", "attach_images", "schedule_post", "list_posts", "post_history",
  "generate_image", "compose_image", "view_image", "list_assets",
] as const;
/** Tool của quy trình bài đăng mạng xã hội: chỉ bật khi template có `social`. */
export const SOCIAL_TOOLS: readonly ToolName[] = [
  "submit_post", "review_post", "attach_images", "schedule_post", "list_posts", "post_history",
  "generate_image", "compose_image", "view_image", "list_assets",
];
export type ToolName = (typeof TOOL_NAMES)[number];

/** Loại nội dung trên màn hình máy tính ở bàn làm việc. */
export type ScreenKind = "code" | "design" | "doc" | "kanban" | "terminal" | "chart" | "mail";

export type HairStyle = "short" | "long" | "bun" | "curly" | "cap" | "bald" | "side";
/** Ngoại hình nhân vật 3D. */
export interface Look {
  skin: string; hair: string; hairStyle: HairStyle;
  shirt: string; pants: string; shoes?: string;
  female?: boolean; glasses?: boolean; tie?: string; hoodie?: boolean; headset?: boolean; blazer?: string;
  scale?: number;
}

/** Đồ trên bàn: đèn bàn, sổ phác thảo (hồng), máy tính bảng. */
export type DeskProp = "lamp" | "sketchpad" | "tablet";

export interface DeskStyle {
  /** "reception": bàn đặt sau quầy lễ tân ở sảnh. */
  kind?: "standard" | "reception";
  top: string;
  chair: string;
  screens: [ScreenKind, ScreenKind?];
  props?: DeskProp[];
}

export interface RoleTemplate {
  id: string;
  name: string;            // tên nhân vật hiển thị
  title: string;           // chức danh
  tier: "strong" | "mid" | "light";
  effort: "low" | "medium" | "high";
  tools: ToolName[];
  /** Mô tả công việc. Dòng quy trình và dòng bàn giao được sinh tự động từ template. */
  persona: string;
  /** File bàn giao chính (sinh dòng "Bàn giao: …" trong prompt). */
  deliverables?: string[];
  /** Kỹ năng (kiến thức) chèn vào prompt, vd. kích thước ảnh Facebook. */
  skills?: SkillId[];
  look: Look;
  /** Màu nhấn của thẻ tên. */
  color: string;
  desk: DeskStyle;
}

export type DecorKind = "whiteboard" | "bookshelf" | "tv_chart" | "tv_design" | "poster" | "plants";

export interface DepartmentTemplate {
  id: string;
  name: string;            // tên phòng ban (prompt + HUD)
  label?: string;          // nhãn khu vực trong 3D, mặc định = name
  color: string;           // màu thảm khu vực
  core?: boolean;          // phòng ban lõi dùng chung mọi ngành
  decor?: DecorKind[];
  roles: RoleTemplate[];
}

export interface PhaseTemplate {
  id: string;
  label: string;
  /** Có giá trị ⇒ giai đoạn này là cổng cần CEO duyệt (vd. "Duyệt PRD"). */
  gate?: string;
}

/** Kịch bản giả lập (không tốn token) dùng chung cho server mock và demo trong trình duyệt. */
export type MockStep =
  | { say: [from: string, to: string, text: string] }
  | { tool: [agent: string, tool: string, summary: string] }
  | { think: string }
  | { idle: string }
  | { phase: string }
  | { approve: [from: string, title: string, body: string] }
  | { wait: number }
  /** Cập nhật một bài đăng (mock): gộp vào trạng thái bài theo id. */
  | { post: MockPost };

/** Ảnh mẫu của mock: vẽ bằng code (gradient + chữ), không gọi API tạo ảnh. */
export interface MockImage { path: string; w: number; h: number; bg: [string, string]; text: string }
export interface MockPost {
  id: number;
  /** Người thực hiện bước này (để hiện tool call trong văn phòng). */
  by: string;
  status: string;
  title?: string;
  caption?: string;
  hashtags?: string[];
  layout?: string;
  imageBriefs?: string[];
  images?: MockImage[];
  /** Giờ đăng dạng "YYYY-MM-DD HH:mm" (giờ Việt Nam), tính từ ngày chạy mock nếu chỉ có "+Nd HH:mm". */
  scheduledAt?: string;
  timeReason?: string;
  note?: string;
}

export interface IndustryTemplate {
  id: string;
  name: string;            // "Công ty phần mềm"
  tagline: string;
  icon: string;            // emoji
  /** Mô tả công ty trong system prompt của mọi nhân viên. */
  preamble: string;
  departments: DepartmentTemplate[];
  /** phases[0] là giai đoạn bắt đầu; giai đoạn cuối luôn là "done". */
  phases: PhaseTemplate[];
  /** Vai trò nhận brief và tin nhắn của CEO. */
  entryRole: string;
  /** Vai trò chuyển giai đoạn (dùng cho mock). */
  phaseOwner: string;
  workspace: {
    git: boolean;          // git init workspace dự án
    commands: boolean;     // cho phép run_command
    preview: boolean;      // sản phẩm là trang web xem trước được
  };
  facilities: { serverRoom?: boolean };
  /** Đội chăm sóc Fanpage: bật nhóm tool bài đăng và chỉ định ai làm bước nào. */
  social?: { platform: "facebook"; writer: string; designer: string; moderator: string };
  sampleBriefs: string[];
  mock: { script: MockStep[]; files: Record<string, string> };
}

/** Vai trò kèm thông tin phòng ban (dạng phẳng). */
export interface RoleInfo extends RoleTemplate {
  deptId: string;
  department: string;
}
