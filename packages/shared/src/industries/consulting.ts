import { coreDepartments, SPECIALIST } from "./core";
import type { IndustryTemplate } from "./types";

export const consulting: IndustryTemplate = {
  id: "consulting",
  name: "Công ty tư vấn",
  tagline: "Tư vấn chiến lược & vận hành: nghiên cứu, phân tích, mô hình tài chính, báo cáo khuyến nghị.",
  icon: "📊",
  preamble: "Bạn là nhân viên AI của một công ty tư vấn quản trị (chiến lược, vận hành, tài chính).",
  departments: [
    ...coreDepartments({
      pmo: {
        name: "Quản lý dự án",
        pm: {
          name: "Hùng", title: "Engagement Manager",
          persona:
            "Bạn quản lý hợp đồng tư vấn: chốt phạm vi và câu hỏi chính với CEO, chia vấn đề thành cây vấn đề, giao việc, giữ tiến độ và chất lượng lập luận. " +
            "Chỉ chuyển giai đoạn khi đã có sản phẩm bàn giao của giai đoạn trước.",
        },
      },
    }),
    {
      id: "advisory", name: "Tư vấn", label: "Advisory", color: "#c7d2fe", decor: ["whiteboard", "bookshelf"],
      roles: [
        {
          id: "senior_consultant", name: "Quang", title: "Senior Consultant", tier: "strong", effort: "high", tools: [...SPECIALIST, "create_task"],
          persona: "Bạn xây cây vấn đề và giả thuyết, dẫn dắt phân tích, tổng hợp thành khuyến nghị có lập luận (situation – complication – resolution).",
          deliverables: ["analysis/ISSUE_TREE.md", "report/RECOMMENDATIONS.md"],
          look: { skin: "#f1c9a5", hair: "#3b2a1e", hairStyle: "short", shirt: "#f2f3f7", pants: "#262a33", blazer: "#1e3a8a", tie: "#9b2d2d", glasses: true },
          color: "#6366f1",
          desk: { top: "#e0e7ff", chair: "#3730a3", screens: ["doc", "chart"], props: ["lamp"] },
        },
        {
          id: "analyst", name: "An", title: "Business Analyst", tier: "mid", effort: "medium", tools: SPECIALIST,
          persona: "Bạn phân tích dữ liệu vận hành/khách hàng, kiểm định giả thuyết, trình bày bằng bảng và con số rõ ràng (ghi rõ giả định).",
          deliverables: ["analysis/FINDINGS.md"],
          look: { skin: "#e0ac82", hair: "#171717", hairStyle: "side", shirt: "#4f66c4", pants: "#2b2f3a" },
          color: "#6c8ef5",
          desk: { top: "#e2e8f0", chair: "#4f66c4", screens: ["chart", "doc"] },
        },
        {
          id: "researcher", name: "Trang", title: "Market Researcher", tier: "mid", effort: "medium", tools: SPECIALIST,
          persona: "Bạn nghiên cứu thị trường, đối thủ, xu hướng; tổng hợp nguồn và mức độ tin cậy.",
          deliverables: ["research/MARKET.md"],
          look: { skin: "#f6d7bd", hair: "#5a3a26", hairStyle: "side", shirt: "#4f9a79", pants: "#33384a", female: true, glasses: true },
          color: "#7fc8a9",
          desk: { top: "#e2e8f0", chair: "#3f8f6f", screens: ["doc"], props: ["lamp"] },
        },
      ],
    },
    {
      id: "finance", name: "Tài chính", label: "Finance", color: "#bbf7d0", decor: ["tv_chart"],
      roles: [{
        id: "financial_analyst", name: "Đức", title: "Financial Analyst", tier: "strong", effort: "high", tools: SPECIALIST,
        persona: "Bạn lập mô hình tài chính: doanh thu, chi phí, dòng tiền, NPV/IRR/hoàn vốn và phân tích độ nhạy. Ghi công thức và giả định.",
        deliverables: ["analysis/FINANCIAL_MODEL.md"],
        look: { skin: "#8d5a3b", hair: "#101010", hairStyle: "short", shirt: "#f4f4f6", pants: "#1d2433", blazer: "#14532d", glasses: true },
        color: "#22c55e",
        desk: { top: "#dcfce7", chair: "#15803d", screens: ["chart", "chart"] },
      }],
    },
    {
      id: "reporting", name: "Báo cáo", label: "Reporting", color: "#fde68a", decor: ["poster", "plants"],
      roles: [{
        id: "editor", name: "Thư", title: "Report Editor", tier: "mid", effort: "medium", tools: SPECIALIST,
        persona: "Bạn biên tập báo cáo cuối: mạch lập luận, tóm tắt cho lãnh đạo một trang, câu chữ rõ ràng, nhất quán số liệu.",
        deliverables: ["report/EXEC_SUMMARY.md"],
        look: { skin: "#c68e66", hair: "#2b1b14", hairStyle: "bun", shirt: "#e0b341", pants: "#34394a", female: true },
        color: "#ffd166",
        desk: { top: "#fef3c7", chair: "#c89a2a", screens: ["doc", "doc"], props: ["lamp"] },
      }],
    },
  ],
  phases: [
    { id: "intake", label: "Tiếp nhận" },
    { id: "discovery", label: "Khảo sát & phạm vi", gate: "Duyệt phạm vi & giả thuyết" },
    { id: "analysis", label: "Phân tích" },
    { id: "synthesis", label: "Tổng hợp" },
    { id: "report", label: "Báo cáo", gate: "Duyệt báo cáo" },
    { id: "done", label: "Hoàn thành" },
  ],
  entryRole: "coo",
  phaseOwner: "pm",
  workspace: { git: false, commands: false, preview: false },
  facilities: {},
  sampleBriefs: ["Có nên mở thêm chi nhánh thứ 3 cho chuỗi bánh mì?", "Giảm 20% chi phí vận hành cho xưởng may", "Chiến lược vào thị trường Thái Lan cho thương hiệu mỹ phẩm"],
  mock: {
    script: [
      { say: ["ceo", "coo", "Có nên mở thêm chi nhánh thứ 3 cho chuỗi bánh mì?"] },
      { think: "coo" }, { wait: 800 },
      { say: ["coo", "pm", "Khách hỏi có nên mở chi nhánh thứ 3. Anh chốt phạm vi giúp chị."] },
      { idle: "coo" }, { think: "pm" }, { wait: 800 },
      { tool: ["pm", "create_task", 'task "Cây vấn đề & giả thuyết" → senior_consultant'] },
      { say: ["pm", "senior_consultant", "Dựng cây vấn đề cho câu hỏi mở chi nhánh thứ 3."] },
      { idle: "pm" }, { think: "senior_consultant" }, { wait: 900 },
      { tool: ["senior_consultant", "write_file", "ghi analysis/ISSUE_TREE.md"] }, { wait: 900 }, { idle: "senior_consultant" },
      { phase: "discovery" },
      { approve: ["pm", "Duyệt phạm vi & giả thuyết", "Xem analysis/ISSUE_TREE.md — 3 nhánh: nhu cầu, vị trí, tài chính."] },
      { phase: "analysis" },
      { say: ["senior_consultant", "researcher", "Khảo sát mật độ khách và đối thủ ở 3 khu vực ứng viên."] },
      { say: ["senior_consultant", "financial_analyst", "Mô hình hoàn vốn cho chi nhánh mới, 3 kịch bản."] },
      { think: "researcher" }, { tool: ["researcher", "write_file", "ghi research/MARKET.md"] }, { wait: 900 }, { idle: "researcher" },
      { think: "financial_analyst" }, { tool: ["financial_analyst", "write_file", "ghi analysis/FINANCIAL_MODEL.md"] }, { wait: 1000 }, { idle: "financial_analyst" },
      { think: "analyst" }, { tool: ["analyst", "write_file", "ghi analysis/FINDINGS.md"] }, { wait: 900 }, { idle: "analyst" },
      { phase: "synthesis" },
      { think: "senior_consultant" }, { tool: ["senior_consultant", "write_file", "ghi report/RECOMMENDATIONS.md"] }, { wait: 1000 },
      { say: ["senior_consultant", "editor", "Biên tập tóm tắt một trang cho CEO nhé."] }, { idle: "senior_consultant" },
      { phase: "report" },
      { think: "editor" }, { tool: ["editor", "write_file", "ghi report/EXEC_SUMMARY.md"] }, { wait: 900 }, { idle: "editor" },
      { approve: ["pm", "Duyệt báo cáo", "Xem report/EXEC_SUMMARY.md — khuyến nghị: mở tại khu B, hoàn vốn 14 tháng (kịch bản cơ sở)."] },
      { phase: "done" },
      { say: ["coo", "ceo", "Kết thúc kịch bản demo. Đây là mô phỏng nên số liệu là giả định. Với agent thật, báo cáo nằm ở workspaces/<mã dự án>/ trên máy chạy server."] },
    ],
    files: {
      "analysis/ISSUE_TREE.md": `# Cây vấn đề: có nên mở chi nhánh thứ 3?

1. **Có đủ nhu cầu không?** — lượng khách giờ cao điểm, mức trùng khách với 2 chi nhánh hiện có.
2. **Vị trí nào tốt nhất?** — 3 khu ứng viên A, B, C: lưu lượng, đối thủ, giá thuê.
3. **Có sinh lời không?** — vốn đầu tư, doanh thu/ngày, thời gian hoàn vốn < 18 tháng?

Giả thuyết chính: khu B (gần trường học) hoàn vốn nhanh nhất.
`,
      "research/MARKET.md": `# Khảo sát khu vực (giả định demo)

| Khu | Lưu lượng giờ sáng | Đối thủ trong 300 m | Giá thuê/tháng |
|---|---|---|---|
| A | 1.800 người | 4 | 35 triệu |
| B | 2.400 người | 2 | 28 triệu |
| C | 1.200 người | 1 | 20 triệu |
`,
      "analysis/FINANCIAL_MODEL.md": `# Mô hình hoàn vốn (khu B)

| Kịch bản | Bánh/ngày | Lợi nhuận/tháng | Hoàn vốn |
|---|---|---|---|
| Thấp | 350 | 18 triệu | 22 tháng |
| Cơ sở | 480 | 29 triệu | 14 tháng |
| Cao | 600 | 39 triệu | 10 tháng |

Vốn đầu tư giả định: 400 triệu. Biên gộp 55%.
`,
      "analysis/FINDINGS.md": `# Phát hiện chính

- Khu B có lưu lượng cao nhất và ít đối thủ; trùng khách với chi nhánh 1 chỉ ~12%.
- Khu A doanh thu cao nhưng giá thuê ăn mất lợi thế.
- Rủi ro chính: nhân sự ca sáng.
`,
      "report/RECOMMENDATIONS.md": `# Khuyến nghị

**Nên mở chi nhánh thứ 3 tại khu B**, triển khai trong quý tới.

1. Thuê mặt bằng 36 tháng, điều khoản gia hạn.
2. Tuyển và đào tạo ca sáng trước khai trương 4 tuần.
3. Điểm dừng: nếu sau 6 tháng dưới 350 bánh/ngày thì xem lại mô hình.
`,
      "report/EXEC_SUMMARY.md": `# Tóm tắt cho CEO

- **Kết luận:** mở chi nhánh thứ 3 tại khu B.
- **Vì sao:** lưu lượng cao nhất, ít đối thủ, hoàn vốn ~14 tháng (kịch bản cơ sở).
- **Rủi ro:** nhân sự ca sáng; có điểm dừng sau 6 tháng.
- **Bước tiếp:** đàm phán mặt bằng trong 2 tuần.

*Số liệu là giả định của kịch bản demo.*
`,
    },
  },
};
