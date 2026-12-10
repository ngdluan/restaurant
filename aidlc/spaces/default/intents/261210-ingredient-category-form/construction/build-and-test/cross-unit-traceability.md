# Truy vết yêu cầu

Kết quả: **pass**, không có ID nào chưa được phủ.

| ID | Được xây ở | Phủ |
|---|---|---|
| FR1.1, FR1.2 | `apps/web/src/components/menu-admin-view.tsx` | Có |
| FR2.1, FR2.2, FR2.3 | `apps/web/src/components/image-form-layout.tsx` | Có |
| FR2.4 | `apps/web/src/components/ingredients-view.tsx` | Có |
| FR3.1, FR3.2, FR3.3 | `apps/web/src/components/image-field.tsx` | Có |
| FR3.4 | `apps/web/test/m4.test.tsx` | Có |
| NFR1, NFR2 | `apps/web/test/image-form-layout.test.tsx` | Có |
| NFR3 | `apps/web/test/m6.test.tsx` (và `bun run verify`) | Có |

Các kiểm tra hành vi giao diện chạy trong Node (`renderToStaticMarkup`), không phải trình duyệt thật.
