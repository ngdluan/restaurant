# Test Results

## Build
- `bun run build`: thành công.
- `bun run lint`: sạch (1 thông báo info về `biome.json` có từ trước). `bun run typecheck`: 6/6 task thành công. `bun scripts/scan-secrets.ts`: ok.

## Test theo hướng dẫn của Code Generation
| Lệnh | Kết quả |
|---|---|
| `bun test packages/core/test/dish-image-variants.test.ts` | 11 pass, 0 fail |
| `bun test apps/server/test/dish-image-variants.test.ts apps/server/test/uploads.test.ts apps/server/test/menu-routes.test.ts` | 26 pass, 0 fail |
| `bun test apps/web/test/dish-card-cover.test.tsx apps/web/test/dish-card.test.tsx` | 18 pass, 0 fail |

## Cả bộ
`SEED_STAFF_PASSWORD=test-only-password bun test packages/contracts/test packages/core/test packages/db/test packages/ui/test apps/server/test apps/web/test scripts/test`: 992 pass, 0 fail, 126 file.

Lần chạy đầu không đặt biến trên có 991 pass, 1 fail: `packages/core/test/smoke.test.ts` mong `SEED_STAFF_PASSWORD` là "test-only-password" nhưng `.env` của người làm đặt giá trị khác (`test/setup.ts` dùng `??=`). Đây là vấn đề môi trường có từ trước, không phải lỗi của thay đổi; đặt biến đúng giá trị thì xanh.

## Mức phủ
Nhóm không đặt mức phủ tối thiểu; không có báo cáo phủ.

## Target Verification Matrix
Xem `build-and-test-summary.md`.
