# Yêu cầu bảo mật — U2 `u2-staff-shop-floor`

Nguồn: NFR5, NFR6, NFR7 trong `requirements.md` và bảng phân quyền của nó; BR11.1–BR11.10, BR12.2, BR12.3, BR12.6, BR13.6 trong `rules.md`; nền bảo mật của U1 trong `construction/u1-walking-skeleton/nfr-requirements/security-requirements.md` (NFR6.1–NFR6.9, NFR7.x) vẫn áp dụng đầy đủ. Mã số dưới đây nối tiếp mã của U1.

## Mô hình đe dọa của U2

- **Nâng quyền:** một Manager tự nâng mình hay tạo thêm Manager; ai đó đổi hoặc khóa tài khoản chủ.
- **Tải lên độc hại:** file giả dạng ảnh, SVG chứa script, tên file có `../`, file lớn làm đầy đĩa hoặc bộ nhớ.
- **Quyền còn sót:** người bị khóa, đổi vai trò hay đặt lại mật khẩu vẫn dùng được phiên hoặc kênh SSE cũ.
- **Mật khẩu yếu hoặc lộ:** mật khẩu mới lọt vào nhật ký hoặc phản hồi.

Ngoài phạm vi, như ở U1: kẻ tấn công trên máy chủ, đánh cắp cookie qua máy của người dùng.

## Yêu cầu

