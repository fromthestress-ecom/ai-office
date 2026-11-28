/**
 * Kỹ năng Facebook dạng dữ liệu: kích thước ảnh theo bố cục bài đăng và kinh nghiệm chọn giờ đăng.
 * Kích thước lấy từ bài "Kích thước ảnh Facebook mới nhất 2026" (Advertising Vietnam, 12/2025).
 * Server dùng để kiểm tra ảnh, prompt dùng để dạy agent, web dùng để dựng bản xem trước.
 */

export interface FbImageSpec { w: number; h: number; role: "main" | "sub" }
export interface FbLayout {
  id: string;
  label: string;
  images: FbImageSpec[];
  /** Hợp với loại nội dung nào. */
  use: string;
}

const sq = (n: number, role: FbImageSpec["role"] = "sub"): FbImageSpec => ({ w: n, h: n, role });
const img = (w: number, h: number, role: FbImageSpec["role"] = "main"): FbImageSpec => ({ w, h, role });

export const FB_LAYOUTS = [
  { id: "single_portrait", label: "1 ảnh dọc 4:5", images: [img(1080, 1350)], use: "Mặc định tốt nhất trên điện thoại: sản phẩm, chân dung, mẹo ngắn, khuyến mãi." },
  { id: "single_square", label: "1 ảnh vuông", images: [img(1200, 1200)], use: "Câu nói hay, thông báo ngắn, đồ hoạ có chữ cân đối." },
  { id: "single_landscape", label: "1 ảnh ngang 3:2", images: [img(1200, 800)], use: "Không gian, sự kiện, ảnh nhóm, toàn cảnh cửa hàng." },
  { id: "text_image", label: "Chữ + 1 ảnh vuông lớn", images: [img(1440, 1440)], use: "Bài caption dài kể chuyện, kèm một ảnh minh hoạ." },
  { id: "two_landscape", label: "2 ảnh ngang xếp chồng", images: [img(1200, 600), img(1200, 600, "sub")], use: "So sánh trước/sau, hai lựa chọn." },
  { id: "two_portrait", label: "2 ảnh dọc cạnh nhau", images: [img(600, 1200), img(600, 1200, "sub")], use: "Hai sản phẩm, hai phong cách, đôi (cặp) đối lập." },
  { id: "three_main_landscape", label: "3 ảnh: 1 ngang lớn + 2 vuông", images: [img(1920, 960), sq(1920), sq(1920)], use: "Một ảnh chủ đạo và hai chi tiết." },
  { id: "three_main_portrait", label: "3 ảnh: 1 dọc lớn + 2 vuông", images: [img(960, 1920), sq(1920), sq(1920)], use: "Sản phẩm dáng cao (chai, ly, người mẫu) kèm hai chi tiết." },
  { id: "four_square", label: "4 ảnh vuông", images: [sq(1920, "main"), sq(1920), sq(1920), sq(1920)], use: "Bộ sưu tập, menu, 4 bước hướng dẫn." },
  { id: "four_main_landscape", label: "4 ảnh: 1 ngang lớn + 3 vuông", images: [img(1920, 1280), sq(1920), sq(1920), sq(1920)], use: "Sự kiện/không gian + 3 khoảnh khắc." },
  { id: "four_main_portrait", label: "4 ảnh: 1 dọc lớn + 3 vuông", images: [img(1280, 1920), sq(1920), sq(1920), sq(1920)], use: "Sản phẩm chính + 3 biến thể/màu." },
  { id: "five_square", label: "5 ảnh: 2 vuông lớn + 3 vuông", images: [sq(1920, "main"), sq(1920, "main"), sq(1920), sq(1920), sq(1920)], use: "Album nhiều sản phẩm, review nhiều góc." },
  { id: "five_portrait", label: "5 ảnh: 2 vuông lớn + 3 ngang", images: [sq(1920, "main"), sq(1920, "main"), img(1920, 1280, "sub"), img(1920, 1280, "sub"), img(1920, 1280, "sub")], use: "Album sự kiện có ảnh ngang." },
  { id: "link", label: "Chia sẻ link 1.91:1", images: [img(1200, 628)], use: "Bài dẫn về website/blog." },
] as const satisfies readonly FbLayout[];

