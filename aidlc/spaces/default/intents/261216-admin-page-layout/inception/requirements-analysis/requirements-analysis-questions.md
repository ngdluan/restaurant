# Requirements Analysis Questions

Conversation language: Vietnamese. Depth: Minimal.

## Q1. [Thiết kế] Thứ tự trong hàng công cụ trên cùng
Trên Menu, Ingredients, Table setup và Users, tab, ô search (kèm filter) và nút Add sẽ nằm chung một hàng `flex`. Sắp xếp trong hàng đó thế nào?

A. Tab ở trái, search + filter ở giữa (co giãn), nút Add ở phải (Recommended)
B. Search + filter ở trái, tab ở giữa, nút Add ở phải
C. Tab và nút Add ở hai đầu, search + filter nằm dòng riêng bên dưới
X. Other (please specify)

[Answer]: A

## Q2. [Thiết kế] Độ rộng nội dung giữa các màn
Hiện tại Ingredients và Table setup rộng `max-w-4xl`, Users `max-w-5xl`, Menu `max-w-6xl`. Hàng công cụ gộp một dòng sẽ trông lệch nếu độ rộng khác nhau. Xử lý thế nào?

A. Thống nhất cả bốn màn về cùng một độ rộng (`max-w-6xl`) (Recommended)
B. Giữ nguyên độ rộng từng màn
X. Other (please specify)

[Answer]: A

## Assumptions & Open Questions

- [assumption] Màn không có tab (Ingredients, Table setup) thì hàng công cụ chỉ gồm search + filter bên trái và nút Add bên phải. Tab Categories của Menu không có search nên hàng chỉ gồm tab và nút Add.
- [assumption] Trên màn hẹp, hàng công cụ xuống dòng (`flex-wrap`) thay vì tràn ngang.
- [assumption] Form Table setup hoạt động như Ingredients: nút Add mở form, Cancel hoặc lưu thành công thì đóng form, bấm icon sửa mở form với dữ liệu của hàng.
- [assumption] Giữ nguyên các `data-testid` hiện có (`m4-add-category`, `m4-add-dish`, `m6-add`, `a1-add`, `m7-*`); thêm `m7-add` cho nút Add của Table setup.

## Assumption Confirmation

A. Accept assumptions
B. Convert to follow-up questions

[Answer]: A
