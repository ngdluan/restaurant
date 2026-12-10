# Câu hỏi làm rõ yêu cầu — common-data-table

Bối cảnh: mọi màn hình danh sách hiện là chồng thẻ `Card`, chưa có tìm kiếm, sắp xếp, lọc hay phân trang. Bốn file bảng chung bạn đưa vào (`data-table.tsx`, `data-table-search.tsx`, `data-table-filters.tsx`, `pagination.tsx`) chưa biên dịch được vì thiếu các file nó import và thiếu thư viện `@tanstack/react-table`. Màn hình Bếp (K1) nằm ngoài phạm vi.

## Q1. [Sản phẩm] Màn hình nào dùng bảng chung?
Các màn nhân viên: tài khoản (A1), bàn và phiên đang mở (M1), thực đơn và danh mục (M4), nguyên liệu (M6), quản lý bàn (M7), phiên và món sẵn sàng của phục vụ (W1), mục checkout (M3). Màn của khách (thực đơn C1, giỏ C3, đơn đã đặt C4) dùng điện thoại nên bảng nhiều cột khó dùng.

- A. Chỉ các màn nhân viên (A1, M1, M4, M6, M7, W1, M3); màn khách (C1, C3, C4) giữ dạng thẻ nhưng làm mới giao diện nhẹ
- B. Tất cả màn danh sách kể cả màn khách (trên điện thoại bảng thu gọn thành dạng thẻ/danh sách)
- C. Chỉ A1, M4, M6, M7 (các màn quản trị thuần danh sách); M1, W1, M3 giữ bố cục hiện tại
- X. Other (please specify)

[Answer]: C

## Q2. [Kỹ thuật] Thêm thư viện và dùng cách xử lý dữ liệu nào?
Bảng chung cần `@tanstack/react-table` (chưa có trong dự án). Dữ liệu hiện tải một lần về trình duyệt, nên tìm, lọc, sắp xếp và phân trang chạy phía trình duyệt, không cần đổi API.

- A. Đồng ý thêm `@tanstack/react-table`, xử lý phía trình duyệt, không đổi API
- B. Không thêm thư viện; tự viết bảng nhẹ (sắp xếp, lọc, phân trang) không phụ thuộc ngoài
- X. Other (please specify)

[Answer]: A

## Q3. [Thiết kế] "Giao diện hiện đại" làm đến đâu?
- A. Chỉ phần danh sách: bảng, thanh tìm kiếm, bộ lọc, phân trang, trạng thái rỗng/đang tải, và bố cục trang quanh nó
- B. Như A, cộng làm mới khung ứng dụng nhân viên (thanh điều hướng, tiêu đề trang, khoảng cách, màu theo `theme.css`) cho nhất quán
- X. Other (please specify)

[Answer]: A
