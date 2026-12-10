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

## Intent `dish-edit-redesign` (phân tích hiện tại)
Quản lý (admin) sửa món ở màn M5 (`/m5`, `/m5/$dishId`). Hiện màn là form một cột với đúng MỘT ảnh (chọn tệp), nguyên liệu là hộp kiểm, danh mục chỉ có tên. Intent thiết kế lại: nửa trên hai cột (carousel nhiều ảnh món kèm ô "Upload image" + form thông tin cơ bản), nửa dưới lưới thẻ nguyên liệu (ảnh, tồn kho mới, định lượng dùng cho món), danh mục giàu hơn (tên, mô tả, ảnh, AI fill), và MỌI nơi tải ảnh dùng chung một Drawer (nhiều tệp + tìm ảnh Pixabay, lưu vào kho hiện tại và resize bằng Bun). Chi tiết hiện trạng: architecture.md, component-inventory.md, api-documentation.md.

## Bối cảnh các intent trước (rút gọn)
- `dev-prod-modes`: dev hot reload, build áp migration, `bun run start` (commit 91becea); xem architecture.md mục "Chế độ chạy".
- `kitchen-kanban-redesign`, `kitchen-card-icons`: Bảng bếp (K1) có cột New, Cooking, Ready, Served today, Rejected today; thẻ món có nút icon (commit be777b1); chỉ Kitchen thao tác.
- `qr-localhost-link`: liên kết QR là cửa vào duy nhất của khách; trỏ localhost thì điện thoại không mở được.
- `common-data-table`: bảng dữ liệu dùng chung (tìm kiếm, lọc, sắp xếp, phân trang) cho A1, M4, M6, M7 (chưa commit).
- `action-icon-buttons`: chuẩn hoá nút hành động bảng thành nút icon `lucide-react` (`IconButton`, `ACTION_ICONS` trong `@app/ui`, chưa commit), giữ aria-label, title, mục tiêu chạm 44 px (NFR9.1).
