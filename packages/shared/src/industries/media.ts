import { coreDepartments, SPECIALIST } from "./core";
import type { IndustryTemplate } from "./types";

export const media: IndustryTemplate = {
  id: "media",
  name: "Studio nội dung",
  tagline: "Sản xuất video, podcast, series nội dung: ý tưởng, kịch bản, quay dựng, phát hành.",
  icon: "🎬",
  preamble: "Bạn là nhân viên AI của một studio sản xuất nội dung số (video ngắn, series YouTube, podcast).",
  departments: [
    ...coreDepartments({
      pmo: {
        name: "Điều phối sản xuất",
        pm: { name: "Hùng", title: "Executive Producer" },
      },
    }),
    {
      id: "editorial", name: "Biên tập", label: "Editorial", color: "#fde2c4", decor: ["whiteboard", "bookshelf"],
      roles: [
        {
          id: "content_lead", name: "Nhi", title: "Content Lead", tier: "strong", effort: "medium", tools: [...SPECIALIST, "create_task"],
          persona: "Bạn định hướng nội dung: khán giả, format, chủ đề từng tập, giọng kể; duyệt kịch bản trước khi sản xuất.",
          deliverables: ["docs/CONTENT_PLAN.md"],
          look: { skin: "#f1c9a5", hair: "#2a1d18", hairStyle: "bun", shirt: "#ea580c", pants: "#1d2433", female: true, glasses: true },
          color: "#fb923c",
          desk: { top: "#ffedd5", chair: "#c2410c", screens: ["doc", "kanban"], props: ["lamp"] },
        },
        {
          id: "scriptwriter", name: "Khôi", title: "Scriptwriter", tier: "mid", effort: "medium", tools: SPECIALIST,
          persona: "Bạn viết kịch bản: hook 3 giây đầu, mạch truyện, lời thoại/voice-over, chú thích hình ảnh theo từng cảnh.",
          deliverables: ["scripts/EP01.md"],
          look: { skin: "#e0ac82", hair: "#171717", hairStyle: "curly", shirt: "#334155", pants: "#2b2f3a", hoodie: true },
          color: "#94a3b8",
          desk: { top: "#e2e8f0", chair: "#475569", screens: ["doc"] },
        },
      ],
    },
    {
      id: "production", name: "Sản xuất", label: "Production", color: "#c4b5fd", decor: ["tv_design", "poster"],
      roles: [
        {
          id: "director", name: "Bảo", title: "Director / DOP", tier: "mid", effort: "medium", tools: SPECIALIST,
          persona: "Bạn chuyển kịch bản thành shot list và storyboard: góc máy, ánh sáng, bối cảnh, đạo cụ, lịch quay.",
          deliverables: ["production/SHOTLIST.md", "production/STORYBOARD.md"],
          look: { skin: "#8d5a3b", hair: "#101010", hairStyle: "cap", shirt: "#111827", pants: "#22252e" },
          color: "#a78bfa",
          desk: { top: "#ede9fe", chair: "#6d28d9", screens: ["design", "doc"], props: ["sketchpad"] },
        },
        {
          id: "video_editor", name: "Long", title: "Video Editor", tier: "mid", effort: "medium", tools: SPECIALIST,
          persona: "Bạn lên kế hoạch dựng: nhịp cắt, nhạc, màu, phụ đề, các phiên bản theo tỉ lệ khung hình.",
          deliverables: ["post/EDIT_NOTES.md"],
          look: { skin: "#f1c9a5", hair: "#3b2a1e", hairStyle: "short", shirt: "#0ea5e9", pants: "#262a33", headset: true },
          color: "#38bdf8",
          desk: { top: "#e0f2fe", chair: "#0369a1", screens: ["design", "terminal"] },
        },
        {
          id: "motion_designer", name: "Yến", title: "Motion Designer", tier: "mid", effort: "low", tools: SPECIALIST,
          persona: "Bạn thiết kế intro, lower-third, hiệu ứng chữ và thumbnail; mô tả chuyển động đủ rõ để dựng.",
          deliverables: ["post/MOTION.md"],
          look: { skin: "#c68e66", hair: "#2b1b14", hairStyle: "long", shirt: "#d946ef", pants: "#2b2f3a", female: true },
          color: "#e879f9",
          desk: { top: "#fae8ff", chair: "#a21caf", screens: ["design", "design"], props: ["tablet"] },
        },
      ],
    },
    {
      id: "distribution", name: "Phân phối", label: "Distribution", color: "#bfe3d0", decor: ["tv_chart", "plants"],
      roles: [{
        id: "distribution", name: "Tâm", title: "Distribution Manager", tier: "mid", effort: "low", tools: SPECIALIST,
        persona: "Bạn lên kế hoạch phát hành: nền tảng, lịch đăng, tiêu đề, mô tả, thumbnail, hashtag và chỉ số theo dõi.",
        deliverables: ["distribution/PUBLISH_PLAN.md"],
        look: { skin: "#f6d7bd", hair: "#caa04a", hairStyle: "side", shirt: "#10b981", pants: "#34394a", glasses: true },
        color: "#34d399",
        desk: { top: "#dff0ec", chair: "#059669", screens: ["chart", "mail"] },
      }],
    },
  ],
  phases: [
    { id: "intake", label: "Tiếp nhận" },
    { id: "concept", label: "Ý tưởng", gate: "Duyệt ý tưởng" },
    { id: "script", label: "Kịch bản", gate: "Duyệt kịch bản" },
    { id: "production", label: "Tiền kỳ & quay" },
    { id: "post", label: "Hậu kỳ" },
    { id: "publish", label: "Phát hành" },
    { id: "done", label: "Hoàn thành" },
  ],
  entryRole: "coo",
  phaseOwner: "pm",
  workspace: { git: false, commands: false, preview: false },
  facilities: {},
  sampleBriefs: ["Series 5 video ngắn giới thiệu ẩm thực đường phố Hà Nội", "Podcast hàng tuần về khởi nghiệp", "Video giới thiệu sản phẩm cho thương hiệu giày"],
  mock: {
    script: [
      { say: ["ceo", "coo", "Series 5 video ngắn giới thiệu ẩm thực đường phố Hà Nội"] },
      { think: "coo" }, { wait: 800 },
      { say: ["coo", "pm", "Làm series 5 video ẩm thực đường phố Hà Nội. Anh điều phối nhé."] },
      { idle: "coo" }, { think: "pm" }, { wait: 700 },
      { tool: ["pm", "create_task", 'task "Kế hoạch nội dung" → content_lead'] },
      { say: ["pm", "content_lead", "Lên định hướng và 5 chủ đề cho series giúp anh."] },
      { idle: "pm" }, { think: "content_lead" }, { wait: 900 },
      { tool: ["content_lead", "write_file", "ghi docs/CONTENT_PLAN.md"] }, { wait: 900 }, { idle: "content_lead" },
      { phase: "concept" },
      { approve: ["pm", "Duyệt ý tưởng", "Xem docs/CONTENT_PLAN.md — 'Một món, một con phố', 5 tập × 60 giây."] },
      { phase: "script" },
      { say: ["content_lead", "scriptwriter", "Viết kịch bản tập 1: bún chả phố Hàng Mành."] },
      { think: "scriptwriter" }, { tool: ["scriptwriter", "write_file", "ghi scripts/EP01.md"] }, { wait: 1000 }, { idle: "scriptwriter" },
      { approve: ["pm", "Duyệt kịch bản", "Xem scripts/EP01.md — hook 'tiếng xèo xèo lúc 11 giờ trưa'."] },
      { phase: "production" },
      { say: ["pm", "director", "Lên shot list và storyboard tập 1."] },
      { think: "director" }, { tool: ["director", "write_file", "ghi production/SHOTLIST.md"] }, { wait: 800 },
      { tool: ["director", "write_file", "ghi production/STORYBOARD.md"] }, { wait: 800 }, { idle: "director" },
      { phase: "post" },
      { think: "video_editor" }, { tool: ["video_editor", "write_file", "ghi post/EDIT_NOTES.md"] }, { wait: 900 },
      { say: ["video_editor", "motion_designer", "Cần intro 2 giây và thumbnail cho tập 1."] }, { idle: "video_editor" },
      { think: "motion_designer" }, { tool: ["motion_designer", "write_file", "ghi post/MOTION.md"] }, { wait: 800 }, { idle: "motion_designer" },
      { phase: "publish" },
      { say: ["pm", "distribution", "Lên lịch phát hành 5 tập trên TikTok và YouTube Shorts."] },
      { think: "distribution" }, { tool: ["distribution", "write_file", "ghi distribution/PUBLISH_PLAN.md"] }, { wait: 900 }, { idle: "distribution" },
      { phase: "done" },
      { say: ["coo", "ceo", "Kết thúc kịch bản demo. Đây là mô phỏng nên chưa có video thật. Với agent thật, kịch bản và kế hoạch nằm ở workspaces/<mã dự án>/ trên máy chạy server."] },
    ],
    files: {
      "docs/CONTENT_PLAN.md": `# Kế hoạch nội dung: "Một món, một con phố"

- Khán giả: người trẻ 18–30, khách du lịch.
- Format: video dọc 60 giây, voice-over kể chuyện, nhạc nền phố cổ.

| Tập | Món | Phố |
|---|---|---|
| 1 | Bún chả | Hàng Mành |
| 2 | Phở cuốn | Ngũ Xã |
| 3 | Bánh mì | Hàng Cá |
| 4 | Chè | Hàng Bồ |
| 5 | Cà phê trứng | Hàng Gai |
`,
      "scripts/EP01.md": `# Tập 1 — Bún chả Hàng Mành (60 giây)

| Thời điểm | Hình ảnh | Voice-over |
|---|---|---|
| 0–3s | Cận cảnh than hồng, chả xèo xèo | "11 giờ trưa, phố Hàng Mành bắt đầu xèo xèo." |
| 3–20s | Toàn cảnh quán, khách xếp hàng | "Quán ba đời, mỗi ngày nướng hơn 500 xiên." |
| 20–45s | Chấm bún, gắp chả, nước chấm | "Bí quyết nằm ở bát nước chấm chua ngọt…" |
| 45–60s | Biển hiệu, giá, bản đồ | "Ghé thử nhé — tập sau: phở cuốn Ngũ Xã." |
`,
      "production/SHOTLIST.md": `# Shot list tập 1

1. Macro than + chả (slow motion 120fps).
2. Toàn cảnh mặt phố, máy cầm tay đi vào quán.
3. POV gắp chả chấm nước.
4. Phỏng vấn chủ quán 1 câu.
5. Biển hiệu + bản đồ (quay tĩnh).
`,
      "production/STORYBOARD.md": `# Storyboard tập 1

- Khung 1: cận than hồng, chữ "11:00" góc trên.
- Khung 2: dòng khách, chuyển cảnh whip-pan.
- Khung 3: tay gắp chả, nước chấm sóng sánh.
- Khung 4: chủ quán cười, lower-third tên quán.
`,
      "post/EDIT_NOTES.md": `# Ghi chú dựng

- Nhịp cắt 1,5–2 giây/cảnh; beat drop ở giây 20.
- Màu ấm, tăng tương phản nhẹ; phụ đề vàng chữ đậm.
- Xuất 9:16 (TikTok/Shorts) và 1:1 (feed).
`,
      "post/MOTION.md": `# Motion

- Intro 2 giây: logo hình bát bún, chữ "Một món, một con phố" bật theo nhịp.
- Lower-third: tên quán + địa chỉ, trượt từ trái.
- Thumbnail: cận chả nướng, chữ lớn "BÚN CHẢ 3 ĐỜI".
`,
      "distribution/PUBLISH_PLAN.md": `# Kế hoạch phát hành

| Tập | Ngày | Giờ | Nền tảng |
|---|---|---|---|
| 1 | Thứ Hai | 11:30 | TikTok, YouTube Shorts |
| 2 | Thứ Tư | 11:30 | TikTok, YouTube Shorts |
| 3 | Thứ Sáu | 18:00 | TikTok, Reels |
| 4–5 | Tuần sau | 11:30 | Cả ba |

Chỉ số theo dõi: lượt xem 3 giây, tỷ lệ xem hết, lượt lưu.
`,
    },
  },
};
