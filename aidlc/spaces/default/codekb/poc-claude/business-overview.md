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

## Bảng bếp (K1) và intent `kitchen-kanban-redesign`
Bảng bếp có bốn cột New, Cooking, Ready, Served today. Hiện gom món theo đơn (ticket, nhãn bàn + phiên); chỉ vai trò Kitchen thao tác, Manager và SuperAdmin xem chỉ-đọc, Waiter không mở K1 (nguồn: apps/web/src/lib/kitchen.ts, packages/contracts/src/roles.ts). Intent muốn danh sách món phẳng, thẻ món có ảnh, mọi vai trò nhân viên thao tác và một điều khiển quyền ở Settings. Chi tiết: architecture.md, code-quality-assessment.md.

## Liên quan đến intent `qr-localhost-link` (đã phân tích trước)
Liên kết QR là cửa vào duy nhất của khách; nếu nó trỏ tới `http://localhost:3000` thì điện thoại không mở được và luồng đặt món không bắt đầu. Xem code-quality-assessment.md, mục "Phát hiện liên quan đến intent qr-localhost-link".
