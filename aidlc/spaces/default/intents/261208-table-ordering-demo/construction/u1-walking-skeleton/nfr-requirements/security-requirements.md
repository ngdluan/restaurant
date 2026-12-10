# Yêu cầu bảo mật — U1 `u1-walking-skeleton`

Nguồn: NFR5–NFR7 trong `requirements.md`; BR1.x, BR2.x, BR3.x, BR8.5 trong `rules.md`; luồng UC1–UC10 trong `functional-spec.md`; `x-roles`, cookie và mã lỗi trong `contract-summary.md`; câu trả lời Q1 trong `nfr-requirements-questions.md`.

## Mô hình đe dọa ở mức demo

| Mối đe dọa | Ví dụ | Kiểm soát |
|---|---|---|
| Khách thao tác trên phiên không phải của mình | Sửa `sessionId` trong đường dẫn | NFR6.2 |
| Khách tiếp tục đặt món sau checkout | Giữ tab mở, bấm gửi | NFR5.1 |
| Đoán hoặc dùng lại mã QR | Thử chuỗi ngẫu nhiên, chụp QR cũ | NFR6.3 |
| Nhân viên dùng chức năng ngoài vai trò | Kitchen gọi API checkout | NFR6.1 |
| Đoán mật khẩu nhân viên | Thử nhiều mật khẩu trên S1 | NFR6.5 |
| Lộ bí mật | Khóa API trong mã, log hoặc gói giao diện | NFR7.1, NFR7.2 |
| Đánh cắp cookie | Script trên trang đọc cookie | NFR6.4 |

Ngoài phạm vi: tấn công từ chối dịch vụ, tấn công vào Cloudflare tunnel, và máy của người làm bị chiếm quyền. Bản demo chỉ dùng dữ liệu thử (project.md).

## Yêu cầu

| ID | Yêu cầu | Đo / kiểm |
|---|---|---|
| NFR5.1 | Sau checkout, 100% thao tác ghi của khách thuộc phiên trả `409 SESSION_CLOSED`: thêm giỏ, sửa giỏ, gửi đơn, hủy món New, tạo QR mời. Phép kiểm phiên mở nằm trong cùng transaction với lệnh ghi (BR3.6, BR8.5). Các phiên khác cùng bàn không bị ảnh hưởng. | Test tự động gọi từng route ghi sau checkout, kể cả gọi đồng thời với checkout |
| NFR6.1 | Mọi route không công khai kiểm xác thực và vai trò theo `x-roles` của contract ở máy chủ; thiếu xác thực trả 401, sai vai trò trả 403 (BR1.4). Vai trò đọc lại từ tài khoản ở mỗi yêu cầu (BR1.5). | Test bảng phân quyền: mỗi route × mỗi vai trò, kể cả khách |
| NFR6.2 | Route của khách chỉ có hiệu lực khi cookie `guest_device` hợp lệ, thiết bị thuộc đúng phiên trong đường dẫn, `leftAt` rỗng và phiên đang mở (BR3.6). Sai phiên trả 403. | Test với thiết bị của 1-A gọi route của 1-B |
| NFR6.3 | Mã QR có ≥ 128 bit ngẫu nhiên từ nguồn ngẫu nhiên an toàn, chỉ lưu dạng băm. Mã hết hạn sau 15 phút theo đồng hồ máy chủ, dùng được một lần, và bị vô hiệu khi phiên đóng (BR3.3, BR3.4). | Test mã hết hạn, mã đã dùng, hai thiết bị cùng dùng một mã |
| NFR6.4 | Mật khẩu băm bằng thuật toán chậm có salt (argon2id). Cookie `staff_session` và `guest_device` đặt `HttpOnly`, `Secure`, `SameSite=Lax`. Phiên đăng nhập hết hạn 12 giờ, tính theo máy chủ (BR1.2). | Xem lại mã; test cookie trên phản hồi đăng nhập |
| NFR6.5 | Sai mật khẩu 5 lần trong 1 phút với cùng tên đăng nhập thì từ chối mọi lần thử của tên đó trong 1 phút tiếp theo. Thông báo vẫn là "Wrong username or password" (BR1.1), không lộ việc bị khóa. Bộ đếm trong bộ nhớ, tối đa 10.000 mục (xóa mục quá 1 phút); khởi động lại thì xóa (Q1 A). Kẻ xấu có thể khóa tạm một tài khoản 1 phút; chấp nhận ở mức demo. | Test 6 lần sai liên tiếp, rồi đúng mật khẩu trong và sau 1 phút |
| NFR6.6 | Mọi đầu vào ở máy chủ được kiểm theo schema của contract: số lượng 1–20, ghi chú ≤ 200 ký tự, id đúng dạng (BR4.2). Vi phạm trả 400 `VALIDATION_FAILED`. Ghi chú hiển thị dạng chữ thuần, không chạy HTML. | Test giá trị biên; test ghi chú chứa thẻ `<script>` |
| NFR7.1 | `SEED_STAFF_PASSWORD` và mọi bí mật chỉ đọc từ biến môi trường qua `.env`. `.env` nằm trong `.gitignore`; chỉ commit `.env.example` không có giá trị (BR2.2, BR2.4). Bước quét của NFR7.2 cũng quét các file sắp commit. | Bước quét trong `bun run verify`; test `.env` bị git bỏ qua |
| NFR7.2 | Bí mật không có trong gói giao diện đã build và không có trong log. `bun run verify` build giao diện rồi quét thư mục build và các file đã stage tìm giá trị của các biến bí mật trong `.env`; tìm thấy thì lệnh đỏ. | Bước quét trong `bun run verify` |
| NFR6.7 | Token của `staff_session` và `guest_device` có ≥ 128 bit ngẫu nhiên, chỉ lưu dạng băm. Mật khẩu dài 8–128 ký tự; thân yêu cầu tối đa 64 KB. | Xem lại mã; test mật khẩu và thân yêu cầu quá dài |
| NFR6.8 | Phản hồi có `X-Content-Type-Options: nosniff`, `Referrer-Policy: same-origin`, `X-Frame-Options: DENY`. Thao tác ghi chỉ nhận yêu cầu cùng origin (kiểm header `Origin`), bổ sung cho `SameSite=Lax`. | Test header; test yêu cầu ghi khác origin bị 403 |
| NFR6.9 | Sau checkout, luồng SSE của thiết bị khách bị đóng và mở lại bị từ chối; khi `staff_session` hết hạn 12 giờ, luồng SSE của nhân viên bị đóng ở lần heartbeat kế tiếp. | Test mở SSE sau checkout và sau khi phiên đăng nhập hết hạn |

## Ghi chú cho NFR Design

- NFR6.5 dùng bộ đếm theo tên đăng nhập, không theo IP, vì qua tunnel mọi yêu cầu có thể mang cùng IP.
- NFR5.1 phụ thuộc vào thứ tự kiểm trong transaction; NFR Design chọn cách khóa phù hợp với SQLite (một tiến trình ghi).
