# Câu hỏi làm rõ yêu cầu — Form Ingredient / Category

## Q1. [Sản phẩm] "Thiếu title" của Category nghĩa là gì?
Hiện Category chỉ có `name` và `description` (không có `title`); ô tên đang gắn nhãn "Rename category" / "New category".

A. Đổi nhãn ô Name thành "Title" (không đổi DB, không migration)
B. Thêm cột `title` thật vào DB (cần migration, sao lưu SQLite, đổi contracts/core/API/test)
C. Nhãn ô nhập tên rõ ràng hơn: thêm tiêu đề form ("Add category" / "Edit category") phía trên form
X. Other (please specify)

[Answer]: C

## Q2. [Thiết kế] Tỉ lệ hai cột
Cột trái (ảnh) nhỏ hơn cột phải (thông tin); màn hình nhỏ thì xếp chồng.

A. Trái ~12rem cố định, phải chiếm phần còn lại
B. Tỉ lệ 1:2
C. Tỉ lệ 1:3
X. Other (please specify)

[Answer]: C

## Q3. [Thiết kế] Khi đã có ảnh thì điều khiển ảnh hiển thị ra sao?
Khi chưa có ảnh: chỉ hiện placeholder bấm được (không còn nút "Add image" riêng).

A. Hiện ảnh; bấm vào ảnh để đổi, kèm nút "Remove image" nhỏ bên dưới
B. Hiện ảnh kèm hai nút "Change image" và "Remove image" như hiện tại
X. Other (please specify)

[Answer]: B, nhưng do đổi layout nên ảnh hiển thị ở trên, các nút để phía dưới ảnh và dùng icon cho nút; có thể xem xét đặt nút ngay trên ảnh (absolute, hiện khi hover với opacity).
