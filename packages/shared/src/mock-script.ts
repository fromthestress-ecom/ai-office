import type { RoleId, ProjectPhase } from "./index";

/** Kịch bản giả lập (không tốn token) dùng chung cho server mock và demo trong trình duyệt. */
export type MockStep =
  | { say: [from: RoleId | "ceo", to: RoleId | "ceo", text: string] }
  | { tool: [agent: RoleId, tool: string, summary: string] }
  | { think: RoleId }
  | { idle: RoleId }
  | { phase: ProjectPhase }
  | { approve: [from: RoleId, title: string, body: string] }
  | { wait: number };

export const MOCK_SCRIPT: MockStep[] = [
  { say: ["ceo", "coo", "Làm landing page cho tiệm cà phê"] },
  { think: "coo" }, { wait: 800 },
  { say: ["coo", "pm", "CEO cần landing page tiệm cà phê. Lập backlog giúp chị."] },
  { idle: "coo" }, { think: "pm" }, { wait: 800 },
  { tool: ["pm", "create_task", 'task "Viết PRD" → ba'] },
  { say: ["pm", "ba", "Viết PRD ngắn cho landing page cà phê."] },
  { idle: "pm" }, { think: "ba" }, { wait: 800 },
  { tool: ["ba", "write_file", "ghi docs/PRD.md"] }, { wait: 1200 },
  { say: ["ba", "pm", "PRD xong tại docs/PRD.md."] }, { idle: "ba" },
  { phase: "spec" },
  { approve: ["pm", "Duyệt PRD", "Xem docs/PRD.md — bản PRD landing page tiệm cà phê."] },
  { phase: "design" }, { say: ["pm", "designer", "Thiết kế giao diện theo PRD."] },
  { think: "designer" }, { tool: ["designer", "write_file", "ghi docs/DESIGN.md"] }, { wait: 1200 },
  { say: ["designer", "frontend", "Design tokens ở src/styles/tokens.css."] }, { idle: "designer" },
  { phase: "build" }, { think: "frontend" },
  { say: ["frontend", "tech_lead", "Anh review PR giúp em."] },
  { tool: ["frontend", "write_file", "ghi index.html"] }, { wait: 1200 },
  { tool: ["frontend", "run_command", "$ npm run build"] }, { wait: 1200 }, { idle: "frontend" },
  { phase: "qa" }, { think: "qa" }, { tool: ["qa", "run_command", "$ node test.js"] }, { wait: 1200 }, { tool: ["qa", "write_file", "ghi docs/QA_REPORT.md"] }, { wait: 600 },
  { say: ["qa", "pm", "Pass: build OK, 6/6 tiêu chí nghiệm thu."] }, { idle: "qa" },
  { phase: "release" }, { think: "devops" }, { tool: ["devops", "write_file", "ghi README.md"] }, { wait: 1000 },
  { idle: "devops" },
  { approve: ["pm", "Duyệt release", "Bản build sẵn sàng. Xem README.md để chạy cục bộ."] },
  { phase: "done" }, { say: ["coo", "ceo", "Kết thúc kịch bản demo. Đây là mô phỏng nên chưa có sản phẩm thật. Với agent thật, file dự án nằm ở workspaces/<mã dự án>/ trên máy chạy server."] },
];


/** File đánh dấu workspace chỉ chứa sản phẩm mẫu (do kịch bản mock ghi), không phải do agent tạo. */
export const SAMPLE_MARKER = ".ai-office-sample";

