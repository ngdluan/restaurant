# Test results

## Build

- `bun run verify`: thành công (mã thoát 0), gồm lint, typecheck (6/6 task), test, build web và quét bí mật (`scan-secrets: ok`).

## Test

| Lệnh | Tổng | Đạt | Lỗi | Bỏ qua |
|---|---|---|---|---|
| `bun test apps/web/test/kitchen-card.test.tsx apps/web/test/k1.test.tsx apps/web/test/u5-merge.test.ts apps/web/test/w1.test.tsx` (lệnh trong `unit-test-instructions.md`) | 64 | 64 | 0 | 0 |
| `bun test packages/contracts/test packages/core/test packages/db/test packages/ui/test apps/server/test apps/web/test scripts/test` (toàn bộ dự án) | 1071 | 1071 | 0 | 0 |

## Mức phủ

Team không đặt mức phủ tối thiểu, nên không chạy đo mức phủ.

## Ghi chú về trình duyệt

Các test thẻ K1 chạy trên Bun bằng cách render thẻ thành chuỗi HTML, không phải trình duyệt thật. Hình dạng và vị trí icon trên màn hình chưa được kiểm tra bằng mắt hoặc trình duyệt thật.

## Target Verification Matrix

Xem `build-and-test-summary.md`.
