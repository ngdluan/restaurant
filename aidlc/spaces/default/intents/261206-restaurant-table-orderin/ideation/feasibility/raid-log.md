# Nhật ký rủi ro, giả định, vấn đề và phụ thuộc

Phạm vi tham chiếu: [mục tiêu MVP](../intent-capture/intent-statement.md) và [câu trả lời về tính khả thi](./feasibility-questions.md). Mức rủi ro dưới đây dùng để xếp thứ tự kiểm tra, chưa phải kết quả đo.

| ID | Loại | Nội dung | Cách xử lý hoặc kiểm chứng | Vai trò phụ trách dự kiến |
|---|---|---|---|---|
| R-01 | Rủi ro cao | Wi-Fi khách, mạng di động hoặc cấu hình trung gian có thể chặn HTTPS hay giữ lại sự kiện SSE. | Thử từ hai loại mạng dự kiến dùng, kiểm tra chứng chỉ, sự kiện đến lúc đang kết nối và dữ liệu sau khi kết nối lại. | Kỹ thuật và vận hành quán |
| R-02 | Rủi ro cao | Quyền khách có thể còn hiệu lực sau khi QR hết hạn hoặc sau checkout nếu thiết kế gộp các vòng đời. | Chốt hiệu lực QR và quyền đã cấp, kiểm tra QR đã hết hạn trong phiên mở, thu hồi sau checkout và cách ly 1-A/1-B. | Chủ sản phẩm và kỹ thuật |
| R-03 | Rủi ro cao | Xác nhận đơn trùng với checkout hoặc gửi lại yêu cầu có thể tạo đơn trùng hay ghi vào phiên đã đóng. | Xác định thứ tự chấp nhận và thêm ca kiểm tra gửi đồng thời, gửi lại và đối chiếu đơn bếp. | Kỹ thuật |
| R-04 | Rủi ro vừa | Runtime web hoặc phụ thuộc UI có thể build được trên một máy nhưng khác hành vi khi chạy bản build. | Khóa phiên bản sau khi cài sạch, kiểm tra kiểu, test, build và chạy thử web/API trên cấu hình đích. | Kỹ thuật |
| A-01 | Giả định | Quy mô một ca ở một quán có thể chạy với một nơi ghi SQLite. | Kiểm chứng bằng thử xác nhận đồng thời và bắt kịp trạng thái sau mất kết nối. | Kỹ thuật |
| A-02 | Giả định | Các vai trò demo có dữ liệu định danh thử riêng và quyền đặt hộ được cấp rõ ràng. | Chốt ma trận quyền và kiểm tra cả người có quyền lẫn người thiếu quyền. | Chủ sản phẩm |
| I-01 | Vấn đề hiện tại | Thư mục chưa có Git, manifest ứng dụng hoặc lệnh CI. Nền tảng CI chưa chọn. | Đưa nền repo và lệnh kiểm tra local lên sớm trong kế hoạch đã duyệt. Sau đó nối các lệnh này vào CI khi có nền tảng. | Kỹ thuật |
| D-01 | Phụ thuộc | Cần URL HTTPS và quyền sử dụng các thiết bị dự kiến trong ca chạy thử. | Phối hợp với quán để chọn điểm truy cập và kiểm tra trên thiết bị thực trước buổi thử. | Vận hành quán |
| D-02 | Phụ thuộc | Cần chốt bộ dữ liệu mẫu, tài khoản nhân viên thử và quyền thao tác trên các phiên. | Chuẩn bị dữ liệu có cả 1-A và 1-B, kiểm tra đủ khách, quản lý, phục vụ và bếp. | Chủ sản phẩm và kỹ thuật |
