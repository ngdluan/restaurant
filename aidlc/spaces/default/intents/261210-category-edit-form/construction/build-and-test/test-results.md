# Test Results

Ngày chạy: 2026-12-10, trên máy của người làm (nhánh `claude`), Bun 1.4.4.

## Build

| Lệnh | Kết quả |
|---|---|
| `bun run build:web` | Thành công: 6 tác vụ turbo, 1 chạy mới (`@app/web:build`), client và SSR đều build được; bundle `_staff.m4` dựng lại |

## Kiểm tra tĩnh

| Lệnh | Kết quả |
|---|---|
| `bun run lint` | Thành công: 404 file, không cần sửa; 1 ghi chú thông tin về `biome.json` có từ trước |
| `bun run typecheck` | Thành công: 6 trên 6 tác vụ (kết quả từ bộ nhớ đệm turbo, mã nguồn không đổi từ lần chạy của Code Generation) |
| `bun scripts/scan-secrets.ts` | `scan-secrets: ok (4 secret values checked)` |

## Test

| Lệnh | Tổng | Đạt | Hỏng | Bỏ qua |
|---|---|---|---|---|
| `bun test apps/web/test/image-drawer.test.tsx apps/web/test/menu-admin-tabs.test.tsx apps/web/test/m4.test.tsx apps/web/test/m6.test.tsx` (lệnh của Code Generation) | 48 | 48 | 0 | 0 |
| `bun run test` (toàn bộ dự án, 153 file) | 1176 | 1176 | 0 | 0 |

Lệnh của Code Generation chạy lần đầu trong Code Generation (48 đạt) và nằm trong lần chạy toàn bộ dự án, nên không cộng hai lần.

## Chi tiết lỗi

Không có test hỏng.

## Mức phủ

Nhóm không đặt mức phủ tối thiểu (thực hành của nhóm), nên không có ngưỡng phủ và không chạy báo cáo phủ.

## Hành vi trình duyệt

Các test web chạy trong Bun bằng `renderToStaticMarkup` (render phía máy chủ, không có DOM và không có trình duyệt thật). Chúng là bằng chứng ở mức đơn vị và cấu trúc, không phải bằng chứng hành vi trình duyệt. Hành vi Portal của drawer ảnh, việc mở/đóng form ở route `_staff.m4.tsx` và việc chọn ảnh Pixabay không còn xoá form chưa được kiểm trong trình duyệt thật.

## Loop-Back Log

Không có loop-back.
