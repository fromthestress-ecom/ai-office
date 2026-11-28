# AI Office – công ty AI trong văn phòng 3D

Bạn là CEO: chọn ngành nghề cho công ty, giao việc, xem các nhân viên AI (Claude) phối hợp trong văn phòng 3D, duyệt ở các cổng quan trọng.

## Ngành nghề & văn phòng

Lần đầu mở UI, CEO chọn ngành nghề → hệ thống tạo **văn phòng** tương ứng (phòng ban, nhân sự, quy trình, bố cục 3D). Một văn phòng chạy nhiều dự án; có thể tạo thêm văn phòng ngành khác ở ô chọn văn phòng (**＋ Văn phòng mới…**).

| Ngành | Phòng ban đặc trưng | Quy trình (✅ = cổng CEO duyệt) |
|---|---|---|
| 💻 Phần mềm | Delivery (PM, BA), Thiết kế, Kỹ thuật, QA | Tiếp nhận → Đặc tả ✅ → Thiết kế → Xây dựng → Kiểm thử → Phát hành ✅ |
| 📣 Agency marketing (chăm sóc Fanpage) | Account, Chiến lược, Sáng tạo, Digital & Social | Tiếp nhận → Kế hoạch nội dung ✅ → Sản xuất bài → Đăng bài (CEO duyệt từng bài) |
| 🛒 Thương mại điện tử | Ngành hàng, Website, Tăng trưởng, Vận hành & CSKH | Tiếp nhận → Nghiên cứu → Danh mục & giá ✅ → Gian hàng → Chiến dịch → Mở bán ✅ |
| 📊 Tư vấn | Tư vấn, Tài chính, Báo cáo | Tiếp nhận → Khảo sát & phạm vi ✅ → Phân tích → Tổng hợp → Báo cáo ✅ |
| 🎬 Studio nội dung | Biên tập, Sản xuất, Phân phối | Tiếp nhận → Ý tưởng ✅ → Kịch bản ✅ → Quay → Hậu kỳ → Phát hành |

Mọi ngành dùng chung phòng ban lõi: **Điều hành** (Linh – COO, Mai – Lễ tân) và **Quản lý dự án** (Hùng – PM).

**Thêm ngành mới** = thêm một file template trong `packages/shared/src/industries/` (xem `marketing.ts`) và đăng ký trong `industries/index.ts`. Template mô tả phòng ban, nhân sự (persona, model, tool, ngoại hình, bàn làm việc), quy trình + cổng duyệt, kịch bản mock. Prompt, tool schema, văn phòng 3D và màn chọn ngành tự sinh từ template; `validateTemplate` + test kiểm tra tính nhất quán.
Luật: **không đổi id vai trò/giai đoạn** của template đã phát hành (dự án cũ trong DB tham chiếu tới chúng).

## Đội chăm sóc Fanpage (Agency marketing)

Mỗi bài đi qua một quy trình do server giữ (agent không đi tắt được):

```
Content Writer (Minh) ─submit_post→ Kiểm duyệt (Chi) vòng 1 ─→ Designer (Ngọc) ─attach_images→ Chi vòng 2
  ─→ Chi chọn giờ (schedule_post) ─→ CEO duyệt bài trên web ─→ đăng / hẹn giờ trên Facebook
```

- **Kỹ năng** (`packages/shared/src/industries/skills/facebook.ts`): kích thước ảnh theo bố cục bài (1 ảnh vuông/ngang/dọc 4:5, 2–5 ảnh, link, story) theo bài *Kích thước ảnh Facebook 2026* của Advertising Vietnam, và kinh nghiệm chọn giờ đăng cho người xem Việt Nam. `attach_images` từ chối ảnh sai kích thước.
- **Ảnh**: nền do OpenAI tạo (không chữ) hoặc ảnh khách gửi (`asset:<tên>`), chữ tiếng Việt chèn bằng code (font Be Vietnam Pro). Kiểm duyệt xem ảnh thật qua `view_image`.
- **Hồ sơ thương hiệu + ảnh khách**: panel *Thương hiệu & ảnh khách* trên web (lưu ở `workspaces/_offices/<văn phòng>/`).
- **Giờ đăng**: Chi xem `post_history` (tương tác các bài đã đăng theo khung giờ) và học dần; khi chưa đủ số liệu thì dùng kinh nghiệm chung.

Cấu hình trong `.env` (thiếu thì chạy **mô phỏng**: không đăng thật, không tạo ảnh AI; chế độ `--mock` không bao giờ đăng thật):

| Biến | Ý nghĩa |
|---|---|
| `OPENAI_API_KEY` | Tạo ảnh nền. `OPENAI_IMAGE_MODEL` (mặc định `gpt-image-1`), `OPENAI_IMAGE_QUALITY` (`medium`), `PROJECT_IMAGE_BUDGET` (20 ảnh/dự án) |
| `FB_PAGE_ID`, `FB_PAGE_ACCESS_TOKEN` | Page và **Page access token** (quyền `pages_manage_posts`, `pages_read_engagement`, `pages_show_list`; người tạo token có quyền tạo nội dung trên Page). `FB_GRAPH_VERSION` mặc định `v27.0` |

Lấy token để demo trên Page của bạn: tạo app ở developers.facebook.com → Graph API Explorer → chọn app, thêm 3 quyền trên → *Get Page Access Token* → chọn Page; đổi sang token dài hạn (Access Token Debugger → *Extend*). Sau đó chạy `pnpm fb:setup <page_id>` và dán token dài hạn (nhập ẩn): lệnh tự lấy **Page token** (không hết hạn) của page đó, kiểm tra quyền và ghi `FB_PAGE_ID` + `FB_PAGE_ACCESS_TOKEN` vào `.env` (quyền 600). Token chỉ nằm trong `.env`, không đi vào prompt, log, DB hay trình duyệt. Facebook chỉ cho hẹn giờ từ 10 phút đến 30 ngày; giờ gần hơn 10 phút thì đăng ngay.

