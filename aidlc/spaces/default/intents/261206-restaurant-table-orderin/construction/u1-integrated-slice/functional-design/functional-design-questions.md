# Thiết kế chức năng U1

Các quyết định về phạm vi và nghiệp vụ đã được thống nhất trong yêu cầu, bản đồ phần việc và hợp đồng kết nối. U1 là lát cắt một phiên; các chức năng mở rộng của U2–U5 tiếp tục theo kế hoạch đã duyệt.

## Consolidated Summary Confirmation

- Quản lý dùng tài khoản mẫu mở một phiên cho bàn mẫu; nhân viên được phép tạo QR có hạn 30 phút cho phiên đó. Khách đổi QR hợp lệ lấy quyền của phiên và không cần cung cấp thông tin cá nhân.
- Khách xem menu mẫu, chọn món và xác nhận đơn; API kiểm tra quyền, tình trạng phiên và món, lưu đơn vào SQLite trước khi báo thành công. Mã chống gửi trùng cho phép kiểm tra và thử lại mà không tạo thêm đơn.
- Bếp đăng nhập bằng tài khoản mẫu, nhận thông báo qua SSE và đọc lại danh sách đơn đã lưu để khôi phục khi kết nối gián đoạn. Chỉ người có quyền xem được dữ liệu tương ứng.
- Hai phiên trên cùng bàn, đặt hộ, cập nhật trạng thái từng suất và checkout đầy đủ được hoàn thiện trong U2–U4; U1 không được xem là đã đáp ứng các tiêu chí đó.
- Chạy local với dữ liệu mẫu, hai app web/API và các lệnh kiểm tra nền. HTTPS, tên miền và AI vẫn theo backlog đã duyệt.

Các quyết định trên đã đúng để tôi thiết kế lát cắt U1 chưa?

- Looks correct
- Request changes

[Answer]: Looks correct
