# Kết quả build và test

## Build

- `bun run build:web`: thành công (`apps/web/dist/client` và `dist/server/server.js` được tạo; kết quả lấy từ cache của turbo).
- `bun run build` (có migrate) chưa chạy: nó áp migration lên DB thật `data/app.db`. Xem mục chưa kiểm chứng.

## Test đơn vị của thay đổi

Lệnh: `bun test scripts/test/dev.test.ts scripts/test/package-scripts.test.ts`

- Tổng 8, qua 8, lỗi 0, bỏ qua 0.

## Toàn bộ test của repo

Lệnh: `bun run test`

- Lần chạy đầu: 1067 qua, 1 lỗi. Test lỗi: `packages/core/test/smoke.test.ts` ("test runner and preload are wired"). Nguyên nhân: `.env` cục bộ của người làm đặt `SEED_STAFF_PASSWORD`, và `test/setup.ts` dùng `??=` nên không ghi đè giá trị test. Lỗi có sẵn từ trước, không liên quan đến thay đổi này (xác nhận: chạy lại với `SEED_STAFF_PASSWORD=test-only-password` thì 1068 qua).
- Sửa trong phạm vi cấu hình test (một dòng trong `test/setup.ts`: `??=` thành `=` cho biến này, kèm chú thích).
- Chạy lại sau khi sửa: tổng 1068, qua 1068, lỗi 0.

## Lint và type-check

- `bun run lint`: mã thoát 0, 370 file, không cần sửa (một thông báo info sẵn có về cấu hình Biome).
- `bun run typecheck`: 6/6 tác vụ qua. `bunx tsc --noEmit -p scripts`: không lỗi.

## Độ phủ

Nhóm không đặt mức phủ tối thiểu; không đo.

## Chưa kiểm chứng

- Chạy tay `bun run dev` (HMR, server tự restart) và `bun run build` rồi `bun run start`: cần tiến trình chạy lâu và DB thật.
- FR1.5 và NFR2 (SSE nối lại sau khi server restart ở dev): hành vi có sẵn của server, chưa kiểm chứng trong chế độ dev mới.

## Target Verification Matrix

Xem `build-and-test-summary.md`.
