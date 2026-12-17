# Test Results — share-popup-fit

## Build

| Lệnh | Kết quả |
|---|---|
| `bun run build:web` | Thành công; CSS sau build chứa `@supports (height:100dvh){...max-height:calc(100dvh - 2rem)}` |
| `bun run typecheck` | 6/6 package qua |
| `bun run lint` | Không lỗi, 1 thông báo info có sẵn của `biome.json` |
| `bun scripts/scan-secrets.ts` | `ok (4 secret values checked)` |

## Test

| Lệnh | Tổng | Pass | Fail |
|---|---|---|---|
| `bun test packages/contracts/test packages/core/test packages/db/test packages/ui/test apps/server/test apps/web/test scripts/test` | 1280 | 1280 | 0 |

Lệnh đơn vị của stage Code Generation (`bun test packages/ui/test/field.test.tsx apps/web/test/guest-header.test.tsx`) nằm trong lần chạy toàn bộ: 17 test, tất cả pass. Không có test bị bỏ qua.

## Mức phủ

Nhóm không đặt sàn phủ tối thiểu; không có ngưỡng để kiểm.

## Nơi test chạy

Test giao diện chạy trong Bun (gọi component như hàm, render tĩnh, đọc nguồn), không phải trong trình duyệt thật hay DOM emulator. Chiều cao thực tế, cuộn, nút Close không bị đè, chạm nền để đóng chưa được kiểm trên trình duyệt di động.

## Target Verification Matrix

Xem `build-and-test-summary.md`.
