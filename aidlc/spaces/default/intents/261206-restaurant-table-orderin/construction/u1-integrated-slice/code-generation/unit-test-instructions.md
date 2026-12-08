# Hướng dẫn test U1

## Phương pháp

Test-after theo Testing Contract: triển khai từng lớp dữ liệu, repository, nghiệp vụ, API và frontend rồi viết và chạy test lớp đó. Bootstrap runner trước test đầu tiên. Standard: 5–8 ca mỗi thành phần cùng test tích hợp các ranh giới chính; bổ sung kiểm thử trình duyệt luồng U1.

## Thiết lập và lệnh

Cấu hình Vitest và Playwright trong workspace; tạo script `test:u1` chỉ chạy các tệp test U1 theo đường dẫn được xác định trong script, không quét các Unit khác. Chạy từ gốc workspace:

```sh
bun run test:u1
```

Script này là lệnh test Unit, được tạo trong bước nền và phải chạy được trước test đầu tiên. Test trình duyệt U1 được bao gồm khi đã có ứng dụng và trình duyệt kiểm thử; trong các bước lớp trước đó chạy từng tệp U1 bằng lệnh con tương ứng được định nghĩa trong script. Xác định lệnh kiểm chứng xuyên suốt riêng trước khi thực thi kiểm chứng.

## Dữ liệu và coverage

Dùng SQLite tạm độc lập mỗi test, đồng hồ kiểm soát cho hạn QR, tài khoản/secret giả cấp qua môi trường test. Mock đồng hồ và lỗi mạng có chủ đích; tích hợp dùng SQLite thật và SSE thật. Kiểm tra quyền, QR hết hạn, gửi lặp, rollback, sai phiên, SSE ngắt và đồng bộ lại. Đo tối thiểu 80% độ phủ dòng trên phạm vi mã đã xác định, không hạ ngưỡng; Build and Test xác nhận ngưỡng toàn dự án trên toàn bộ suite, không suy diễn từ một Unit.