## Điều khiển ngoài (không cần Claude API key)

`pnpm run server -- --external`: server không gọi Claude API và không chạy kịch bản mock. Mỗi vai trò nhận thư vào hộp thư riêng, một agent bên ngoài (vd. Claude Code) đọc thư và hành động thay vai trò qua HTTP. Agent đó dùng đúng tool và quyền của vai trò, đi đủ quy trình (cổng CEO duyệt trên web, đăng Facebook thật nếu đã cấu hình):

- `GET /api/projects/<id>/driver`: giai đoạn, vai trò đang có thư chờ, cổng duyệt, bài viết.
- `GET /api/projects/<id>/agents/<vai trò>/inbox`: lấy (và xoá) thư của vai trò.
- `POST /api/projects/<id>/agents/<vai trò>/act` `{"tool": "...", "input": {...}}`: gọi tool như vai trò đó. Tool chờ CEO trả `{"done": false}`, kết quả được gửi vào hộp thư vai trò sau khi CEO quyết định.

Các API này chỉ mở khi server chạy `--external` và chỉ nghe ở 127.0.0.1.

## Chạy

```bash
pnpm install
cp .env.example .env          # điền ANTHROPIC_API_KEY để chạy agent thật

pnpm run server               # API + WebSocket (:8787). Thêm `-- --mock` để chạy kịch bản giả, không tốn token
pnpm run web                  # UI 3D (http://127.0.0.1:5173)

pnpm cli --mock --auto-approve "Làm landing page tiệm cà phê"                       # headless, không cần UI
pnpm cli --mock --auto-approve --industry=marketing "Chăm sóc Fanpage tiệm bánh Mây: 3 bài tuần này"    # chọn ngành (software|marketing|ecommerce|consulting|media)
pnpm cli "Làm landing page tiệm cà phê"                                               # headless, agent thật
```

Lưu ý: dùng `pnpm run server` (không phải `pnpm server` – trùng lệnh có sẵn của pnpm). Bản demo không cần server: mở `http://127.0.0.1:5173/?demo` (thêm `&industry=<ngành>&autoplay` để vào thẳng một văn phòng và chạy kịch bản).

Không có `ANTHROPIC_API_KEY` thì server tự vào chế độ mock.

## Cấu trúc

- `packages/shared` – schema Zod: `OfficeEvent` (hợp đồng duy nhất giữa server và 3D), `Task`, `CeoCommand`, `Office`; template ngành nghề (`industries/`).
- `packages/agents` – vai trò giải từ template (`roles.ts`: model theo hạng, đổi bằng `AI_OFFICE_MODEL_{STRONG,MID,LIGHT}`), vòng lặp agent (`runtime.ts`), bộ tool sinh theo template + sandbox (`tools/`).
- `apps/server` – `Company` (hộp thư, task board, cổng duyệt, ngân sách token, chạy theo template), văn phòng trong SQLite (migration tự động, dự án cũ vào "Công ty phần mềm"), Fastify + WebSocket, CLI, kịch bản mock.
- `apps/web` – React Three Fiber: `layout/` (bố cục văn phòng sinh từ template; ngành phần mềm giữ bố cục vẽ tay, `?layout=auto` để xem bản sinh tự động), thành phố, nhân vật, lớp nhãn DOM, HUD (chọn văn phòng, chat, duyệt, task board), màn chọn ngành.

## Sản phẩm nằm ở đâu

- File của mỗi dự án nằm ở `workspaces/<mã dự án>/` trên máy chạy server (mỗi dự án là một git repo).
- Trong HUD, mục **📁 Sản phẩm** liệt kê file, bấm để xem nội dung, có nút **Chép** đường dẫn thư mục.
- **▶ Xem trang** (ngành có sản phẩm là trang web: phần mềm, thương mại điện tử) hiện trang đã dựng ngay trong HUD; **Mở preview ↗** mở `http://127.0.0.1:8787/preview/<mã dự án>/` ở tab mới.
- Preview phục vụ site tĩnh: ưu tiên `dist/`, `build/`, `out/`, `public/` có `index.html`, rồi đến `index.html` ở gốc dự án. Dự án cần backend hoặc dev server thì chưa xem được qua preview.
- Mã trong preview do agent sinh nên được cách ly bằng `Content-Security-Policy: sandbox`.
- `pnpm run server -- --mock` ghi sẵn sản phẩm mẫu của từng ngành (vd. landing page cho ngành phần mềm) để thử tính năng này mà không tốn token. Bản demo trên trình duyệt (`pnpm --filter @ai-office/web build:demo`) dùng cùng dữ liệu mẫu trong bộ nhớ.

## An toàn

- File tool bị khoá trong `workspaces/<project>/` (chặn `..`, đường dẫn tuyệt đối, symlink).
- `run_command` không qua shell, allowlist binary, timeout. **Chỉ là lớp bảo vệ cho phát triển cục bộ** — dùng container khi triển khai thật (Phase 5).
- Ngân sách token cứng mỗi dự án (`PROJECT_TOKEN_BUDGET`), nút Tạm dừng/Dừng.

## Trạng thái

Phase 0 (nền móng), Phase 1 (cảnh 3D + Event trực tiếp) và văn phòng đa ngành xong.
Chưa kiểm thử với Claude API thật (môi trường dựng không có API key); vòng lặp agent được test bằng client giả. Persona của 4 ngành mới chưa được thử với Claude thật.
