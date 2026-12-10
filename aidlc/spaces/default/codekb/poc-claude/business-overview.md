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

## Intent `category-edit-form` (phân tích hiện tại)
Quản lý (admin) dùng màn thực đơn M4 (`/m4`) để quản lý danh mục và món. Lỗi đang điều tra: sửa một danh mục có sẵn nạp dữ liệu vào form, bấm "Add image" rồi chọn ảnh từ Pixabay thì mọi trường của form bị xoá trắng (nguyên nhân gốc được ghi ở architecture.md và code-quality-assessment.md: submit của form tìm Pixabay lồng trong Drawer nổi bọt qua Portal lên form danh mục). Hành vi mong muốn: thêm/sửa ảnh danh mục chạy đúng; tab chính của M4 là Dishes (mặc định) thay vì Categories; form danh mục không tự mở, chỉ hiện sau khi bấm "Add category" hoặc icon sửa, và đóng sau khi thêm/lưu.

## Intent `dish-edit-redesign` (đã triển khai, commit bda241b)
Quản lý sửa món ở màn M5 (`/m5`, `/m5/$dishId`). Lúc phân tích, màn là form một cột với đúng MỘT ảnh, nguyên liệu là hộp kiểm, danh mục chỉ có tên. Intent thiết kế lại: nửa trên hai cột (carousel nhiều ảnh món kèm ô "Upload image" + form thông tin cơ bản), nửa dưới lưới thẻ nguyên liệu (ảnh, tồn kho mới, định lượng dùng cho món), danh mục giàu hơn (tên, mô tả, ảnh, AI fill), và MỌI nơi tải ảnh dùng chung một Drawer (nhiều tệp + tìm ảnh Pixabay, lưu vào kho hiện tại và resize bằng Bun). Nay form danh mục và nguyên liệu đã dùng `ImageField` + Drawer dùng chung (xem component-inventory.md).

## Bối cảnh các intent trước (rút gọn)
- `dev-prod-modes`: dev hot reload, build áp migration, `bun run start` (commit 91becea); xem architecture.md mục "Chế độ chạy".
- `kitchen-kanban-redesign`, `kitchen-card-icons`: Bảng bếp (K1) có cột New, Cooking, Ready, Served today, Rejected today; thẻ món có nút icon (commit be777b1); chỉ Kitchen thao tác.
- `qr-localhost-link`: liên kết QR là cửa vào duy nhất của khách; trỏ localhost thì điện thoại không mở được.
- `common-data-table`: bảng dữ liệu dùng chung (tìm kiếm, lọc, sắp xếp, phân trang) cho A1, M4, M6, M7 (chưa commit).
- `action-icon-buttons`: chuẩn hoá nút hành động bảng thành nút icon `lucide-react` (`IconButton`, `ACTION_ICONS` trong `@app/ui`, chưa commit), giữ aria-label, title, mục tiêu chạm 44 px (NFR9.1).
