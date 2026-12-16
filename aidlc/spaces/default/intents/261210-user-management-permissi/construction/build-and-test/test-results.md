# Test Results

Chạy ngày 2026-12-10 trên nhánh `claude` (thay đổi chưa commit).

| Lệnh | Kết quả |
|---|---|
| `bun run lint` | Thành công, 0 lỗi (1 thông báo cũ về cấu hình `biome.json`) |
| `bun run typecheck` | 6/6 task thành công |
| `bun test packages/contracts/test packages/core/test packages/db/test packages/ui/test apps/server/test apps/web/test scripts/test` | 1219 pass, 0 fail, 15628 expect(), 159 file |
| `bun run build:web` | Thành công |
| `bun scripts/scan-secrets.ts` | ok (4 giá trị bí mật đã kiểm) |

## Test mới

3 test migration (dữ liệu cũ, hash cũ, `kitchen.operate` của Waiter), test contracts, test core permissions, 9 test route, test giao diện (menu avatar, avatar chữ cái đầu, điều hướng theo permission, form Profile, ma trận quyền).

## Mức phủ

Không có sàn phủ (quyết định của team). Không đo.

## Ghi chú

- Lệnh `lint` và `typecheck` dùng kết quả cache của turbo cho một số task; bộ test đầy đủ chạy mới.
- Giao diện chỉ kiểm bằng `renderToStaticMarkup` (Node), không phải trình duyệt thật.
- Khi chạy bộ test, `data/app.db` có thời điểm sửa trùng giờ chạy; nguyên nhân chưa được xác định.

## Target Verification Matrix

Xem `build-and-test-summary.md`.
