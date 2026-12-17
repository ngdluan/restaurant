# Business Overview

## Mục đích
`poc-claude` là bản demo hệ thống gọi món tại bàn cho quán ăn (table-ordering-demo). Khách quét mã QR ở bàn bằng điện thoại, vào phiên của bàn, cùng chọn món vào giỏ chung và đặt; bếp nhận món theo thời gian thực; nhân viên phục vụ thanh toán (checkout) và đóng phiên. Chạy trên máy của người làm, đưa ra HTTPS qua Cloudflare tunnel (nguồn: docs/RUNNING-AND-MANUAL-TESTING.md, docs/brief.md).

## Chức năng chính
- Đăng nhập nhân viên (phục vụ, bếp, quản lý), quản lý tài khoản, bàn, thực đơn, nguyên liệu, hồ sơ quán.
- Mở phiên bàn và sinh liên kết/QR/mã ngắn tham gia (`/join/{code}`; mã ngắn 6 ký tự nhập ở trang chủ).
- Giỏ hàng dùng chung, đặt món, theo dõi trạng thái món, huỷ món, remake.
- Bảng bếp cập nhật qua SSE.
- Checkout: sau checkout mọi lần đặt món của phiên bị từ chối.
- Gợi ý "Most Ordered" và "Often ordered together" (thống kê), trợ lý AI (DeepSeek, Google AI Studio) cho khách và "Fill with AI" cho quản lý.
- Hồ sơ cá nhân của nhân viên (`/profile`): đổi mật khẩu của chính mình và avatar; quản lý người dùng (M9: tab Users, tab Permissions).

## Vai trò
Khách (guest, không tài khoản, vào bằng mã QR), phục vụ (waiter), bếp (kitchen), quản lý (admin: Manager, SuperAdmin). Bảng `user` còn có vai trò `Customer` cho tương lai (chưa có luồng đăng nhập khách).

## Intent `share-popup-fit` (phân tích hiện tại; quét tập trung `Dialog`/`Drawer` và popup chia sẻ phiên của khách, nền 5300d89)
Lỗi cần sửa: trên trình duyệt điện thoại, popup "chia sẻ phiên" (mở từ tên bàn ở header trang đặt món của khách) cao hơn vùng nhìn thấy: phần trên và dưới bị cắt, nút Close không bấm được nên không đóng được popup.

Kết luận từ mã nguồn (chi tiết ở architecture.md mục "Kích thước và xếp lớp của `Dialog`"):
- Popup cao khoảng 700 px (QR 256 px, mã ngắn, liên kết, đếm ngược, nút "New code", tiêu đề, hàng Close) và `Dialog` giới hạn `max-h-[90vh]`: `vh` trên di động là viewport lớn nên `overflow-auto` không bật.
- `InviteQrDialog` được dựng bên trong `<header sticky z-10>`; `z-50` của dialog bị nhốt trong ngữ cảnh z-10 nên thanh điều hướng đáy (z-10), nút giỏ (z-10), nút trợ lý (z-20) đè lên phần đáy, nơi có Close.
- Trên cảm ứng chỉ có nút Close để đóng (không bấm nền, Escape chỉ có ở bàn phím).
- Mọi `Dialog` khác và `Drawer` (`max-h-[90vh]`) cùng lớp lỗi đơn vị nhưng chưa lộ ra vì ngắn hơn.

## Intent `guest-table-menu` (đã hiện thực ở 8a750cf; phân tích lần trước, nay shallow)
Trên thanh trên của trang đặt món của khách, tên bàn là nút mở dropdown có MỘT mục "Share this session"; chọn mục đó mở popup (QR, liên kết, mã ngắn) dùng lại `InviteQrDialog`. Khách đã có quyền tạo mã mời cho phiên của mình (`POST /sessions/{sessionId}/join-codes`, vai trò G); không đổi server. Trang `/c7` đã bị gỡ (test D của `guest-header.test.tsx`).

## Intent `table-qr-popup-login-tab` (đã hiện thực ở 11fbb9a; phân tích lần trước, nay shallow)
Quản lý mở QR bằng popup `InviteQrDialog` thay vì trang riêng M2 ở màn Tables (M1), và trang `/` có tab đăng nhập/nhập mã ngắn. Mã ngắn và `JoinCodeResult.shortCode` đã có trong code nay (kho kiến thức cũ ghi "chưa có mã ngắn" là lỗi thời).

## Intent `customer-ui-polish` (đã hiện thực ở f28231d; phân tích ở lần quét trước)
Làm đẹp giao diện đặt món của khách: thanh đầu hiện tên quán và logo (đã làm: `GuestHeader`), giỏ hàng gọn hơn, thông báo/hộp xác nhận sau "Send order" cố định theo viewport (`Dialog` nay `fixed`), thẻ món đã đặt và nút hủy "x". Không i18n; chuỗi UI tiếng Anh cứng.

## Intent `admin-page-layout` (quét trước, 2026-12-16; nay là phần shallow)
Thống nhất thiết kế bốn màn quản trị Menu (M4), Ingredients (M6), Table setup (M7) và Users (M9): form thêm bàn chỉ hiện khi bấm "Add table"; tab + tìm kiếm + nút Add cùng một hàng.

## Intent `profile-account-redesign` (quét trước, 2026-12-15; một phần đã thành hiện thực)
Profile nhân viên hiện đại hơn và có email; màn Users nhất quán với màn admin khác; về sau chỉ chính người dùng đổi mật khẩu của mình.

## Intent `user-management-permissi` (đã hiện thực)
Thay "Kitchen access" bằng Quản lý người dùng đầy đủ (ma trận vai trò x quyền, M9 tab Permissions), thêm Profile, menu avatar, DB sẵn sàng cho SSO (`user`, `user_identity`).

## Bối cảnh các intent trước (rút gọn)
- `ingredient-category-form`, `category-edit-form`, `dish-edit-redesign`: form danh mục/nguyên liệu hai cột, Drawer ảnh dùng chung, `submitPixabaySearch` chặn nổi bọt submit, màn sửa món M5.
- `dev-prod-modes`: dev hot reload, build áp migration, `bun run start` (91becea).
- `kitchen-kanban-redesign`, `kitchen-card-icons`: Bảng bếp K1 cột New, Cooking, Ready, Served today, Rejected today.
- `qr-localhost-link`: liên kết QR là cửa vào chính của khách; trỏ localhost thì điện thoại không mở được.
- `common-data-table`, `action-icon-buttons`: bảng dữ liệu dùng chung; nút hành động là icon có aria-label, title, chạm 44 px (NFR9.1).
