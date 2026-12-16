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
- Hồ sơ cá nhân của nhân viên (`/profile`): đổi mật khẩu của chính mình và avatar; quản lý người dùng (M9: tab Users, tab Permissions).

## Vai trò
Khách (guest, không tài khoản, vào bằng mã QR), phục vụ (waiter), bếp (kitchen), quản lý (admin: Manager, SuperAdmin). Bảng `user` còn có vai trò `Customer` cho tương lai (chưa có luồng đăng nhập khách).

## Intent `table-qr-popup-login-tab` (phân tích hiện tại; quét tập trung màn Tables/QR, đăng nhập, vào phiên; nền b64e3fa)
Yêu cầu (theo tên intent và brief): (1) ở màn "Tables" của quản lý, nút QR của bàn và hành động "Open session" nay mở QR ở một TRANG RIÊNG; muốn hiện thành popup; (2) trang chính/đăng nhập công khai muốn có thêm một tab (dự kiến liên quan lối vào của khách/mã phiên).

Hiện trạng đã kiểm (chi tiết ở architecture.md mục "Mở phiên, QR bàn, đăng nhập và vào phiên"):
- Màn "Tables" là M1 (`routes/_staff.m1.tsx`): "Open session" (quản lý/SuperAdmin) gọi `POST /sessions`, lưu liên kết QR rồi chuyển sang `/m2/$sessionId` (trang "Scan to order"); nút "QR" từng phiên cũng dẫn tới M2. "Table setup" (M7) là màn cài đặt bàn khác, không có nút QR.
- Popup QR đã có: `InviteQrDialog` (mở từ W1 "Invite QR"), cùng `InviteView`; chưa dùng ở M1.
- Trang `/` chỉ có form đăng nhập (username + mật khẩu), chưa có tab. Khách chỉ vào bằng liên kết `/join/<code>` từ QR; mã là chuỗi dài 128-bit dùng một lần, sống 15 phút; chưa có mã ngắn gõ tay.

## Intent `customer-ui-polish` (đã hiện thực ở f28231d; phân tích ở lần quét trước)
Làm đẹp giao diện đặt món của khách: thanh đầu hiện tên quán và logo (đã làm: `GuestHeader`), giỏ hàng gọn hơn, thông báo/hộp xác nhận sau "Send order" cố định theo viewport (`Dialog` nay `fixed`), thẻ món đã đặt và nút hủy "x". Không i18n; chuỗi UI tiếng Anh cứng.

## Intent `admin-page-layout` (quét trước, 2026-12-16; nay là phần shallow)
Thống nhất thiết kế bốn màn quản trị Menu (M4), Ingredients (M6), Table setup (M7) và Users (M9): form thêm bàn của Table setup chỉ hiện khi bấm "Add table"; tab + tìm kiếm + nút Add cùng một hàng. Trên cây làm việc M7 đã có `formOpen` và nút `m7-add` qua `toolbarExtra` (xem architecture.md).

## Intent `profile-account-redesign` (quét trước, 2026-12-15; một phần đã thành hiện thực trên cây làm việc)
Profile nhân viên hiện đại hơn và có email; màn Users nhất quán với màn admin khác (nút "Add account" mở form, form có email); về sau chỉ chính người dùng đổi mật khẩu của mình. `AccountsView` có `formOpen` + nút `a1-add`, cột Email, sửa tên và email nội tuyến, không còn hàng đặt lại mật khẩu của admin (phần server và hồ sơ không quét lại).

## Intent `user-management-permissi` (đã hiện thực trên cây làm việc)
Thay "Kitchen access" bằng Quản lý người dùng đầy đủ (ma trận vai trò x quyền, M9 tab Permissions; view `permissions-matrix-view.tsx`), thêm Profile (đổi mật khẩu, avatar), menu trên cùng là menu avatar, DB sẵn sàng cho SSO (`user`, `user_identity`), khách và nhân viên là cùng một thực thể `user` khác vai trò.

## Intent `ingredient-category-form` (đã xử lý, commit e2df308)
Quản lý thêm/sửa danh mục ở M4 và nguyên liệu ở M6; form hai cột (ảnh trái, trường phải), placeholder ảnh là nút mở Drawer ảnh, form danh mục có tiêu đề.

## Intent `category-edit-form` (đã xử lý, commit 6d39eef)
Lỗi form danh mục bị xoá trắng khi chọn ảnh Pixabay đã sửa: `submitPixabaySearch` chặn nổi bọt submit từ Drawer (Portal) lên form danh mục; tab mặc định của M4 là Dishes; form danh mục và nguyên liệu chỉ mở sau "Add category"/"Add ingredient" hoặc icon sửa, đóng sau lưu/Cancel.

## Intent `dish-edit-redesign` (đã triển khai, commit bda241b)
Quản lý sửa món ở M5 (`/m5`, `/m5/$dishId`): nửa trên hai cột (carousel nhiều ảnh kèm ô "Upload image" + form thông tin cơ bản), nửa dưới lưới thẻ nguyên liệu, danh mục giàu hơn (tên, mô tả, ảnh, AI fill), MỌI nơi tải ảnh dùng chung một Drawer (nhiều tệp + Pixabay).

## Bối cảnh các intent trước (rút gọn)
- `dev-prod-modes`: dev hot reload, build áp migration, `bun run start` (commit 91becea); xem architecture.md mục "Chế độ chạy".
- `kitchen-kanban-redesign`, `kitchen-card-icons`: Bảng bếp (K1) có cột New, Cooking, Ready, Served today, Rejected today; thẻ món có nút icon (commit be777b1).
- `qr-localhost-link`: liên kết QR là cửa vào duy nhất của khách; trỏ localhost thì điện thoại không mở được.
- `common-data-table`: bảng dữ liệu dùng chung (tìm kiếm, lọc, sắp xếp, phân trang) cho A1, M4, M6, M7.
- `action-icon-buttons`: nút hành động bảng là nút icon `lucide-react` (`IconButton`, `ACTION_ICONS` trong `@app/ui`), giữ aria-label, title, mục tiêu chạm 44 px (NFR9.1).
