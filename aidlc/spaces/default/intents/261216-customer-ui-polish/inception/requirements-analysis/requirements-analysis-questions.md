# Requirements Analysis Questions

Intent: customer-ui-polish (màn hình khách đặt hàng). Phần lớn yêu cầu đã rõ từ mô tả; các câu dưới đây chỉ chốt những điểm thiết kế còn mở.

## Q1. [Thiết kế] Ô ghi chú (note) của từng món trong giỏ hiện hiển thị thế nào?

Bạn muốn ô note chỉ xuất hiện khi cần. Hiện ô này luôn nằm cùng hàng với nút −/+ nên làm chật bố cục.

- A. Một nút chữ nhỏ "Add note" dưới tên món; bấm vào mới hiện ô nhập. Nếu món đã có note thì hiện note dưới dạng chữ kèm nút "Edit" (Recommended)
- B. Một nút icon ghi chú nhỏ cạnh giá; bấm vào mới hiện ô nhập
- X. Other (please specify)

[Answer]: A, với nút nhỏ kiểu ghost cho thanh cảnh ("nút nhỏ A. để kiểu ghost nhìn cho nó thanh cảnh")

## Q2. [Thiết kế] Hộp xác nhận "Send order" nên xuất hiện thế nào để luôn thấy dù đã cuộn xuống?

Hiện hộp là `<dialog open>` không modal, nằm trong luồng trang nên trôi theo khi cuộn. Cách sửa sẽ nằm ở thành phần Dialog dùng chung, nên các hộp thoại khác (xóa dòng, hủy món, trang admin) cũng được cố định theo màn hình.

- A. Hộp giữa màn hình, nền mờ phía sau, khoá cuộn trang (Recommended)
- B. Bottom sheet trượt từ đáy màn hình lên (kiểu mobile), nền mờ phía sau
- X. Other (please specify)

[Answer]: A

## Q3. [Thiết kế] Thanh trên cùng (header) của khách hiển thị gì?

Tên quán và logo lấy từ thông tin quán đã có sẵn (cùng nguồn với màn nhân viên). Hiện header còn có nhãn bàn.

- A. Logo + tên quán bên trái, nhãn bàn nhỏ bên phải (Recommended)
- B. Chỉ logo + tên quán, không hiện nhãn bàn
- X. Other (please specify)

[Answer]: A
