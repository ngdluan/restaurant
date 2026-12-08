# Backlog ưu tiên cho ứng dụng đặt món tại bàn

Cơ sở: [mục tiêu MVP](../intent-capture/intent-statement.md), [đánh giá khả thi](../feasibility/feasibility-assessment.md), [danh sách ràng buộc](../feasibility/constraint-register.md) và [phạm vi demo](./scope-document.md).

## Bắt buộc trong bản demo

| ID | Hạng mục | Kết quả kiểm chứng | Quan hệ phụ thuộc |
|---|---|---|---|
| IB-01 | Nền dự án và kiểm tra local | Nền repo, môi trường local và bộ lệnh kiểm tra có thể tái dùng trên CI. | Chuẩn bị song song với làm rõ nghiệp vụ. Chạy CI thực tế sau khi có nền tảng. |
| IB-02 | Phiên phục vụ, vai trò và QR | Mở phiên 1-A/1-B, cấp QR có hạn và xác định quyền theo phiên. | Cùng hợp đồng về quyền với IB-03 đến IB-05. |
| IB-03 | Menu, khách đặt món và phục vụ đặt hộ | Khách và phục vụ xác nhận đơn đúng phiên. Quản lý có thể tạm ngưng đặt một món. | Dùng phiên và quyền từ IB-02. |
| IB-04 | Nhận đơn, trạng thái bếp và hiển thị cho khách | Bếp nhận và cập nhật. Khách theo dõi đơn đúng phiên. Màn hình phục hồi sau khi nối lại. | Có đơn từ IB-03 và quyền từ IB-02. |
| IB-05 | Checkout và demo hai phiên | Checkout từng phiên, kiểm tra QR hết hạn, quyền sau đóng và phiên còn mở. | Tích hợp luồng từ IB-02 đến IB-04. |
| IB-06 | Nhận diện quán | Quản lý cập nhật tên, logo và thông tin cơ bản. | Cần quyền quản lý từ IB-02. Ghép vào trải nghiệm khách trước nghiệm thu. |
| IB-07 | Chạy thử tại quán | Chạy trọn ca trên điện thoại, tablet ngang và màn hình nhân viên từ các mạng dự kiến qua HTTPS. | Cần các phần trên, sẵn sàng URL HTTPS và dữ liệu mẫu. |

Thứ tự trên thể hiện phụ thuộc nghiệp vụ. Kế hoạch triển khai chi tiết và những việc chạy song song sẽ được trình để duyệt trước khi thực hiện.

## Sau bản demo theo thứ tự ưu tiên

| Ưu tiên | ID | Hạng mục | Phạm vi giữ lại |
|---|---|---|---|
| 1 | BL-01 | Kho | Quản lý số lượng món, nguyên liệu theo định lượng và cảnh báo sắp hết. Làm rõ quy tắc tồn kho trước khi thay cách bật tắt thủ công. |
| 2 | BL-02 | Cấu hình quán mở rộng | Ngôn ngữ, thời gian không hoạt động, quảng cáo và quản lý quyền qua giao diện. Nhận diện cơ bản đã thuộc MVP. |
| 3 | BL-03 | Thiết bị tại quán | Quản lý thiết bị và ánh xạ thiết bị với bàn, phòng và phiên. Giải phóng ánh xạ khi checkout. |
| 4 | BL-04 | SSO | Tích hợp SSO và làm rõ vòng đời tài khoản khách, song song với luồng tài khoản cơ bản được mô tả trong brief. |
| 5 | BL-05 | Đặt chỗ | Khách có tài khoản đặt trước. Khi đến, nhân viên liên kết lượt đặt với bàn và phiên phục vụ phù hợp. |
| 6 | BL-06 | AI tư vấn | Dùng Google ADK cho tư vấn món dựa trên dữ liệu menu. Phần gợi ý đặt món cần khách xác nhận. Thiết kế hội thoại và giọng nói tham chiếu mẫu HTML AI. |
