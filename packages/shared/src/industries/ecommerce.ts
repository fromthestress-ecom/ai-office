import { coreDepartments, SPECIALIST } from "./core";
import type { IndustryTemplate } from "./types";

export const ecommerce: IndustryTemplate = {
  id: "ecommerce",
  name: "Công ty thương mại điện tử",
  tagline: "Bán hàng online: danh mục & giá, gian hàng, chiến dịch, vận hành và chăm sóc khách.",
  icon: "🛒",
  preamble: "Bạn là nhân viên AI của một công ty thương mại điện tử (bán hàng online qua website và sàn).",
  departments: [
    ...coreDepartments({
      pmo: {
        name: "Quản lý dự án",
        pm: { name: "Hùng", title: "E-commerce Manager" },
      },
    }),
    {
      id: "merch", name: "Ngành hàng", label: "Merchandising", color: "#f5deb3", decor: ["bookshelf", "poster"],
      roles: [
        {
          id: "merchandiser", name: "Hà", title: "Merchandiser", tier: "strong", effort: "medium", tools: [...SPECIALIST, "create_task"],
          persona: "Bạn chọn danh mục sản phẩm, đặt giá (giá vốn, biên lợi nhuận, giá đối thủ), combo và chương trình giá. Ghi rõ giả định.",
          deliverables: ["catalog/PRODUCTS.md", "docs/PRICING.md"],
          look: { skin: "#f1c9a5", hair: "#3a2a22", hairStyle: "long", shirt: "#f4f4f6", pants: "#1d2433", blazer: "#b45309", female: true },
          color: "#f59e0b",
          desk: { top: "#fef3c7", chair: "#b45309", screens: ["chart", "doc"], props: ["lamp"] },
        },
        {
          id: "content_writer", name: "Phương", title: "Product Content Writer", tier: "mid", effort: "medium", tools: SPECIALIST,
          persona: "Bạn viết tên, mô tả, thông số và lợi ích sản phẩm chuẩn SEO, dễ đọc trên điện thoại.",
          deliverables: ["content/PRODUCT_COPY.md"],
          look: { skin: "#f6d7bd", hair: "#5a3a26", hairStyle: "side", shirt: "#4f9a79", pants: "#33384a", female: true, glasses: true },
          color: "#7fc8a9",
          desk: { top: "#e2e8f0", chair: "#3f8f6f", screens: ["doc"] },
        },
      ],
    },
    {
      id: "web", name: "Website", label: "Storefront", color: "#cdbce0", decor: ["tv_design"],
      roles: [
        {
          id: "web_dev", name: "Nam", title: "Web Developer", tier: "mid", effort: "medium", tools: SPECIALIST,
          persona: "Bạn dựng trang bán hàng tĩnh (index.html một file, không phụ thuộc ngoài): danh sách sản phẩm, giá, nút đặt hàng, chính sách.",
          deliverables: ["index.html"],
          look: { skin: "#e0ac82", hair: "#171717", hairStyle: "cap", shirt: "#2f9b94", pants: "#3a4152", hoodie: true },
          color: "#4ecdc4",
          desk: { top: "#dff0ec", chair: "#2f9b94", screens: ["code", "design"] },
        },
        {
          id: "designer", name: "Vy", title: "UI/UX Designer", tier: "mid", effort: "medium", tools: SPECIALIST,
          persona: "Bạn thiết kế gian hàng: bố cục trang chủ/trang sản phẩm, màu, ảnh sản phẩm cần chụp, banner khuyến mãi.",
          deliverables: ["docs/STORE_DESIGN.md"],
          look: { skin: "#c68e66", hair: "#2b1b14", hairStyle: "curly", shirt: "#8b63b8", pants: "#2b2f3a", female: true },
          color: "#c792ea",
          desk: { top: "#ece3f5", chair: "#8b63b8", screens: ["design", "design"], props: ["sketchpad", "tablet"] },
        },
      ],
    },
    {
      id: "growth", name: "Tăng trưởng", label: "Growth", color: "#bfe3d0", decor: ["tv_chart"],
      roles: [{
        id: "growth", name: "Tuấn", title: "Growth Marketer", tier: "mid", effort: "medium", tools: SPECIALIST,
        persona: "Bạn lập chiến dịch bán hàng: kênh (ads, sàn, email), ngân sách, ưu đãi, mục tiêu doanh thu và chỉ số chuyển đổi.",
        deliverables: ["plans/CAMPAIGN.md"],
        look: { skin: "#8d5a3b", hair: "#101010", hairStyle: "short", shirt: "#10b981", pants: "#2b2f3a" },
        color: "#34d399",
        desk: { top: "#dff0ec", chair: "#059669", screens: ["chart", "chart"] },
      }],
    },
    {
      id: "ops", name: "Vận hành", label: "Vận hành & CSKH", color: "#e8d9a8", decor: ["whiteboard", "plants"],
      roles: [
        {
          id: "ops", name: "Sơn", title: "Operations Lead", tier: "mid", effort: "medium", tools: SPECIALIST,
          persona: "Bạn thiết kế quy trình kho, đóng gói, giao hàng (đối tác, phí, SLA) và đổi trả.",
          deliverables: ["ops/FULFILLMENT.md"],
          look: { skin: "#c68e66", hair: "#1a1a1a", hairStyle: "short", shirt: "#6b7280", pants: "#22252e", hoodie: true },
          color: "#a0a7b4",
          desk: { top: "#f5ebc8", chair: "#6b7280", screens: ["kanban", "chart"] },
        },
        {
          id: "cs", name: "Thảo", title: "Customer Support", tier: "light", effort: "low", tools: SPECIALIST,
          persona: "Bạn soạn FAQ, mẫu trả lời khách và kịch bản xử lý khiếu nại, giọng thân thiện.",
          deliverables: ["cs/FAQ.md"],
          look: { skin: "#f6d7bd", hair: "#caa04a", hairStyle: "bun", shirt: "#e0b341", pants: "#34394a", female: true, headset: true },
          color: "#ffd166",
          desk: { top: "#f5ebc8", chair: "#c89a2a", screens: ["mail"], props: ["lamp"] },
        },
      ],
    },
  ],
  phases: [
    { id: "intake", label: "Tiếp nhận" },
    { id: "research", label: "Nghiên cứu thị trường" },
    { id: "catalog", label: "Danh mục & giá", gate: "Duyệt danh mục & giá" },
    { id: "storefront", label: "Dựng gian hàng" },
    { id: "campaign", label: "Chiến dịch" },
    { id: "launch", label: "Mở bán", gate: "Duyệt mở bán" },
    { id: "done", label: "Hoàn thành" },
  ],
  entryRole: "coo",
  phaseOwner: "pm",
  workspace: { git: false, commands: false, preview: true },
  facilities: { serverRoom: true },
  sampleBriefs: ["Mở shop online bán cà phê rang xay", "Gian hàng đồ handmade cho dịp Tết", "Bán mỹ phẩm thiên nhiên trên website"],
  mock: {
    script: [
      { say: ["ceo", "coo", "Mở shop online bán cà phê rang xay"] },
      { think: "coo" }, { wait: 800 },
      { say: ["coo", "pm", "CEO muốn mở shop online bán cà phê rang xay. Anh lập kế hoạch giúp chị."] },
      { idle: "coo" }, { think: "pm" }, { wait: 700 },
      { phase: "research" },
      { tool: ["pm", "create_task", 'task "Danh mục & giá" → merchandiser'] },
      { say: ["pm", "merchandiser", "Chọn danh mục và đặt giá cho shop cà phê giúp anh."] },
      { idle: "pm" }, { think: "merchandiser" }, { wait: 900 },
      { tool: ["merchandiser", "write_file", "ghi catalog/PRODUCTS.md"] }, { wait: 800 },
      { tool: ["merchandiser", "write_file", "ghi docs/PRICING.md"] }, { wait: 800 },
      { say: ["merchandiser", "content_writer", "Viết mô tả cho 5 sản phẩm trong PRODUCTS.md nhé."] }, { idle: "merchandiser" },
      { phase: "catalog" },
      { approve: ["pm", "Duyệt danh mục & giá", "Xem catalog/PRODUCTS.md và docs/PRICING.md — 5 sản phẩm, biên lợi nhuận ~40%."] },
      { think: "content_writer" }, { tool: ["content_writer", "write_file", "ghi content/PRODUCT_COPY.md"] }, { wait: 800 }, { idle: "content_writer" },
      { phase: "storefront" },
      { say: ["pm", "web_dev", "Dựng trang bán hàng theo PRODUCT_COPY.md giúp anh."] },
      { think: "designer" }, { say: ["designer", "web_dev", "Tông nâu kem, ảnh sản phẩm vuông, nút đặt hàng màu cam."] }, { idle: "designer" },
      { think: "web_dev" }, { tool: ["web_dev", "write_file", "ghi index.html"] }, { wait: 1200 }, { idle: "web_dev" },
      { phase: "campaign" },
      { say: ["pm", "growth", "Lập chiến dịch mở bán 2 tuần nhé."] },
      { think: "growth" }, { tool: ["growth", "write_file", "ghi plans/CAMPAIGN.md"] }, { wait: 900 }, { idle: "growth" },
      { say: ["pm", "ops", "Chuẩn bị quy trình giao hàng và đổi trả."] },
      { think: "ops" }, { tool: ["ops", "write_file", "ghi ops/FULFILLMENT.md"] }, { wait: 800 }, { idle: "ops" },
      { think: "cs" }, { tool: ["cs", "write_file", "ghi cs/FAQ.md"] }, { wait: 800 }, { idle: "cs" },
      { phase: "launch" },
      { approve: ["pm", "Duyệt mở bán", "Gian hàng (index.html), chiến dịch, giao hàng và FAQ đã sẵn sàng."] },
      { phase: "done" },
      { say: ["coo", "ceo", "Kết thúc kịch bản demo. Đây là mô phỏng nên gian hàng là bản mẫu. Với agent thật, file nằm ở workspaces/<mã dự án>/ trên máy chạy server."] },
    ],
    files: {
      "catalog/PRODUCTS.md": `# Danh mục sản phẩm

| Mã | Sản phẩm | Quy cách | Giá bán |
|---|---|---|---|
| CF01 | Robusta Đắk Lắk rang mộc | 500 g | 145.000đ |
| CF02 | Arabica Cầu Đất | 250 g | 165.000đ |
| CF03 | Blend sữa đá | 500 g | 155.000đ |
| CF04 | Cold brew túi lọc | 10 túi | 99.000đ |
| CF05 | Combo dùng thử 3 loại | 3 × 100 g | 129.000đ |
`,
      "docs/PRICING.md": `# Chính sách giá

- Biên lợi nhuận mục tiêu ~40% (giá vốn là giả định của demo).
- Miễn phí giao hàng đơn từ 300.000đ.
- Mở bán: giảm 15% combo dùng thử trong 2 tuần.
`,
      "content/PRODUCT_COPY.md": `# Mô tả sản phẩm

**Robusta Đắk Lắk rang mộc** — đậm, hậu vị sô-cô-la; hợp pha phin và sữa đá.
**Arabica Cầu Đất** — chua thanh, hương trái cây; hợp pour-over.
**Blend sữa đá** — cân bằng đậm và thơm, pha phin chuẩn vị Sài Gòn.
`,
      "index.html": `<!doctype html>
<html lang="vi">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Rang Xay Nhỏ — Shop cà phê</title>
<style>
  :root { --bg:#faf5ee; --ink:#3b2a20; --accent:#d9661f; }
  * { box-sizing:border-box; }
  body { margin:0; font:16px/1.6 system-ui,sans-serif; background:var(--bg); color:var(--ink); }
  header { padding:48px 20px; text-align:center; background:#f1e3d0; }
  h1 { font:700 clamp(28px,5vw,44px)/1.1 Georgia,serif; margin:0 0 8px; }
  main { max-width:980px; margin:0 auto; padding:24px 20px 56px; }
  .grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(200px,1fr)); gap:16px; }
  .card { background:#fff; border-radius:14px; padding:16px; box-shadow:0 1px 4px #3b2a2014; display:flex; flex-direction:column; gap:6px; }
  .img { aspect-ratio:1; border-radius:10px; background:linear-gradient(135deg,#8b5e3c,#d9b38c); }
  .price { color:var(--accent); font-weight:700; }
  button { background:var(--accent); color:#fff; border:0; border-radius:999px; padding:10px; font-weight:600; cursor:pointer; }
  footer { text-align:center; padding:24px; font-size:14px; opacity:.7; }
</style>
</head>
<body>
<header><h1>Rang Xay Nhỏ</h1><p>Cà phê rang mỗi tuần, giao tận nhà. Miễn phí giao đơn từ 300.000đ.</p></header>
<main>
  <div class="grid">
    <div class="card"><div class="img"></div><b>Robusta Đắk Lắk</b><span>500 g · rang mộc</span><span class="price">145.000đ</span><button>Đặt hàng</button></div>
    <div class="card"><div class="img"></div><b>Arabica Cầu Đất</b><span>250 g · chua thanh</span><span class="price">165.000đ</span><button>Đặt hàng</button></div>
    <div class="card"><div class="img"></div><b>Blend sữa đá</b><span>500 g · pha phin</span><span class="price">155.000đ</span><button>Đặt hàng</button></div>
    <div class="card"><div class="img"></div><b>Combo dùng thử</b><span>3 × 100 g · giảm 15%</span><span class="price">129.000đ</span><button>Đặt hàng</button></div>
  </div>
</main>
<footer>Gian hàng mẫu của kịch bản demo, không phải do AI viết.</footer>
</body>
</html>
`,
      "plans/CAMPAIGN.md": `# Chiến dịch mở bán (2 tuần)

| Kênh | Hoạt động | Mục tiêu |
|---|---|---|
| Facebook/Instagram Ads | Video pha phin 15s | 200 đơn |
| Sàn TMĐT | Voucher combo dùng thử | 150 đơn |
| Email/Zalo | Ưu đãi khách cũ | Tỷ lệ mở 35% |
`,
      "ops/FULFILLMENT.md": `# Vận hành

- Đóng gói trong 24 giờ, giao nội thành 1–2 ngày, tỉnh 2–4 ngày.
- Đổi trả trong 7 ngày nếu túi còn nguyên seal.
- Kiểm kho mỗi thứ Hai; rang mẻ mới khi tồn dưới 30 túi.
`,
      "cs/FAQ.md": `# FAQ

**Cà phê rang khi nào?** Mỗi tuần một mẻ, ngày rang in trên túi.
**Có xay sẵn không?** Có: xay phin, pour-over hoặc để nguyên hạt.
**Bao lâu thì nhận hàng?** Nội thành 1–2 ngày, tỉnh 2–4 ngày.
`,
    },
  },
};
