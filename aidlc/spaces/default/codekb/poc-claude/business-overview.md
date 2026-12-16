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

## Intent `customer-ui-polish` (phân tích hiện tại; quét tập trung màn khách `apps/web/src/{components,routes,lib}`, nền d201fe6)
Yêu cầu: làm đẹp giao diện đặt món của khách: (1) thanh đầu hiện tên quán (và logo nếu có) thay vì chữ cố định "Table ordering"; (2) giỏ hàng gọn hơn: thẻ dòng giỏ, nút +/-, ô ghi chú, giá, nút xóa, nút "Send order"; (3) thông báo/hộp xác nhận sau "Send order" luôn thấy được, không nằm ở đầu trang rồi trôi đi khi cuộn; (4) danh sách món đã đặt: thẻ món và nút hủy "x".

Hiện trạng đã kiểm (chi tiết ở architecture.md mục "Màn khách"):
- Header khách ở `routes/_guest.tsx` dòng 57 ghi cứng "Table Ordering" kèm nhãn bàn; tên quán/logo chưa dùng, dù `GET /shop` và `useShop()` có sẵn và màn nhân viên đã dùng.
- Dòng giỏ có tên, giá, người thêm, nút -/số lượng/+, ô ghi chú và nút Remove; hộp xác nhận gửi là `<dialog open>` không modal nên nằm trong luồng trang.
- "Order sent" là `Banner` ở đầu màn C4, không cố định.
- Không có i18n; chuỗi UI tiếng Anh cứng.

## Intent `admin-page-layout` (quét trước, 2026-12-16; nay là phần shallow)
Yêu cầu: thống nhất thiết kế bốn màn quản trị Menu (M4), Ingredients (M6), Table setup (M7) và Users (M9): (1) form thêm bàn của Table setup ẩn và chỉ hiện khi bấm "Add table"; (2) trên cả bốn màn, tab + ô tìm kiếm + nút Add nằm trên MỘT hàng flex ở đầu trang. Hiện trạng lúc đó: M6, M9/A1 và danh mục M4 đã dùng "nút Add mở form"; M7 là màn duy nhất còn form luôn hiện; ba thành phần (tab, tìm kiếm/lọc, nút Add) do ba nơi dựng (chi tiết ở architecture.md mục "Bố cục thanh công cụ các màn admin").

## Intent `profile-account-redesign` (quét trước, 2026-12-15; một phần đã thành hiện thực trên cây làm việc)
Yêu cầu: Profile nhân viên hiện đại hơn và có email; màn Users nhất quán với màn admin khác (nút "Add account" mở form, form có email); về sau chỉ chính người dùng đổi mật khẩu của mình. Cập nhật đã thấy trên cây làm việc: `AccountsView` nay có cờ `formOpen` + nút `a1-add`, `AddForm` có `email`, cột Email, sửa tên và email nội tuyến, và KHÔNG còn hàng đặt lại mật khẩu của admin (các phần phía server và hồ sơ của intent đó không quét lại; xem api-documentation.md và code-quality-assessment.md để biết phần còn lại là shallow).

## Intent `user-management-permissi` (đã hiện thực trên cây làm việc, chưa commit)
Thay "Kitchen access" bằng Quản lý người dùng đầy đủ (ma trận vai trò x quyền, M9 tab Permissions; view nay là `permissions-matrix-view.tsx`), thêm Profile (đổi mật khẩu, avatar), menu trên cùng là menu avatar, DB sẵn sàng cho SSO (`user`, `user_identity`), khách và nhân viên là cùng một thực thể `user` khác vai trò.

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
