# Yêu cầu bảo mật — U3 `u3-menu-catalog`

Nguồn: NFR5, NFR6, NFR7 trong `requirements.md`; BR15.4, BR15.5, BR15.9 trong `rules.md`; nền bảo mật của U1 và U2 (đặc biệt NFR6.14–NFR6.16 của U2 về tải ảnh, header của `/uploads`, giới hạn thân). Mã số nối tiếp mã của U2.

## Mô hình đe dọa của U3

- **Tải ảnh độc hại:** file giả dạng ảnh, tên file có `../`, ảnh 5 MB hoặc thân lớn hơn làm đầy đĩa hay bộ nhớ, ảnh polyglot.
- **Nâng quyền:** Waiter đổi cờ Hidden (chỉ Manager được), khách hoặc Kitchen gọi route quản trị món.
- **Dữ liệu từ người dùng hiện ra màn khách:** tên món, mô tả, tên nguyên liệu và tên nhóm là chữ do Quản lý nhập, hiện lên điện thoại của mọi khách (XSS lưu trữ).
- **Nhập sai gây hại:** giá hoặc kcal quá lớn, giá bán lớn hơn giá gốc.

Ngoài phạm vi, như ở U1: kẻ tấn công trên máy chủ.

## Yêu cầu

| ID | Yêu cầu | Đo / kiểm |
|---|---|---|
| NFR6.17 | Mọi route quản trị của U3 (`/admin/categories`, `/admin/dishes` kể cả `/image`, `/admin/ingredients`) kiểm vai trò ở máy chủ theo bảng `x-roles` (SuperAdmin và Manager); `PATCH /dishes/{id}/availability` cho cả Waiter nhưng chỉ Manager và SuperAdmin được gửi `hidden` (BR15.5). `PUT` và `DELETE /admin/dishes/{id}/image` là route mới, Code Generation thêm vào bảng `x-roles` và `contract-summary.md`, đồng thời thêm mã lỗi `NAME_TAKEN` (409) vào `errors.ts` và bảng lỗi của `contract-summary.md`. | Test: mọi route admin với mỗi vai trò; Waiter gửi `hidden` bị 403 và không đổi gì |
| NFR6.18 | Ảnh món chỉ nhận JPEG, PNG, WebP, tối đa 5 MB; định dạng xác định từ byte đầu của file, không tin tên file hay `Content-Type`; tên file lưu `dish-<32 hex>.<đuôi>` do máy chủ sinh, không lấy từ người dùng (BR15.4). Không nhận SVG, nên không có script trong ảnh món. | Test: file đổi đuôi, file 5 MB + 1 byte, BMP, SVG, tên chứa `../` |
| NFR6.19 | `GET /uploads/{file}` nhận thêm mẫu tên `dish-<32 hex>.<jpg\|png\|webp>` (tiền tố `dish-` thêm vào `UPLOAD_PREFIXES`), vẫn 404 cho mọi tên khác và vẫn kèm `X-Content-Type-Options: nosniff` (NFR6.15 của U2). Tập đuôi được phép theo từng tiền tố: `logo-` nhận jpg, png, webp, svg; `dish-` chỉ nhận jpg, png, webp, nên `dish-<hex>.svg` trả 404. | Test: tên đúng mẫu thì 200, `..` và mã hóa phần trăm của nó thì 404, `dish-<hex>.svg` thì 404 |
| NFR6.20 | Giới hạn thân: route ảnh món được `BODY_LIMITS` cho 5 MB cộng 64 KB; trần cứng `HARD_BODY_CAP` nâng từ 4 MB lên 6 MB; mọi route khác giữ 64 KB (NFR6.16 của U2). Ba lớp, như NFR6.16 của U2: (1) giao diện M5 kiểm kích thước và định dạng trước khi gửi và báo ngay ở ô ảnh; (2) thân lớn hơn 5 MB cộng 64 KB nhưng không quá 6 MB tới được ApiLayer và bị đổi thành 400 ở ô ảnh (BR15.4); (3) thân lớn hơn 6 MB bị Bun trả 413 trơn trước ApiLayer và không đổi được, nên lớp (1) là cách để Quản lý thấy lý do. `app.ts` và `routes.ts` hiện đổi lỗi quá lớn theo khóa của route logo; Code Generation tổng quát hóa thành bảng theo route (logo và ảnh món). | Test: thân 5 MB + 1 byte và 5 MB + 64 KB + 1 byte cho 400 ở ô ảnh; thân 6 MB + 1 byte cho 413; thân 65 KB vào route thường; test render M5 chặn file 6 MB |
| NFR6.21 | Chữ do Quản lý nhập (tên món, mô tả, tên nhóm, tên nguyên liệu, đơn vị) luôn hiện ở màn khách và màn quản trị dưới dạng văn bản, không bao giờ qua `dangerouslySetInnerHTML` hay cách chèn HTML thô; React thoát ký tự. Máy chủ cắt khoảng trắng đầu cuối nhưng không "làm sạch" nội dung (không bỏ ký tự), vì thoát ký tự là biện pháp chính. | Quét mã nguồn `apps/web` không có `dangerouslySetInnerHTML`; test render với tên chứa `<script>` hiện nguyên chữ |
| NFR6.22 | Kiểm tra giá, kcal và tên theo BR15.1 ở máy chủ; không tin việc kiểm ở giao diện. `discountPct` do máy chủ tính, đầu vào có trường này bị bỏ qua (BR15.3), nên khách không thấy mức giảm sai khác với giá. | Test: gửi `discountPct` giả, giá bán lớn hơn giá gốc, giá âm, giá 100.000.001 |
| NFR7.5 | Ảnh món trong `data/uploads/` nằm trong phần `.gitignore` đã có của U1 và U2 (`data/`) và không bị commit; U3 không thêm khóa hay bí mật nào. | Đọc `.gitignore`; `scan-secrets` giữ nguyên |

## Quyết định chủ động bỏ qua

- **Không quét virus và không biến đổi ảnh:** ảnh chỉ được kiểm chữ ký rồi phục vụ nguyên byte với `nosniff`, nên không có bộ giải mã ảnh ở máy chủ. Ảnh polyglot (vừa là ảnh vừa là nội dung khác) không thực thi được vì trình duyệt được dặn không đoán kiểu.
- **Không giới hạn tốc độ** cho route quản trị món và tải ảnh: chỉ vai trò Quản lý trở lên gọi được, rủi ro ở quy mô demo là thấp (cùng lý do với U2).

## Ghi chú cho NFR Design

- Đường tải ảnh dùng lại `bodyKind`, `prepare` và `cleanup` của `RouteDef` đã có từ U2 cho logo; NFR Design chỉ cần chốt cách dùng chung hàm đọc chữ ký ảnh và hàm xóa file sau commit.
- Việc kiểm "món còn trong giỏ" khi xóa (BR15.6) phải chạy trong cùng `writeTx` với việc lưu trữ hay xóa, để một lần thêm vào giỏ xen vào không làm vi phạm khóa ngoại.
