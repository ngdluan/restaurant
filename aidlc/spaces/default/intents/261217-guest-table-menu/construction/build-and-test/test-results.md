# Test Results — guest-table-menu

## Build

| Lệnh | Kết quả |
|---|---|
| `bun run build:web` | Thành công (1 task, `@app/web` build xong) |
| `bun run typecheck` | 6/6 package qua |
| `bun run lint` | Không lỗi, 1 thông báo info có sẵn về `biome.json` |
| `bun scripts/scan-secrets.ts` | `ok (4 secret values checked)` |

## Test

| Lệnh | Tổng | Pass | Fail |
|---|---|---|---|
| `bun test packages/contracts/test packages/core/test packages/db/test packages/ui/test apps/server/test apps/web/test scripts/test` | 1274 | 1274 | 0 |

Lệnh đơn vị của stage Code Generation (`bun test apps/web/test/guest-header.test.tsx`) nằm trong lần chạy toàn bộ ở trên: 5 test, tất cả pass. Không có test bị bỏ qua.

## Mức phủ

Nhóm không đặt sàn phủ tối thiểu; không có ngưỡng nào để kiểm.

## Nơi test chạy

Các test giao diện chạy trong Bun với render tĩnh (`renderToStaticMarkup`), không phải trong trình duyệt thật. Hành vi mở/đóng menu, mở popup và độ vừa màn 360 px chưa được kiểm trong trình duyệt thật.

## Target Verification Matrix

Xem `build-and-test-summary.md`.
