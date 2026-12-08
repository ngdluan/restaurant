# Thiết kế phi chức năng U1

## Consolidated Summary Confirmation

- Bản local chỉ dùng dữ liệu mẫu; xác thực nhân viên và quyền khách được kiểm tra tại API. QR có hạn 30 phút và quyền khách gắn phiên.
- Đơn và khóa chống trùng được ghi trong cùng giao dịch. Bếp nhận thông báo SSE và đồng bộ snapshot sau kết nối lại cũng như định kỳ 10 giây.
- Nhật ký có mã lỗi và mã tương quan nhưng không chứa QR, cookie hay mật khẩu. Giao diện hiển thị lỗi và trạng thái kết nối bằng chữ.
- Hai app chạy cùng nguồn truy cập local; địa chỉ QR cấu hình để thiết bị cùng mạng truy cập được. HTTPS, kiểm thử hiệu năng và mở rộng quy mô thuộc backlog.
- Sử dụng stack đã chọn và xác minh phiên bản, lệnh chạy cùng lệnh kiểm tra trước khi chốt nền.

Các quyết định trên đã đúng để tôi hoàn thiện thiết kế phi chức năng U1 chưa?

- Looks correct
- Request changes

[Answer]: Looks correct
