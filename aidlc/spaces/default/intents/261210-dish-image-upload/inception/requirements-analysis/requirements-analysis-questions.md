# Requirements Analysis — Câu hỏi làm rõ

Bối cảnh: form món ăn (M5) đã cho chọn ảnh và server đã lưu ảnh gốc ở thư mục uploads, nhưng ảnh chưa được resize và card món ở trang đặt món (C1) chỉ hiện thumbnail 64px bên trái.

## Q1. [Thiết kế] Bố cục card món ở trang đặt món

Card món hiện là một hàng ngang (thumbnail nhỏ, chữ, nút Add). Bạn muốn card mới trông thế nào?

- A. Card dọc: ảnh cover tỉ lệ 4:3 ở trên cùng, tên + mô tả + giá + nút Add bên dưới; danh sách là lưới 2 cột trên điện thoại (khuyến nghị, giống các app đặt món chuyên nghiệp)
- B. Card dọc, một cột trên điện thoại: ảnh cover rộng 16:9, thông tin bên dưới
- C. Giữ card ngang nhưng ảnh cover lớn hơn (khoảng 112px) bên trái
- X. Other (please specify)

[Answer]: A

## Q2. [Kỹ thuật] Các phiên bản ảnh responsive khi upload

Khi upload, server dùng Bun Image tạo nhiều kích thước từ ảnh gốc để trình duyệt chọn qua `srcset`. Bạn muốn tạo những gì?

- A. WebP ở 3 chiều rộng (400, 800, 1200 px), chỉ giữ các bản này, không giữ ảnh gốc (khuyến nghị: nhẹ, đủ cho card và trang chi tiết)
- B. WebP 3 chiều rộng như A, và giữ thêm ảnh gốc
- C. WebP 2 chiều rộng (400, 800 px), chỉ giữ các bản này
- X. Other (please specify)

[Answer]: A

## Q3. [Sản phẩm] Món đã có ảnh cũ và món chưa có ảnh

Các món hiện có đã lưu một ảnh gốc duy nhất. Món chưa có ảnh hiện hiện chữ cái đầu của tên.

- A. Ảnh cũ vẫn hiển thị bình thường (không có srcset), ảnh mới upload mới được resize; món chưa có ảnh hiện khối placeholder cùng tỉ lệ với card, có chữ cái đầu (khuyến nghị: không cần migrate dữ liệu)
- B. Khi server khởi động, tự resize lại mọi ảnh cũ thành các phiên bản mới; món chưa có ảnh hiện placeholder như A
- X. Other (please specify)

[Answer]: A
