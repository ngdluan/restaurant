# Requirements Analysis — Câu hỏi làm rõ (Kitchen Kanban)

Ngữ cảnh: yêu cầu của bạn đã khá rõ; chỉ hỏi những điểm quyết định cách xây. Mã hiện tại: server chỉ cho Waiter + Kitchen đổi trạng thái món, duyệt/từ chối yêu cầu huỷ chỉ Kitchen, Manager/SuperAdmin chỉ xem; chưa có nơi lưu cấu hình phân quyền (`shop_settings` chỉ là hồ sơ quán).

## Q1. [Chủ quán / Sản phẩm] Cách kiểm soát quyền thao tác trên bảng bếp trong Settings

Quyết định này quyết định kích thước phần phân quyền (bảng lưu, API, màn Settings).

A. Một công tắc "Cho phép mọi vai trò nhân viên thao tác bảng bếp" (bật = Waiter, Kitchen, Manager, SuperAdmin đều đổi được trạng thái món; tắt = như hiện tại)
B. Bảng quyền theo vai trò: mỗi vai trò (Waiter, Kitchen, Manager, SuperAdmin) có ô tích "được thao tác bảng bếp" riêng
C. Như B, và tách riêng thêm quyền "duyệt/từ chối yêu cầu huỷ món" theo vai trò
X. Other (please specify)

[Answer]: B

## Q2. [Chủ quán / Sản phẩm] Ai được đổi cài đặt phân quyền này

A. Chỉ SuperAdmin
B. SuperAdmin và Manager
X. Other (please specify)

[Answer]: B

## Q3. [Thiết kế] Món không có ảnh thì card hiển thị gì ở bên trái

A. Ảnh placeholder chung (icon món ăn) vẫn kèm badge trạng thái ở góc
B. Ô màu theo trạng thái với chữ cái đầu của tên món
X. Other (please specify)

[Answer]: A

## Q4. [Sản phẩm] Kéo thả trên bảng sau khi bỏ nhóm theo bàn

Hiện kéo thả hoạt động theo cả ticket (cả bàn) và theo từng món, kèm nút "All →". Khi bảng chỉ còn danh sách món phẳng thì ticket không còn tồn tại trên giao diện.

A. Bỏ kéo thả ticket và nút "All →"; giữ kéo thả theo từng món và nút đổi trạng thái trên card
B. Bỏ luôn kéo thả; chỉ dùng nút trên card
X. Other (please specify)

[Answer]: A
