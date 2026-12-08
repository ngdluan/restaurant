# Câu hỏi về tính khả thi của MVP đặt món tại bàn

## Q1. [Vận hành quán] Mạng chạy thử tại quán

Điện thoại và tablet của khách cùng máy của quản lý, phục vụ và bếp cần truy cập được bản demo. Quán có điều kiện mạng nào cho ca chạy thử?

- A. Có thể dùng một Wi-Fi chạy thử chung và cho các thiết bị truy cập máy chạy demo qua mạng đó.
- B. Thiết bị khách dùng Wi-Fi tách biệt hoặc mạng di động. Cần một địa chỉ HTTPS truy cập được từ các mạng đó.
- C. Chưa biết chính sách Wi-Fi hoặc thiết bị sẽ truy cập từ đâu.
- X. Other (please specify)

[Answer]: B

## Q2. [Vận hành quán] Phụ thuộc vào hệ thống sẵn có

Ca chạy thử có cần kết nối một hệ thống đang vận hành ở quán để mở phiên, nhận đơn ở bếp hoặc checkout không?

- A. Chạy độc lập với dữ liệu mẫu và màn hình bếp trong web. Checkout đóng phiên và thu hồi quyền đặt món.
- B. Cần một kết nối sẵn có để chạy thử. Ghi tên hệ thống và thao tác cần kết nối trong câu trả lời.
- C. Chưa xác định có kết nối bắt buộc hay không.
- X. Other (please specify)

[Answer]: A

## Q3. [Chủ sản phẩm] Dữ liệu trong ca chạy thử

Dữ liệu khách và đơn trong ca chạy thử cần đạt mức nào? Điều này ảnh hưởng đến cách chuẩn bị dữ liệu và quyền truy cập.

- A. Dùng món và đơn mẫu, tài khoản nhân viên thử, khách vào bằng QR mà không cần cung cấp thông tin cá nhân.
- B. Cần dữ liệu thật hoặc có yêu cầu nội bộ về dữ liệu, nơi lưu hay thời gian lưu. Ghi rõ yêu cầu trong câu trả lời.
- C. Chưa chốt bộ dữ liệu hoặc quy định áp dụng cho ca chạy thử.
- X. Other (please specify)

[Answer]: A

## Q4. [Phát triển] Nơi kiểm tra CI

Thư mục hiện chưa có repo Git và chưa có cấu hình CI. Bạn muốn thiết kế bước kiểm tra tự động để chạy ở đâu?

- A. Dự kiến GitHub Actions. Chuẩn bị các lệnh kiểm tra chạy được local và cấu hình pipeline để dùng khi có repo GitHub.
- B. Dùng nền tảng CI của bạn. Ghi tên nền tảng hoặc tên repo đích để lập kế hoạch.
- C. Chưa chốt nơi chạy CI. Chuẩn bị các lệnh kiểm tra chạy được local để đưa lên CI khi đã chọn.
- X. Other (please specify)

[Answer]: C

## Q5. [Chủ sản phẩm] Mốc chạy thử và giới hạn nguồn lực

Có ngày chạy thử, thời gian nhóm có thể dành, giới hạn chi phí hoặc đợt đóng băng thay đổi nào ảnh hưởng đến thứ tự chuẩn bị repo và chạy demo không?

- A. Chưa có mốc hoặc giới hạn cố định. Lập thứ tự theo phụ thuộc và các điểm review.
- B. Có mốc hoặc giới hạn cụ thể. Ghi ngày và những ràng buộc cần tính đến trong câu trả lời.
- X. Other (please specify)

[Answer]: A

## Consolidated Summary Confirmation

- Ca chạy thử tại quán cần địa chỉ HTTPS mà điện thoại, tablet và máy nhân viên có thể truy cập qua các mạng đang dùng.
- Demo chạy độc lập với màn hình bếp trên web. Checkout kết thúc từng phiên và thu hồi quyền đặt món của phiên đó.
- Dùng món, đơn và tài khoản nhân viên thử. Khách vào bằng QR mà không cần cung cấp thông tin cá nhân.
- Nền tảng CI chưa chốt. Chuẩn bị các lệnh kiểm tra chạy được local để đưa lên nền tảng khi đã chọn.
- Chưa có mốc hoặc giới hạn cố định. Xếp công việc theo phụ thuộc và các điểm review đã thống nhất.

Các quyết định trên đã đúng để tôi viết đánh giá tính khả thi chưa?

- Looks correct
- Request changes

[Answer]: Looks correct