| ID | Yêu cầu | Đo / kiểm |
|---|---|---|
| NFR6.10 | Mọi route quản trị của U2 (`/admin/accounts`, `/admin/shop`, `/admin/shop/logo`, `/admin/tables`) kiểm vai trò ở máy chủ theo bảng `x-roles`. `contract-summary.md` chưa có ba route mà Functional Design của U2 thêm; Code Generation của U2 thêm vào bảng `x-roles` các dòng `'PUT /admin/shop/logo': [SA, M]`, `'DELETE /admin/shop/logo': [SA, M]`, `'GET /admin/tables': [SA, M]`, đổi `PUT /admin/shop` thành JSON, và ghi `GET /uploads/{file}` là công khai (`security: []`) trước khi viết test bảng, để bảng vẫn là nguồn duy nhất của test này. Phạm vi hẹp hơn của Manager (chỉ Waiter, Kitchen) được kiểm trong StaffAccess, không chỉ ở giao diện. Người ngoài phạm vi nhận 403 hoặc 404 theo BR11.10. | Test bảng: mỗi ô của bảng phân quyền cho tạo, đổi vai trò, khóa, đặt lại mật khẩu, sửa quán, sửa bàn, với năm vai trò (kể cả khách) |
| NFR6.11 | Tài khoản chủ (`isOwner`) không bao giờ đổi vai trò hay bị khóa; không ai tự đổi vai trò, tự khóa chính mình; Manager không tạo, nâng hay hạ Manager (BR11.1, BR11.3, BR11.4). | Test: mọi tổ hợp người thao tác và đích trong BR11.1–BR11.4 |
| NFR6.12 | Mật khẩu mới dài 8–128 ký tự, băm argon2id (NFR6.4 của U1); mật khẩu và `newPassword` không xuất hiện trong phản hồi, nhật ký (NFR7.3) hay thông báo lỗi. Phản hồi tài khoản không có trường băm (BR11.8). | Test: quét phản hồi và nhật ký của các lần gọi tạo và đặt lại mật khẩu |
| NFR6.13 | Khóa tài khoản và đặt lại mật khẩu thu hồi mọi phiên của tài khoản đích trong cùng giao dịch (BR11.6, BR11.7). Đổi vai trò có hiệu lực ở yêu cầu kế tiếp, và kênh SSE đang mở bị đóng trong ≤ 15 giây (một chu kỳ heartbeat) khi vai trò hiện tại không còn quyền mở kênh đó, hoặc tài khoản bị khóa (BR11.5, mở rộng NFR6.9). | Test: khóa, đặt lại, đổi vai trò rồi gọi lại bằng cookie cũ; test SSE với đồng hồ giả |
| NFR6.14 | Logo chỉ nhận JPEG, PNG, WebP, SVG, tối đa 2 MB; định dạng xác định từ nội dung file, không tin tên file hay `Content-Type`; tên file lưu do máy chủ sinh ngẫu nhiên, không lấy từ người dùng (BR12.2, BR12.3). | Test: file đổi đuôi, file 2 MB + 1 byte, file có tên `../x.png`, SVG có tiền tố XML, GIF |
| NFR6.15 | `GET /uploads/{file}` chỉ nhận tên file đúng mẫu do máy chủ sinh, trả 404 cho mọi tên khác, kể cả có `..`, dấu gạch chéo, mã hóa phần trăm của chúng; luôn kèm `X-Content-Type-Options: nosniff`; SVG kèm `Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline'; sandbox`. Giao diện chỉ hiển thị logo bằng thẻ `<img>` (BR12.3). | Test: chuỗi tên file độc hại và kiểm header; Biome cấm `dangerouslySetInnerHTML` (NFR6.2 của U1) |
| NFR6.16 | Giới hạn thân yêu cầu 64 KB của NFR6.7 vẫn áp dụng cho mọi route trừ `PUT /admin/shop/logo`. Vì Bun tự trả 413 trơn cho thân vượt `maxRequestBodySize` trước khi tới ApiLayer, ba lớp giới hạn như sau: (1) trần của Bun nâng lên 4 MB, đủ để file logo sai cỡ như 3 MB (AC1.2.3) tới được route và nhận 400 trên trường `logo`; (2) mọi route khác tự giữ 64 KB bằng cách kiểm `Content-Length` rồi đọc thân theo luồng và dừng khi vượt 64 KB, kể cả thân chunked không khai độ dài, và trả 413; (3) route logo đọc theo luồng, dừng khi vượt 2 MB + 64 KB và trả 400 trên trường `logo`. Thân lớn hơn trần 4 MB bị Bun từ chối bằng 413; giao diện M8 kiểm kích thước file trước khi gửi và hiện cùng thông báo lỗi dưới ô Upload, và cũng hiện thông báo đó khi nhận 413 từ route logo. | Test: thân 64 KB + 1 byte ở route thường là 413, kể cả chunked; file 3 MB ở route logo là 400 trên trường `logo`; thân 5 MB ở route logo nhận 413 và giao diện hiện thông báo dưới ô Upload; bộ nhớ không phình khi gửi thân lớn |
| NFR7.4 | Dữ liệu U2 ghi ra đĩa (thư mục `data/`, gồm file logo) nằm trong phần `.gitignore` đã có của U1 và không bị commit; `scan-secrets` không phải quét chúng vì không chứa bí mật. | Đọc `.gitignore`; test `scan-secrets` giữ nguyên |

## Quyết định chủ động bỏ qua

- **Không có nhật ký kiểm toán bền vững** cho thao tác quản trị: chỉ có nhật ký JSON ra stdout (NFR14.8). Với một quán, một Quản lý, bản demo, đây là chấp nhận được; nếu cần truy vết lâu dài thì ghi bảng riêng ở giai đoạn sau.
- **Không thêm giới hạn tốc độ** cho các route quản trị có băm argon2id (tạo tài khoản, đặt lại mật khẩu) và cho tải logo: chỉ người đã đăng nhập với vai trò Quản lý trở lên gọi được chúng, và mức rủi ro ở quy mô demo là thấp. Giới hạn đăng nhập của U1 (NFR6.5) vẫn bảo vệ đường vào.

## Ghi chú cho NFR Design

- Giới hạn thân theo route nằm ở ApiLayer của U1; NFR Design quyết định cách tách giới hạn toàn máy chủ (nâng lên để đón được file 2 MB) khỏi kiểm 64 KB theo từng route.
- Heartbeat SSE cần đọc lại vai trò và trạng thái mỗi 15 giây cho mỗi kết nối; ở NFR8 (60 kết nối) chi phí này nhỏ, nhưng NFR Design cần chốt chỗ đọc để không phát sinh một truy vấn cho mỗi kết nối nếu dùng chung được.
