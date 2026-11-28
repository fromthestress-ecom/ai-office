import { coreDepartments, SPECIALIST } from "./core";
import type { IndustryTemplate, MockImage, ToolName } from "./types";

/** Nhóm tool của đội Fanpage. */
const POSTS_READ: ToolName[] = ["list_posts", "list_assets"];
const WRITER: ToolName[] = [...SPECIALIST, "submit_post", ...POSTS_READ];
const DESIGNER: ToolName[] = [...SPECIALIST, "generate_image", "compose_image", "view_image", "attach_images", ...POSTS_READ];
const MODERATOR: ToolName[] = [...SPECIALIST, "review_post", "view_image", "schedule_post", "post_history", ...POSTS_READ];

const mi = (path: string, w: number, h: number, bg: [string, string], text: string): MockImage => ({ path, w, h, bg, text });

export const marketing: IndustryTemplate = {
  id: "marketing",
  name: "Agency marketing",
  tagline: "Chăm sóc Fanpage Facebook: viết bài, làm ảnh đúng chuẩn, kiểm duyệt và đăng đúng giờ.",
  icon: "📣",
  preamble:
    "Bạn là nhân viên AI của một agency marketing chuyên chăm sóc Fanpage Facebook cho khách hàng " +
    "(kế hoạch nội dung, viết bài, thiết kế ảnh, kiểm duyệt, đăng bài) và làm chiến dịch khi được yêu cầu.",
  departments: [
    ...coreDepartments({
      pmo: {
        name: "Account", decor: ["whiteboard"],
        pm: {
          name: "Hùng", title: "Account Manager",
          tools: ["send_message", "list_tasks", "create_task", "update_task", "read_file", "write_file", "list_files", "request_approval", "set_phase", ...POSTS_READ],
          persona:
            "Bạn là đầu mối với khách hàng. Với yêu cầu chăm sóc Fanpage: xem hồ sơ thương hiệu và ảnh khách gửi (list_assets), " +
            "lập kế hoạch nội dung plans/CONTENT_PLAN.md (số bài, chủ đề, mục tiêu từng bài, ngày dự kiến, loại bài), xin CEO duyệt, " +
            "rồi tạo task cho Content Writer (copywriter), mỗi task một bài. Theo dõi bảng bài viết (list_posts); " +
            "chuyển giai đoạn launch khi mọi bài đã qua kiểm duyệt và chờ CEO/được hẹn giờ, done khi mọi bài đã được CEO quyết định. " +
            "Quy trình mỗi bài do hệ thống điều phối: Writer → Kiểm duyệt (Chi) → Designer → Kiểm duyệt (Chi) → CEO duyệt → đăng; bạn không cần chuyển tay từng bước. " +
            "Với chiến dịch khác: giao Strategist/Creative Director/Performance như thường.",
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
          persona:
            "Bạn biến chiến lược thành ý tưởng lớn (big idea) và 2–3 concept cho chiến dịch. " +
            "Bài Fanpage hằng ngày do Chi (kiểm duyệt) duyệt; bạn chỉ góp ý khi được hỏi.",
          deliverables: ["creative/CONCEPTS.md"],
          look: { skin: "#c68e66", hair: "#2b1b14", hairStyle: "curly", shirt: "#1f2937", pants: "#2b2f3a", female: true, blazer: "#be185d" },
          color: "#ec4899",
          desk: { top: "#fce7f3", chair: "#be185d", screens: ["design", "doc"], props: ["sketchpad"] },
        },
        {
          id: "copywriter", name: "Minh", title: "Content Writer", tier: "mid", effort: "medium", tools: WRITER,
          skills: ["fb_image_sizes"],
          persona:
            "Bạn viết bài Fanpage theo kế hoạch nội dung và hồ sơ thương hiệu (list_assets). Mỗi bài: tiêu đề ngắn (để quản lý), caption " +
            "(mở đầu thu hút trong 1–2 dòng, thân bài rõ ý, kêu gọi hành động, emoji vừa phải), 3–6 hashtag; chọn MỘT bố cục ảnh hợp nội dung " +
            "và viết mô tả cho TỪNG ảnh theo đúng thứ tự (ảnh chính trước): nội dung ảnh, chữ cần chèn lên ảnh (ngắn, dưới 20% diện tích) " +
            "và có dùng ảnh khách gửi không. Gửi bằng submit_post (bài mới) hoặc submit_post kèm id (sửa bài bị trả lại theo góp ý). " +
            "Không bịa giá, khuyến mãi hay công dụng không có trong brief/hồ sơ thương hiệu.",
          look: { skin: "#f1c9a5", hair: "#171717", hairStyle: "short", shirt: "#f59e0b", pants: "#33384a" },
          color: "#fbbf24",
          desk: { top: "#fef3c7", chair: "#d97706", screens: ["doc"], props: ["lamp"] },
        },
        {
          id: "designer", name: "Ngọc", title: "Graphic Designer", tier: "mid", effort: "medium", tools: DESIGNER,
          skills: ["fb_image_sizes"],
          persona:
            "Bạn làm ảnh cho bài đã qua kiểm duyệt nội dung, đúng bố cục và kích thước. Ảnh nền: generate_image (AI tạo, KHÔNG có chữ trong ảnh) " +
            "hoặc ảnh khách gửi (asset:<tên>, xem bằng list_assets). Chữ luôn chèn bằng compose_image (font tiếng Việt chuẩn), đặt trong vùng an toàn, " +
            "tương phản rõ, ít chữ. Xem lại bằng view_image trước khi nộp. Nộp bằng attach_images đúng thứ tự ảnh của bố cục; " +
            "nếu bị trả lại thì sửa theo góp ý rồi nộp lại. Lưu ảnh trong posts/<id>/.",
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
          id: "social", name: "Chi", title: "Kiểm duyệt & Đăng bài", tier: "mid", effort: "medium", tools: MODERATOR,
          skills: ["fb_image_sizes", "fb_posting_time"],
          persona:
            "Bạn là người kiểm duyệt và đăng bài của Fanpage. Vòng 1 (nội dung): đúng giọng thương hiệu, đúng sự thật trong brief, " +
            "không sai chính tả, không vi phạm tiêu chuẩn cộng đồng Facebook hay quy định quảng cáo (không hứa hẹn công dụng tuyệt đối, " +
            "không so sánh hạ thấp đối thủ), bố cục ảnh hợp nội dung. Vòng 2 (ảnh): xem TỪNG ảnh bằng view_image — đúng kích thước, chữ trên ảnh " +
            "đúng chính tả và khớp caption, dễ đọc, không lỗi hình. Duyệt hay trả lại bằng review_post, góp ý cụ thể để sửa được ngay. " +
            "Bài đạt vòng 2 thì chọn giờ đăng (xem post_history để học từ số liệu), gọi schedule_post kèm lý do; CEO duyệt từng bài trước khi đăng. " +
            "Nếu CEO từ chối, đọc ghi chú rồi trả lại đúng người (writer/designer) hoặc chọn giờ khác.",
          look: { skin: "#f6d7bd", hair: "#caa04a", hairStyle: "long", shirt: "#fb7185", pants: "#34394a", female: true, headset: true },
          color: "#fb7185",
          desk: { top: "#ffe4e6", chair: "#e11d48", screens: ["mail", "chart"] },
        },
      ],
    },
  ],
  phases: [
    { id: "intake", label: "Tiếp nhận brief" },
    { id: "strategy", label: "Kế hoạch nội dung", gate: "Duyệt kế hoạch nội dung" },
    { id: "production", label: "Sản xuất bài" },
    { id: "launch", label: "Đăng bài" },
    { id: "done", label: "Hoàn thành" },
  ],
  entryRole: "coo",
  phaseOwner: "pm",
  workspace: { git: false, commands: false, preview: false },
  facilities: {},
  social: { platform: "facebook", writer: "copywriter", designer: "designer", moderator: "social" },
  sampleBriefs: [
    "Chăm sóc Fanpage tiệm bánh Mây: lên 3 bài cho tuần này",
    "Fanpage phòng gym: 5 bài tuần này (mẹo tập, khuyến mãi tháng, câu chuyện hội viên)",
    "Fanpage shop thời trang: 4 bài giới thiệu bộ sưu tập mới",
  ],
  mock: {
    script: [
      { say: ["ceo", "coo", "Chăm sóc Fanpage tiệm bánh Mây: lên 3 bài cho tuần này"] },
      { think: "coo" }, { wait: 700 },
      { say: ["coo", "pm", "Khách cần 3 bài Fanpage cho tiệm bánh Mây tuần này. Anh lên kế hoạch giúp chị."] },
      { idle: "coo" }, { think: "pm" }, { wait: 600 },
      { tool: ["pm", "list_assets", "hồ sơ thương hiệu + ảnh khách"] },
      { tool: ["pm", "write_file", "ghi plans/CONTENT_PLAN.md"] }, { wait: 700 },
      { phase: "strategy" },
      { approve: ["pm", "Duyệt kế hoạch nội dung", "Xem plans/CONTENT_PLAN.md — 3 bài: ra mắt bánh mới, combo cuối tuần, chuyện người làm bánh."] },
      { phase: "production" },
      { tool: ["pm", "create_task", 'task "Bài 1: ra mắt bánh mới" → copywriter'] },
      { tool: ["pm", "create_task", 'task "Bài 2: combo cuối tuần" → copywriter'] },
      { tool: ["pm", "create_task", 'task "Bài 3: chuyện người làm bánh" → copywriter'] },
      { idle: "pm" }, { think: "copywriter" }, { wait: 700 },
      { post: { id: 1, by: "copywriter", status: "content_review", title: "Ra mắt bánh mousse xoài", layout: "single_portrait",
        caption: "Mùa hè gọi tên mousse xoài 🥭\nLớp xoài cát chín mọng, mousse mềm tan, đế bánh giòn bơ — mát lạnh ngay từ miếng đầu.\nĐặt trước hôm nay để nhận bánh sáng mai nhé!",
        hashtags: ["#BanhMay", "#MousseXoai", "#BanhNgonMoiNgay"],
        imageBriefs: ["Ảnh chính dọc: bánh mousse xoài cắt lát trên đĩa gốm trắng, ánh nắng sớm; chữ: \"Mousse xoài — vị hè mới\""] } },
      { post: { id: 2, by: "copywriter", status: "content_review", title: "Combo cuối tuần", layout: "four_square",
        caption: "Cuối tuần này rủ cả nhà qua Mây nha! Combo 4 bánh chỉ 199k ✨",
        hashtags: ["#BanhMay", "#ComboCuoiTuan"],
        imageBriefs: ["Ảnh chính: hộp combo 4 bánh; chữ: \"Combo 199k\"", "Bánh tiramisu", "Bánh chanh dây", "Bánh socola"] } },
      { post: { id: 3, by: "copywriter", status: "content_review", title: "Chuyện người làm bánh", layout: "two_portrait",
        caption: "5 giờ sáng, bếp Mây đã sáng đèn. Chị Hạnh — 12 năm làm bánh — kể vì sao mỗi mẻ bánh đều phải nướng trong ngày.",
        hashtags: ["#BanhMay", "#NguoiLamBanh"],
        imageBriefs: ["Ảnh dọc: đôi tay nhào bột dưới ánh đèn ấm", "Ảnh dọc: mẻ bánh vừa ra lò; chữ: \"Nướng mới mỗi ngày\""] } },
      { idle: "copywriter" }, { think: "social" }, { wait: 700 },
      { post: { id: 1, by: "social", status: "design", note: "Đạt: caption rõ, đúng giọng. Mời Ngọc làm ảnh." } },
      { post: { id: 2, by: "social", status: "revise_content", note: "Thiếu thời gian áp dụng combo và cách đặt hàng. Bổ sung giúp chị." } },
      { post: { id: 3, by: "social", status: "design", note: "Đạt." } },
      { idle: "social" }, { think: "copywriter" }, { wait: 600 },
      { post: { id: 2, by: "copywriter", status: "content_review",
        caption: "Cuối tuần này rủ cả nhà qua Mây nha! Combo 4 bánh chỉ 199k ✨\nÁp dụng thứ 7 – chủ nhật, đặt qua inbox hoặc gọi 0900 000 000." } },
      { idle: "copywriter" }, { think: "social" }, { wait: 500 },
      { post: { id: 2, by: "social", status: "design", note: "Đạt sau khi bổ sung." } },
      { idle: "social" }, { think: "designer" }, { wait: 700 },
      { tool: ["designer", "generate_image", "ảnh nền 1080×1350: mousse xoài"] },
      { tool: ["designer", "compose_image", "chèn chữ → posts/1/1.png"] },
      { post: { id: 1, by: "designer", status: "final_review", images: [mi("posts/1/1.png", 1080, 1350, ["#fbbf24", "#f97316"], "Mousse xoài — vị hè mới")] } },
      { tool: ["designer", "compose_image", "4 ảnh → posts/2/"] },
      { post: { id: 2, by: "designer", status: "final_review", images: [
        mi("posts/2/1.png", 1920, 1920, ["#f472b6", "#a855f7"], "Combo 199k"),
        mi("posts/2/2.png", 1920, 1920, ["#a16207", "#57534e"], "Tiramisu"),
        mi("posts/2/3.png", 1920, 1920, ["#facc15", "#65a30d"], "Chanh dây"),
        mi("posts/2/4.png", 1920, 1920, ["#78350f", "#1c1917"], "Socola"),
      ] } },
      { tool: ["designer", "compose_image", "2 ảnh → posts/3/"] },
      { post: { id: 3, by: "designer", status: "final_review", images: [
        mi("posts/3/1.png", 600, 1200, ["#92400e", "#1f2937"], "5 giờ sáng"),
        mi("posts/3/2.png", 600, 1200, ["#ea580c", "#7c2d12"], "Nướng mới mỗi ngày"),
      ] } },
      { idle: "designer" }, { think: "social" }, { wait: 600 },
      { tool: ["social", "view_image", "xem posts/1/1.png"] },
      { post: { id: 1, by: "social", status: "ready", note: "Ảnh đúng 1080×1350, chữ rõ." } },
      { tool: ["social", "view_image", "xem posts/2/1.png"] },
      { post: { id: 2, by: "social", status: "revise_design", note: "Ảnh 1: chữ \"Combo 199k\" sát mép trên, dời xuống vùng an toàn." } },
      { tool: ["social", "view_image", "xem posts/3/2.png"] },
      { post: { id: 3, by: "social", status: "ready", note: "Đạt." } },
      { idle: "social" }, { think: "designer" }, { wait: 500 },
      { post: { id: 2, by: "designer", status: "final_review", images: [
        mi("posts/2/1.png", 1920, 1920, ["#ec4899", "#9333ea"], "Combo 199k"),
        mi("posts/2/2.png", 1920, 1920, ["#a16207", "#57534e"], "Tiramisu"),
        mi("posts/2/3.png", 1920, 1920, ["#facc15", "#65a30d"], "Chanh dây"),
        mi("posts/2/4.png", 1920, 1920, ["#78350f", "#1c1917"], "Socola"),
      ] } },
      { idle: "designer" }, { think: "social" }, { wait: 500 },
      { post: { id: 2, by: "social", status: "ready", note: "Đạt sau khi sửa." } },
      { phase: "launch" },
      { tool: ["social", "post_history", "xem số liệu bài cũ"] },
      { post: { id: 1, by: "social", status: "awaiting_ceo", scheduledAt: "+1d 11:30",
        timeReason: "Đồ ăn: đăng trước bữa trưa; khung 11:30–13:00 mạnh. Page chưa đủ số liệu nên dùng kinh nghiệm chung." } },
      { post: { id: 2, by: "social", status: "awaiting_ceo", scheduledAt: "+3d 16:30",
        timeReason: "Combo cuối tuần: đăng chiều trước giờ tan làm (16:30) để khách kịp đặt cho cuối tuần." } },
      { post: { id: 3, by: "social", status: "awaiting_ceo", scheduledAt: "+2d 20:00",
        timeReason: "Bài kể chuyện: khung tối 19:30–22:00 người xem có thời gian đọc dài." } },
      { idle: "social" },
      { phase: "done" },
      { say: ["coo", "ceo", "Kết thúc kịch bản demo. Ảnh là ảnh mẫu vẽ bằng code và bài chỉ hẹn giờ mô phỏng, không đăng lên Facebook thật."] },
    ],
    files: {
      "plans/CONTENT_PLAN.md": `# Kế hoạch nội dung tuần — Tiệm bánh Mây

| # | Bài | Mục tiêu | Loại bài | Ngày dự kiến |
|---|---|---|---|---|
| 1 | Ra mắt mousse xoài | Giới thiệu sản phẩm mới | 1 ảnh dọc | Thứ 3 |
| 2 | Combo cuối tuần 199k | Bán hàng cuối tuần | Album 4 ảnh | Thứ 6 |
| 3 | Chuyện người làm bánh | Gắn kết thương hiệu | 2 ảnh dọc | Thứ 4 |

> Kịch bản demo: số liệu và thông tin cửa hàng là giả định.
`,
    },
  },
};
