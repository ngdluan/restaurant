# Business Overview

## Mục đích
`poc-claude` là bản demo hệ thống gọi món tại bàn cho quán ăn (table-ordering-demo). Khách quét mã QR ở bàn bằng điện thoại, vào phiên của bàn, cùng chọn món vào giỏ chung và đặt; bếp nhận món theo thời gian thực; nhân viên phục vụ thanh toán (checkout) và đóng phiên. Chạy trên máy của người làm, đưa ra HTTPS qua Cloudflare tunnel (nguồn: docs/RUNNING-AND-MANUAL-TESTING.md, docs/brief.md).

## Chức năng chính
- Đăng nhập nhân viên (phục vụ, bếp, quản lý), quản lý tài khoản, bàn, thực đơn, nguyên liệu, hồ sơ quán.
- Mở phiên bàn và sinh liên kết/QR tham gia (`/join/{code}`).
- Giỏ hàng dùng chung, đặt món, theo dõi trạng thái món, huỷ món, remake.
- Bảng bếp cập nhật qua SSE.
- Checkout: sau checkout mọi lần đặt món của phiên bị từ chối.
- Gợi ý "Most Ordered" và "Often ordered together" (thống kê), trợ lý AI (DeepSeek, Google AI Studio) cho khách và "Fill with AI" cho quản lý.

## Vai trò
Khách (guest, không tài khoản, vào bằng mã QR), phục vụ (waiter), bếp (kitchen), quản lý (admin: Manager, SuperAdmin).

## Intent `ingredient-category-form` (phân tích hiện tại)
Quản lý (admin) thêm/sửa danh mục ở M4 (`/m4`, tab Categories) và nguyên liệu ở M6 (`/m6`). Yêu cầu: (1) form danh mục cần trường "title" (hiện chỉ có Name có nhãn "New category"/"Rename category" và Description; schema/API không có `title`, xem architecture.md); (2) form Thêm nguyên liệu và Thêm danh mục chia 2 cột: cột trái hẹp là ảnh, cột phải rộng là các trường nhập; (3) khi chưa có ảnh chỉ hiện placeholder, và chính placeholder là nút mở Drawer ảnh, bỏ nút "Add image" riêng. Mẫu bố cục tham chiếu: màn sửa món M5 (hai cột trên, `DishFormView`).

## Intent `category-edit-form` (đã xử lý, commit 6d39eef)
Lỗi form danh mục bị xoá trắng khi chọn ảnh Pixabay đã sửa: `submitPixabaySearch` chặn nổi bọt submit từ Drawer (Portal) lên form danh mục; tab mặc định của M4 là Dishes; form danh mục và nguyên liệu chỉ mở sau "Add category"/"Add ingredient" hoặc icon sửa, đóng sau lưu/Cancel.

## Intent `dish-edit-redesign` (đã triển khai, commit bda241b)
Quản lý sửa món ở M5 (`/m5`, `/m5/$dishId`): nửa trên hai cột (carousel nhiều ảnh kèm ô "Upload image" + form thông tin cơ bản), nửa dưới lưới thẻ nguyên liệu, danh mục giàu hơn (tên, mô tả, ảnh, AI fill), MỌI nơi tải ảnh dùng chung một Drawer (nhiều tệp + Pixabay).

## Bối cảnh các intent trước (rút gọn)
- `dev-prod-modes`: dev hot reload, build áp migration, `bun run start` (commit 91becea); xem architecture.md mục "Chế độ chạy".
- `kitchen-kanban-redesign`, `kitchen-card-icons`: Bảng bếp (K1) có cột New, Cooking, Ready, Served today, Rejected today; thẻ món có nút icon (commit be777b1); chỉ Kitchen thao tác.
- `qr-localhost-link`: liên kết QR là cửa vào duy nhất của khách; trỏ localhost thì điện thoại không mở được.
- `common-data-table`: bảng dữ liệu dùng chung (tìm kiếm, lọc, sắp xếp, phân trang) cho A1, M4, M6, M7.
- `action-icon-buttons`: nút hành động bảng là nút icon `lucide-react` (`IconButton`, `ACTION_ICONS` trong `@app/ui`), giữ aria-label, title, mục tiêu chạm 44 px (NFR9.1).