/** Sản phẩm mẫu: server mock ghi ra workspace thật, demo trong trình duyệt giữ trong bộ nhớ. Khoá = đường dẫn tương đối. */
export const MOCK_FILES: Record<string, string> = {
  "docs/PRD.md": `# PRD: Landing page tiệm cà phê

## Mục tiêu
Giúp khách quanh khu phố biết tiệm, xem thực đơn và tìm đường tới quán trong dưới 10 giây.

## Người dùng
- Khách đi bộ qua tìm quán cà phê ngon, mở cửa sớm.
- Dân văn phòng đặt đồ mang đi.

## User story
1. Là khách, tôi muốn xem thực đơn và giá để quyết định gọi món.
2. Là khách, tôi muốn thấy giờ mở cửa và địa chỉ để ghé quán.
3. Là khách, tôi muốn bấm gọi điện từ điện thoại.

## Tiêu chí nghiệm thu
- Trang tải dưới 2 giây, hiển thị tốt từ 360px.
- Có thực đơn, giờ mở cửa, địa chỉ, số điện thoại.

## Ngoài phạm vi
Đặt hàng online, thanh toán.
`,
  "docs/DESIGN.md": `# Thiết kế

- Phong cách: ấm, gần gũi, chữ lớn dễ đọc.
- Màu: nền kem #faf5ee, chữ nâu đậm #3b2a20, nhấn cam cháy #c8581f.
- Chữ: tiêu đề serif (Georgia), nội dung sans-serif hệ thống.
- Bố cục: hero → thực đơn (3 cột, 1 cột trên điện thoại) → giờ mở cửa/địa chỉ.
`,
  "index.html": `<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Hạt Cà Phê Nhỏ</title>
<style>
  :root { --bg:#faf5ee; --ink:#3b2a20; --accent:#c8581f; --card:#fff; }
  * { box-sizing:border-box; }
  body { margin:0; font:16px/1.6 system-ui,sans-serif; background:var(--bg); color:var(--ink); }
  header { padding:72px 20px 56px; text-align:center; background:linear-gradient(#f1e3d0,var(--bg)); }
  h1 { font:700 clamp(32px,6vw,56px)/1.1 Georgia,serif; margin:0 0 12px; }
  header p { margin:0 auto 24px; max-width:32em; }
  a.btn { display:inline-block; background:var(--accent); color:#fff; padding:12px 22px; border-radius:999px; text-decoration:none; font-weight:600; }
  main { max-width:960px; margin:0 auto; padding:24px 20px 64px; }
  h2 { font:700 28px Georgia,serif; margin:40px 0 16px; }
  .menu { display:grid; grid-template-columns:repeat(auto-fit,minmax(240px,1fr)); gap:16px; }
  .item { background:var(--card); border-radius:14px; padding:18px 20px; box-shadow:0 1px 4px #3b2a2014; }
  .item b { display:flex; justify-content:space-between; gap:12px; }
  .item span { color:var(--accent); }
  .info { display:grid; grid-template-columns:repeat(auto-fit,minmax(240px,1fr)); gap:16px; }
  footer { text-align:center; padding:24px; font-size:14px; opacity:.7; }
</style>
</head>
<body>
<header>
  <h1>Hạt Cà Phê Nhỏ</h1>
  <p>Cà phê rang xay mỗi sáng, pha chậm bằng tay. Ghé quán hoặc gọi mang đi.</p>
  <a class="btn" href="tel:0900000000">Gọi đặt món</a>
</header>
<main>
  <h2>Thực đơn</h2>
  <div class="menu">
    <div class="item"><b>Cà phê sữa đá <span>29.000đ</span></b>Robusta đậm, sữa đặc.</div>
    <div class="item"><b>Cold brew cam <span>45.000đ</span></b>Ủ lạnh 18 giờ, vỏ cam tươi.</div>
    <div class="item"><b>Cappuccino <span>42.000đ</span></b>Espresso, sữa tươi đánh bọt.</div>
    <div class="item"><b>Bạc xỉu <span>32.000đ</span></b>Nhiều sữa, vị dịu.</div>
    <div class="item"><b>Trà đào <span>38.000đ</span></b>Đào ngâm, trà lài.</div>
    <div class="item"><b>Bánh croissant <span>35.000đ</span></b>Nướng mới mỗi ngày.</div>
  </div>
  <h2>Ghé quán</h2>
  <div class="info">
    <div class="item"><b>Giờ mở cửa</b>Thứ 2 đến Chủ nhật, 6:30 đến 21:30.</div>
    <div class="item"><b>Địa chỉ</b>12 Ngõ Hoa, Quận 1 (dữ liệu mẫu).</div>
    <div class="item"><b>Điện thoại</b>0900 000 000</div>
  </div>
</main>
<footer>Trang mẫu có sẵn của kịch bản demo, không phải do AI viết.</footer>
</body>
</html>
`,
  "docs/QA_REPORT.md": `# Báo cáo QA

| Tiêu chí | Kết quả |
|---|---|
| Hiển thị tốt từ 360px | Đạt |
| Có thực đơn, giờ mở cửa, địa chỉ, điện thoại | Đạt |
| Nút gọi điện | Đạt |
| Tải dưới 2 giây (một file HTML, không phụ thuộc ngoài) | Đạt |

Không phát hiện lỗi chặn phát hành. (Kịch bản demo, chưa chạy kiểm thử thật.)
`,
  "README.md": `# Hạt Cà Phê Nhỏ

Trang tĩnh một file. Mở \`index.html\` bằng trình duyệt, hoặc xem qua link preview trong HUD của AI Office.
`,
};
