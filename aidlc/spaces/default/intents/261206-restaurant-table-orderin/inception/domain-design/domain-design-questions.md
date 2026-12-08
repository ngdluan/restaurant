# Câu hỏi thiết kế nghiệp vụ

## Q1. [Vận hành quán] Phạm vi lựa chọn xử lý món khi checkout

Khi một phiên có nhiều món chưa phục vụ, nhân viên chọn chờ, mang về hay dừng chế biến theo phạm vi nào?

- A. Chọn riêng cho từng món chưa phục vụ trong phiên.
- B. Chọn một phương án áp dụng cho tất cả món chưa phục vụ trong phiên.
- X. Other (please specify)

[Answer]: A

## Q2. [Vận hành quán] Thời điểm hoàn tất checkout

Khi khách chọn chờ nhận món chưa phục vụ, lúc nào nhân viên được duyệt hoàn tất checkout?

- A. Chờ đến khi tất cả món chọn chờ được đánh dấu đã phục vụ, sau đó nhân viên duyệt.
- B. Nhân viên có thể duyệt ngay sau khi xác nhận khách sẽ chờ. Bếp tiếp tục xử lý món sau checkout.
- X. Other (please specify)

[Answer]: B

## Q3. [Vận hành quán] Dừng chế biến và tiền món

Khi khách chọn dừng chế biến một món chưa phục vụ, nhân viên cần điều chỉnh tổng của phiên như thế nào trong demo?

- A. Hủy món đó khỏi tổng phải thu, lưu dấu việc hủy và báo bếp. Món đã phục vụ không bị thay đổi.
- B. Nhân viên tự quyết định có tính tiền món đó khi điều chỉnh đơn, và lưu lý do.
- X. Other (please specify)

[Answer]: A

## Consolidated Summary Confirmation

- Nhân viên chọn chờ, mang về hoặc dừng chế biến riêng cho từng món chưa phục vụ trong phiên.
- Với món khách chọn chờ, nhân viên có thể duyệt checkout ngay sau khi xác nhận. Bếp tiếp tục xử lý sau checkout.
- Món chọn dừng chế biến được hủy khỏi tổng phải thu, lưu dấu việc hủy và báo bếp. Món đã phục vụ giữ nguyên.
- Thiết kế xác định quyền truy cập và phiên riêng, đơn và trạng thái theo từng món, cùng thông báo và phục hồi dữ liệu sau mất kết nối.

Các quyết định trên đã đúng để tôi viết thiết kế nghiệp vụ chưa?

- Looks correct
- Request changes

[Answer]: Looks correct
