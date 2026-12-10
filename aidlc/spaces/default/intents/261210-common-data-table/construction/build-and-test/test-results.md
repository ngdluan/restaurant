# Test Results — common-data-table

Chạy ngày 2026-12-10 trên máy của người làm, từ thư mục gốc.

| Lệnh | Mã thoát | Kết quả |
|---|---|---|
| `bun run lint` | 0 | 381 file, không lỗi (1 info cũ về `biome.json`) |
| `bun run typecheck` | 0 | 6/6 task thành công |
| `bun run test` | 0 | 1093 pass, 0 fail, 14677 expect, 143 file |
| `bun run build:web` | 0 | `✓ built` |
| `bun scripts/scan-secrets.ts` | 0 | ok (2 giá trị bí mật được kiểm) |
| `bun run verify` | 0 | gồm tất cả các lệnh trên |

Lệnh theo `unit-test-instructions.md` (logic bảng, thành phần bảng, bốn màn, no-raw-html) nằm trong lần chạy `bun run test` ở trên, không chạy riêng lại để khỏi đếm hai lần.

## Mức phủ
Nhóm không đặt mức phủ tối thiểu; không có báo cáo phủ.

## Target Verification Matrix
Xem `build-and-test-summary.md`.

## Chưa kiểm
Test màn hình là render tĩnh (SSR, Node), không phải trình duyệt thật. Chưa kiểm bằng tay: popover lọc, bấm tiêu đề để sắp xếp, phân trang, hàng đặt lại mật khẩu của A1, thao tác bằng bàn phím.
