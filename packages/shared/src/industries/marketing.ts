import { coreDepartments, SPECIALIST } from "./core";
import type { IndustryTemplate } from "./types";

export const marketing: IndustryTemplate = {
  id: "marketing",
  name: "Agency marketing",
  tagline: "Chiến lược, sáng tạo nội dung, quảng cáo và mạng xã hội cho thương hiệu.",
  icon: "📣",
  preamble: "Bạn là nhân viên AI của một agency marketing (chiến lược thương hiệu, sáng tạo nội dung, quảng cáo số, mạng xã hội).",
  departments: [
    ...coreDepartments({
      pmo: {
        name: "Account", decor: ["whiteboard"],
        pm: {
          name: "Hùng", title: "Account Manager",
          persona:
            "Bạn là đầu mối dự án với khách hàng: chuyển brief thành kế hoạch công việc, giao đúng người, giữ tiến độ và ngân sách. " +
            "Bạn là người chốt khi nhóm bất đồng. Chỉ chuyển giai đoạn khi đã có sản phẩm bàn giao của giai đoạn trước.",
        },
      },
    }),
    {
      id: "strategy", name: "Chiến lược", label: "Strategy", color: "#b9d3ef", decor: ["tv_chart"],
      roles: [{
        id: "strategist", name: "Quân", title: "Brand Strategist", tier: "strong", effort: "high", tools: SPECIALIST,
        persona:
          "Bạn nghiên cứu thị trường, đối thủ và khách hàng mục tiêu; tìm insight và định vị; đặt KPI đo được. " +
          "Viết ngắn, có số liệu (ghi rõ đâu là giả định).",
        deliverables: ["docs/RESEARCH.md", "docs/STRATEGY.md"],
        look: { skin: "#e0ac82", hair: "#2a1d18", hairStyle: "side", shirt: "#3d5a80", pants: "#2a2d36", glasses: true },
        color: "#7aa5d8",
        desk: { top: "#e2e8f0", chair: "#3d5a80", screens: ["chart", "doc"], props: ["lamp"] },
      }],
    },
    {
      id: "creative", name: "Sáng tạo", label: "Creative", color: "#f2c6d6", decor: ["tv_design", "poster"],
      roles: [
        {
          id: "creative_director", name: "Vy", title: "Creative Director", tier: "strong", effort: "medium",
          tools: [...SPECIALIST, "create_task"],
          persona: "Bạn biến chiến lược thành ý tưởng lớn (big idea) và 2–3 concept, giữ chất lượng sáng tạo và review bài của copywriter/designer.",
          deliverables: ["creative/CONCEPTS.md"],
          look: { skin: "#c68e66", hair: "#2b1b14", hairStyle: "curly", shirt: "#1f2937", pants: "#2b2f3a", female: true, blazer: "#be185d" },
          color: "#ec4899",
          desk: { top: "#fce7f3", chair: "#be185d", screens: ["design", "doc"], props: ["sketchpad"] },
        },
        {
          id: "copywriter", name: "Minh", title: "Copywriter", tier: "mid", effort: "medium", tools: SPECIALIST,
          persona: "Bạn viết headline, thông điệp, kịch bản quảng cáo và caption theo concept đã duyệt; nhiều phương án, đúng giọng thương hiệu.",
          deliverables: ["content/COPY.md"],
          look: { skin: "#f1c9a5", hair: "#171717", hairStyle: "short", shirt: "#f59e0b", pants: "#33384a" },
          color: "#fbbf24",
          desk: { top: "#fef3c7", chair: "#d97706", screens: ["doc"], props: ["lamp"] },
        },
        {
          id: "designer", name: "Ngọc", title: "Graphic Designer", tier: "mid", effort: "medium", tools: SPECIALIST,
          persona: "Bạn làm key visual và hướng dẫn hình ảnh: bố cục, màu, font, kích thước cho từng kênh. Mô tả đủ rõ để dựng được ngay.",
          deliverables: ["creative/VISUAL_GUIDE.md"],
          look: { skin: "#f6d7bd", hair: "#5a3a26", hairStyle: "bun", shirt: "#8b63b8", pants: "#2b2f3a", female: true },
          color: "#c792ea",
          desk: { top: "#ece3f5", chair: "#8b63b8", screens: ["design", "design"], props: ["sketchpad", "tablet"] },
        },
      ],
    },
    {
      id: "digital", name: "Digital", label: "Digital & Social", color: "#bfe3d0", decor: ["tv_chart", "plants"],
      roles: [
        {
          id: "performance", name: "Tuấn", title: "Performance Marketer", tier: "mid", effort: "medium", tools: SPECIALIST,
          persona: "Bạn lập media plan: kênh, ngân sách, target, KPI (CPM/CPC/CPA/ROAS) và kế hoạch đo lường, A/B test.",
          deliverables: ["plans/MEDIA_PLAN.md"],
          look: { skin: "#8d5a3b", hair: "#101010", hairStyle: "cap", shirt: "#10b981", pants: "#2b2f3a", hoodie: true },
          color: "#34d399",
          desk: { top: "#dff0ec", chair: "#059669", screens: ["chart", "chart"] },
        },
        {
          id: "social", name: "Chi", title: "Social Media Executive", tier: "mid", effort: "low", tools: SPECIALIST,
          persona: "Bạn lên lịch đăng bài cho từng mạng xã hội (ngày, giờ, định dạng, caption, hashtag) và kế hoạch tương tác cộng đồng.",
          deliverables: ["plans/CONTENT_CALENDAR.md"],
          look: { skin: "#f6d7bd", hair: "#caa04a", hairStyle: "long", shirt: "#fb7185", pants: "#34394a", female: true, headset: true },
          color: "#fb7185",
          desk: { top: "#ffe4e6", chair: "#e11d48", screens: ["mail", "chart"] },
        },
      ],
    },
  ],
  phases: [
    { id: "intake", label: "Tiếp nhận brief" },
    { id: "research", label: "Nghiên cứu" },
    { id: "strategy", label: "Chiến lược", gate: "Duyệt chiến lược" },
    { id: "creative", label: "Sáng tạo", gate: "Duyệt concept" },
    { id: "production", label: "Sản xuất nội dung" },
    { id: "launch", label: "Triển khai", gate: "Duyệt kế hoạch triển khai" },
    { id: "done", label: "Hoàn thành" },
  ],
  entryRole: "coo",
  phaseOwner: "pm",
  workspace: { git: false, commands: false, preview: false },
  facilities: {},
  sampleBriefs: ["Chiến dịch ra mắt trà sữa vị mới cho Gen Z", "Kế hoạch social 1 tháng cho phòng gym", "Tăng nhận diện thương hiệu cho studio ảnh cưới"],
  mock: {
    script: [
      { say: ["ceo", "coo", "Chiến dịch ra mắt trà sữa vị mới cho Gen Z"] },
      { think: "coo" }, { wait: 800 },
      { say: ["coo", "pm", "Khách cần chiến dịch ra mắt trà sữa vị mới cho Gen Z. Anh lên kế hoạch giúp chị."] },
      { idle: "coo" }, { think: "pm" }, { wait: 700 },
      { phase: "research" },
      { tool: ["pm", "create_task", 'task "Nghiên cứu thị trường & insight" → strategist'] },
      { say: ["pm", "strategist", "Nghiên cứu nhanh thị trường trà sữa và insight Gen Z giúp anh."] },
      { idle: "pm" }, { think: "strategist" }, { wait: 900 },
      { tool: ["strategist", "write_file", "ghi docs/RESEARCH.md"] }, { wait: 900 },
      { tool: ["strategist", "write_file", "ghi docs/STRATEGY.md"] }, { wait: 900 },
      { say: ["strategist", "pm", "Xong chiến lược ở docs/STRATEGY.md: định vị, insight, KPI."] }, { idle: "strategist" },
      { phase: "strategy" },
      { approve: ["pm", "Duyệt chiến lược", "Xem docs/STRATEGY.md — định vị 'vị mới, vibe mới', KPI 500k lượt tiếp cận."] },
      { phase: "creative" },
      { say: ["pm", "creative_director", "Chiến lược đã duyệt. Chị lên concept nhé."] },
      { think: "creative_director" }, { wait: 800 },
      { tool: ["creative_director", "write_file", "ghi creative/CONCEPTS.md"] }, { wait: 900 },
      { say: ["creative_director", "copywriter", "Viết headline và caption theo concept 'Một ngụm, một mood' nhé."] },
      { say: ["creative_director", "designer", "Key visual theo concept 1, tông pastel neon."] },
      { idle: "creative_director" },
      { approve: ["pm", "Duyệt concept", "Xem creative/CONCEPTS.md — 3 concept, đề xuất concept 1."] },
      { phase: "production" },
      { think: "copywriter" }, { tool: ["copywriter", "write_file", "ghi content/COPY.md"] }, { wait: 900 }, { idle: "copywriter" },
      { think: "designer" }, { tool: ["designer", "write_file", "ghi creative/VISUAL_GUIDE.md"] }, { wait: 900 }, { idle: "designer" },
      { say: ["pm", "performance", "Lập media plan 50 triệu cho 4 tuần giúp anh."] },
      { think: "performance" }, { tool: ["performance", "write_file", "ghi plans/MEDIA_PLAN.md"] }, { wait: 900 }, { idle: "performance" },
      { say: ["pm", "social", "Em lên lịch đăng bài 4 tuần theo COPY.md nhé."] },
      { think: "social" }, { tool: ["social", "write_file", "ghi plans/CONTENT_CALENDAR.md"] }, { wait: 900 }, { idle: "social" },
      { phase: "launch" },
      { approve: ["pm", "Duyệt kế hoạch triển khai", "Media plan (plans/MEDIA_PLAN.md) + lịch đăng (plans/CONTENT_CALENDAR.md) sẵn sàng."] },
      { phase: "done" },
      { say: ["coo", "ceo", "Kết thúc kịch bản demo. Đây là mô phỏng nên nội dung là bản mẫu. Với agent thật, tài liệu nằm ở workspaces/<mã dự án>/ trên máy chạy server."] },
    ],
    files: {
      "docs/RESEARCH.md": `# Nghiên cứu nhanh: trà sữa cho Gen Z

- Gen Z chọn đồ uống theo "mood" và khả năng chụp ảnh đẹp, không chỉ vị.
- Đối thủ chính tập trung khuyến mãi giá; ít thương hiệu kể chuyện.
- Kênh: TikTok và Instagram Reels chiếm phần lớn thời gian xem.

> Số liệu là giả định của kịch bản demo.
`,
      "docs/STRATEGY.md": `# Chiến lược ra mắt

**Insight:** "Mỗi ngày mình là một mood khác nhau."
**Định vị:** Vị mới cho mood mới.
**Thông điệp chính:** Một ngụm, một mood.

| KPI | Mục tiêu 4 tuần |
|---|---|
| Lượt tiếp cận | 500.000 |
| Lượt tạo nội dung (UGC) | 300 |
| Doanh số vị mới | 20% tổng ly |
`,
      "creative/CONCEPTS.md": `# Concept

1. **Một ngụm, một mood** — mỗi lớp topping là một cảm xúc; thử thách #MoodCup trên TikTok. *(đề xuất)*
2. **Giờ trà của Gen Z** — khung giờ vàng 15h, ưu đãi theo nhóm bạn.
3. **Vị bí mật** — hé lộ dần vị mới qua 5 ngày.
`,
      "content/COPY.md": `# Copy

- Headline: "Một ngụm, một mood."
- Phụ đề: "Vị mới cho ngày mới — hôm nay bạn mood gì?"
- Caption mẫu: "Thứ Hai mood 'cần năng lượng' 🔋 Thử ngay vị mới, khoe ly với #MoodCup."
`,
      "creative/VISUAL_GUIDE.md": `# Hướng dẫn hình ảnh

- Tông pastel + điểm nhấn neon; ly đặt chính giữa, nền gradient theo mood.
- Kích thước: 1080×1920 (Reels/TikTok), 1080×1350 (feed).
- Font tiêu đề tròn, đậm; logo góc dưới phải.
`,
      "plans/MEDIA_PLAN.md": `# Media plan (50 triệu, 4 tuần)

| Kênh | Ngân sách | Mục tiêu | KPI |
|---|---|---|---|
| TikTok Ads | 25 triệu | Tiếp cận + UGC | CPM < 25k |
| Instagram Reels | 15 triệu | Tiếp cận | CPM < 30k |
| KOC địa phương | 10 triệu | UGC | 10 KOC × 3 video |
`,
      "plans/CONTENT_CALENDAR.md": `# Lịch đăng bài

| Tuần | TikTok | Instagram |
|---|---|---|
| 1 | Teaser "vị bí mật" | Story đếm ngược |
| 2 | Ra mắt + thử thách #MoodCup | Reels ra mắt |
| 3 | Video KOC | Repost UGC |
| 4 | Tổng kết mood được chọn nhiều nhất | Carousel cảm ơn |
`,
    },
  },
};
