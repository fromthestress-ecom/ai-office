# AI Office – công ty AI trong văn phòng 3D

Bạn là CEO: chọn ngành nghề cho công ty, giao việc, xem các nhân viên AI (Claude) phối hợp trong văn phòng 3D, duyệt ở các cổng quan trọng.

## Ngành nghề & văn phòng

Lần đầu mở UI, CEO chọn ngành nghề → hệ thống tạo **văn phòng** tương ứng (phòng ban, nhân sự, quy trình, bố cục 3D). Một văn phòng chạy nhiều dự án; có thể tạo thêm văn phòng ngành khác ở ô chọn văn phòng (**＋ Văn phòng mới…**).

| Ngành | Phòng ban đặc trưng | Quy trình (✅ = cổng CEO duyệt) |
|---|---|---|
| 💻 Phần mềm | Delivery (PM, BA), Thiết kế, Kỹ thuật, QA | Tiếp nhận → Đặc tả ✅ → Thiết kế → Xây dựng → Kiểm thử → Phát hành ✅ |
| 📣 Agency marketing | Account, Chiến lược, Sáng tạo, Digital & Social | Tiếp nhận → Nghiên cứu → Chiến lược ✅ → Sáng tạo ✅ → Sản xuất → Triển khai ✅ |
| 🛒 Thương mại điện tử | Ngành hàng, Website, Tăng trưởng, Vận hành & CSKH | Tiếp nhận → Nghiên cứu → Danh mục & giá ✅ → Gian hàng → Chiến dịch → Mở bán ✅ |
| 📊 Tư vấn | Tư vấn, Tài chính, Báo cáo | Tiếp nhận → Khảo sát & phạm vi ✅ → Phân tích → Tổng hợp → Báo cáo ✅ |
| 🎬 Studio nội dung | Biên tập, Sản xuất, Phân phối | Tiếp nhận → Ý tưởng ✅ → Kịch bản ✅ → Quay → Hậu kỳ → Phát hành |

Mọi ngành dùng chung phòng ban lõi: **Điều hành** (Linh – COO, Mai – Lễ tân) và **Quản lý dự án** (Hùng – PM).

**Thêm ngành mới** = thêm một file template trong `packages/shared/src/industries/` (xem `marketing.ts`) và đăng ký trong `industries/index.ts`. Template mô tả phòng ban, nhân sự (persona, model, tool, ngoại hình, bàn làm việc), quy trình + cổng duyệt, kịch bản mock. Prompt, tool schema, văn phòng 3D và màn chọn ngành tự sinh từ template; `validateTemplate` + test kiểm tra tính nhất quán.
Luật: **không đổi id vai trò/giai đoạn** của template đã phát hành (dự án cũ trong DB tham chiếu tới chúng).

## Chạy

```bash
pnpm install
cp .env.example .env          # điền ANTHROPIC_API_KEY để chạy agent thật

pnpm run server               # API + WebSocket (:8787). Thêm `-- --mock` để chạy kịch bản giả, không tốn token
pnpm run web                  # UI 3D (http://127.0.0.1:5173)

pnpm cli --mock --auto-approve "Làm landing page tiệm cà phê"                       # headless, không cần UI
pnpm cli --mock --auto-approve --industry=marketing "Chiến dịch ra mắt trà sữa"    # chọn ngành (software|marketing|ecommerce|consulting|media)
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