export type FbLayoutId = (typeof FB_LAYOUTS)[number]["id"];
export const FB_LAYOUT_IDS = FB_LAYOUTS.map((l) => l.id) as FbLayoutId[];
export const fbLayout = (id: string): FbLayout | undefined => (FB_LAYOUTS as readonly FbLayout[]).find((l) => l.id === id);

/** Kích thước chuẩn khác (không phải bài đăng feed). */
export const FB_OTHER_SIZES = { story: img(1080, 1920), avatar: img(1000, 1000), cover: img(1920, 1080), event: img(1920, 1008) };

/** Múi giờ dùng khi chọn giờ đăng cho khách Việt Nam. */
export const FB_TIMEZONE = "Asia/Ho_Chi_Minh";

const sizeText = () =>
  [
    "KỸ NĂNG: Kích thước ảnh Facebook 2026 (theo Advertising Vietnam). Mỗi bài chọn đúng MỘT bố cục (layout); số ảnh và kích thước phải khớp chính xác:",
    ...FB_LAYOUTS.map((l) => `- ${l.id} — ${l.label}: ${l.images.map((i) => `${i.w}×${i.h}`).join(" + ")}. Dùng khi: ${l.use}`),
    "Quy tắc: ảnh đầu tiên là ảnh chính và quyết định cách Facebook xếp bố cục; chữ trên ảnh nên chiếm dưới ~20% diện tích; " +
      "chừa lề an toàn (không đặt chữ/logo sát mép); ảnh dọc 4:5 chiếm nhiều màn hình điện thoại nhất nên là lựa chọn mặc định khi phân vân. " +
      "Đổi bố cục giữa các bài theo nội dung để page không đơn điệu (đừng dùng một bố cục cho 3 bài liền nhau). " +
      `Story/Reels: ${FB_OTHER_SIZES.story.w}×${FB_OTHER_SIZES.story.h}.`,
  ].join("\n");

const postingText = () =>
  [
    `KỸ NĂNG: Chọn giờ đăng (người xem Việt Nam, múi giờ ${FB_TIMEZONE}). Đây là kinh nghiệm chung, dùng khi page chưa đủ số liệu:`,
    "- Khung mạnh: trưa 11:30–13:00 và tối 19:30–22:00; sáng 7:00–8:30 hợp nội dung nhẹ/động lực.",
    "- Ăn uống: trước bữa (10:30–11:30, 16:30–18:00). Thời trang/mỹ phẩm: tối và cuối tuần. B2B/dịch vụ doanh nghiệp: giờ hành chính ngày thường (8:30–10:00, 14:00–16:00).",
    "- Khuyến mãi gấp: đăng sớm trong ngày để có thời gian lan toả. Cuối tuần: dời muộn hơn 1–2 giờ so với ngày thường.",
    "- Không đăng 0:00–6:00. Các bài cách nhau ít nhất 3 giờ; đừng đăng đúng một giờ mỗi ngày.",
    "- Khi post_history có từ ~10 bài có số liệu: ưu tiên khung giờ có tương tác trung bình cao nhất của chính page, vẫn thử một khung mới khoảng 1/5 số bài để học thêm.",
    "Luôn ghi lý do chọn giờ (loại nội dung + dữ liệu/kinh nghiệm đã dùng).",
  ].join("\n");

export const SKILLS = {
  fb_image_sizes: { title: "Kích thước ảnh Facebook", text: sizeText },
  fb_posting_time: { title: "Chọn giờ đăng Facebook", text: postingText },
} as const;
export type SkillId = keyof typeof SKILLS;
export const SKILL_IDS = Object.keys(SKILLS) as SkillId[];
export const skillText = (id: SkillId) => SKILLS[id].text();
