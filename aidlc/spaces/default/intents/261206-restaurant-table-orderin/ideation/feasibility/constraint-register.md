# Danh sách ràng buộc

Căn cứ: [mục tiêu MVP](../intent-capture/intent-statement.md), yêu cầu khởi đầu và [câu trả lời về tính khả thi](./feasibility-questions.md).

| ID | Ràng buộc | Trạng thái | Ảnh hưởng |
|---|---|---|---|
| C-01 | Một quán, hai phiên 1-A và 1-B trên cùng bàn vật lý. | Đã xác nhận | Kiểm tra đơn, quyền và checkout riêng cho từng phiên. |
| C-02 | Nghiệm thu trình duyệt trên điện thoại và tablet ngang. Các thiết bị khách và nhân viên cần truy cập được URL HTTPS từ mạng dùng tại quán. | Đã xác nhận | Cần kiểm tra địa chỉ, chứng chỉ và luồng bếp trên thiết bị thực trước buổi thử. Nơi chạy demo cần chọn ở bước thiết kế. |
| C-03 | Ca thử chạy độc lập với màn hình bếp trên web, dùng dữ liệu và tài khoản mẫu. Khách vào bằng QR mà không cần cung cấp thông tin cá nhân. | Đã xác nhận | Không cần kết nối POS hoặc nhà cung cấp SSO để nghiệm thu ca này. Checkout kết thúc phiên và thu hồi quyền đặt món. |
| C-04 | TypeScript monorepo, ElysiaJS, TanStack Start, SQLite, Drizzle ORM, shadcn/ui và SSE theo yêu cầu dự án. | Đã nêu | Bun workspaces là đề xuất cho monorepo. Phiên bản và runtime web còn cần kiểm tra. |
| C-05 | Quản lý chỉnh được tên, logo và thông tin hiển thị cơ bản trong demo. AI tư vấn và cấu hình quán còn lại nằm trong backlog. | Đã xác nhận | Làm rõ trường thông tin và giới hạn dữ liệu nhận diện khi chốt yêu cầu. Dùng Google ADK cho phần AI. |
| C-06 | Nền repo, môi trường local và kiểm tra dùng được cho CI được chuẩn bị song song với làm rõ nghiệp vụ. | Đã nêu | Chuẩn bị lệnh độc lập với nhà cung cấp CI. Cần có nền tảng và repo đích trước khi xác nhận chạy CI. |
| C-07 | Thứ tự theo phụ thuộc và các điểm review. Chưa ấn định mốc hoặc giới hạn nguồn lực. | Đã xác nhận | Trình phạm vi, tiêu chí nghiệm thu, thiết kế và trình tự trước khi triển khai. |
