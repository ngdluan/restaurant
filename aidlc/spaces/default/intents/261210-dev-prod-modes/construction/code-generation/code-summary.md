# Tóm tắt Code Generation: chế độ dev và production

## Tệp tạo mới hoặc sửa

- `scripts/dev.ts` (mới): hàm thuần `devOrigins()`, và bộ chạy chỉ hoạt động khi là điểm vào. Từ chối chạy nếu cổng server đã bận; khởi động `bun --watch run apps/server/src/main.ts` (nối origin của vite vào `ALLOWED_ORIGINS`) và `bun --bun vite dev --port 5173 --strictPort` trong `apps/web`; dừng cả hai khi nhận SIGINT/SIGTERM hoặc khi một bên thoát.
- `package.json` (sửa): `dev` chạy `scripts/dev.ts`; `build` là `bun scripts/db-migrate.ts && turbo run build`; thêm `build:web` (`turbo run build`) và `start` (`bun --env-file=.env run apps/server/src/main.ts`); `verify` dùng `build:web`. `demo` và `db:migrate` giữ nguyên.
- `docs/running.md` (mới): hướng dẫn hai chế độ, cổng, lưu ý build bị từ chối khi server đang chạy.
- `scripts/test/dev.test.ts` (mới) và `scripts/test/package-scripts.test.ts` (mới): 8 test.

## Quyết định chính

- Cổng vite cố định 5173 với `--strictPort` để origin dev biết trước.
- Origin của vite chỉ được thêm cho tiến trình server do `scripts/dev.ts` chạy, nên `start` và `demo` không bị nới origin.
- `--watch` thay vì `--hot` cho server.
- `verify` đổi sang `build:web` để kiểm tra trước commit không migrate DB thật.

## Kết quả kiểm tra

- `bun test scripts/test/dev.test.ts scripts/test/package-scripts.test.ts`: 8 qua, 0 lỗi.
- `bun run lint`: sạch (chỉ có một thông báo cấp info sẵn có về cấu hình Biome).
- `bun run typecheck`: 6/6 tác vụ qua; `bunx tsc --noEmit -p scripts`: không lỗi.

## Test đã viết nhưng chưa chạy, và kiểm tra chưa thực hiện

- Step 6 (kiểm tra tay) chưa chạy: `bun run dev` (HMR, server tự restart khi sửa file) và `bun run build` rồi `bun run start`. Lý do: cần tiến trình chạy lâu và DB thật `data/app.db`; `bun run build` sẽ áp migration lên DB thật. FR1.5 và NFR2 (SSE nối lại sau khi server restart) vì vậy chưa được kiểm chứng.
- Chưa chạy toàn bộ `bun run test` của repo; chỉ chạy hai file test của thay đổi này.

## Sai khác so với kế hoạch

Không có.
