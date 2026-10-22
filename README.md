# AI Office – công ty phần mềm AI trong văn phòng 3D

Bạn là CEO: giao việc, xem các nhân viên AI (Claude) phối hợp trong văn phòng 3D, duyệt ở các cổng quan trọng.
Kế hoạch đầy đủ: xem phần "Kế hoạch" trong phiên làm việc (PM → BA → Designer → Tech Lead → Dev → QA → DevOps).

## Chạy

```bash
pnpm install
cp .env.example .env          # điền ANTHROPIC_API_KEY để chạy agent thật

pnpm server                   # API + WebSocket (:8787). Thêm `-- --mock` để chạy kịch bản giả, không tốn token
pnpm web                      # UI 3D (http://127.0.0.1:5173)

pnpm cli --mock --auto-approve "Làm landing page tiệm cà phê"   # headless, không cần UI
pnpm cli "Làm landing page tiệm cà phê"                           # headless, agent thật
```

Không có `ANTHROPIC_API_KEY` thì server tự vào chế độ mock.

## Cấu trúc

- `packages/shared` – schema Zod: `OfficeEvent` (hợp đồng duy nhất giữa server và 3D), `Task`, `CeoCommand`, `ROLE_META`.
- `packages/agents` – định nghĩa vai trò (`roles.ts`, model theo vai trò, đổi bằng `AI_OFFICE_MODEL_{STRONG,MID,LIGHT}`), vòng lặp agent (`runtime.ts`), tools + sandbox (`tools/`).
- `apps/server` – `Company` (hộp thư, task board, cổng duyệt, ngân sách token), Fastify + WebSocket, CLI, kịch bản mock.
- `apps/web` – React Three Fiber: văn phòng, thành phố, nhân vật, HUD (chat, duyệt, task board).

## An toàn

- File tool bị khoá trong `workspaces/<project>/` (chặn `..`, đường dẫn tuyệt đối, symlink).
- `run_command` không qua shell, allowlist binary, timeout. **Chỉ là lớp bảo vệ cho phát triển cục bộ** — dùng container khi triển khai thật (Phase 5).
- Ngân sách token cứng mỗi dự án (`PROJECT_TOKEN_BUDGET`), nút Tạm dừng/Dừng.

## Trạng thái

Phase 0 (nền móng) và phần đầu Phase 1 (cảnh 3D + Event trực tiếp) xong. Nhân vật hiện là capsule placeholder.
Chưa kiểm thử với Claude API thật (môi trường dựng không có API key); vòng lặp agent được test bằng client giả.
