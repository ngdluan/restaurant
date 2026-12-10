# Kết quả build và test

Lệnh chạy: `bun run verify` (từ thư mục gốc), thoát với mã 0.

| Bước | Kết quả |
|---|---|
| Biome lint | Xanh |
| TypeScript typecheck | Xanh (6/6 tác vụ) |
| `bun test` toàn bộ | 1182 pass, 0 fail, 154 file (ghi nhận lúc Code Generation, `bun run verify` chạy lại xanh) |
| Lệnh theo phạm vi (image-form-layout, menu-admin-tabs, m4, m6, no-raw-html) | 44 pass, 0 fail |
| Build web | Thành công |
| Quét bí mật | ok (4 giá trị đã kiểm) |

Mức phủ: team không đặt mức phủ tối thiểu, nên không có ngưỡng.

Lưu ý: test chạy trong Node bằng `renderToStaticMarkup`, không phải trình duyệt thật. Hover/focus và bố cục thật chưa được kiểm bằng trình duyệt.
