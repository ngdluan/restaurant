# Build Instructions

## Cài đặt
- `bun install` (đã có `bun.lock`; không thêm thư viện mới cho công việc này).

## Môi trường
- Bun 1.4.4 (cần `Bun.Image`). Không thêm biến môi trường. Thư mục ảnh là `uploadsDir` hiện có của cấu hình server.
- Khi chạy test, `.env` của người làm có thể đặt `SEED_STAFF_PASSWORD`; test preload (`test/setup.ts`) chỉ đặt giá trị test khi biến chưa có, nên chạy cả bộ với `SEED_STAFF_PASSWORD=test-only-password` để `packages/core/test/smoke.test.ts` xanh.

## Build
- `bun run build` (turbo build của `apps/web`)
- Kiểm tra: `bun run lint`, `bun run typecheck`, `bun scripts/scan-secrets.ts`

## Xử lý sự cố
- Upload trả 400 trường `image`: file không phải JPEG/PNG/WebP thật, hỏng, hoặc quá 40 triệu điểm ảnh.
- Card không hiện ảnh: kiểm tra `imageUrl` của món có trỏ tới file còn trong thư mục uploads.
