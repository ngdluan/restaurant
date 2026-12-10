# Memory — functional-design (u2-staff-shop-floor)

## Interpretation

- 2026-12-09: Q1 A, Q2 A, Q3 A, Q4 A, Q5 A (xem `functional-design-questions.md`). Quy tắc U2 đánh số BR11–BR14 để không trùng BR1–BR9 của U1.
- 2026-12-09: AC1.1.1–AC1.1.3 giao lại cho `u1-walking-skeleton` (đã làm ở U1); AC1.1.4 và AC1.1.5 do U2 đảm nhận.
- 2026-12-09: U2 không có thao tác xóa tài khoản. AC1.5.4 nói "đổi vai trò hoặc xóa" nên được hiểu là bảo vệ chủ khỏi đổi vai trò và khóa; khóa là cách duy nhất để vô hiệu một tài khoản.
- 2026-12-09: Q4 A và FR2.3 không mâu thuẫn: `TableSession.tableNameSnapshot` (U1) giữ tên bàn lúc mở phiên, nên đổi tên bàn không đổi lịch sử. Bàn đã lưu trữ không sửa được.

## Deviation

- 2026-12-09 (review vòng 1): bổ sung contract, để Code Generation của U2 ghi thêm vào `contract-summary`: `PATCH /admin/accounts/{id}` nhận đúng một trong `role`, `status`, `newPassword`; `PUT /admin/shop` là JSON (contract cũ ghi multipart); `PUT` và `DELETE /admin/shop/logo`; route công khai `GET /uploads/{file}`; `GET /admin/tables`; mã lỗi `TABLE_NAME_TAKEN`.
- 2026-12-09: thay đổi lên code U1 do U2 yêu cầu: (a) giới hạn thân 64 KB chuyển thành giới hạn theo route, route logo cho 2 MB + 64 KB; (b) heartbeat SSE kiểm thêm quyền theo vai trò (BR11.5); (c) chỉ mục duy nhất tên bàn đổi từ `name` sang `nameKey` (migration điền nameKey, dừng nếu trùng).
- 2026-12-09: ba cột mới: `ShopSettings.logoMime`, `ShopSettings.logoVersion`, `DiningTable.nameKey`.
- 2026-12-09: quy tắc mật khẩu 8–128 ký tự và tên đăng nhập 3–40 ký tự chữ thường, số, dấu chấm, gạch dưới (BR11.9) là giả định của thiết kế, không có trong yêu cầu; người làm có thể đổi.

## Tradeoff

- 2026-12-09: Logo lưu file trên đĩa (Q1 A) nên sao lưu SQLite không kèm logo. Chấp nhận cho bản demo.
- 2026-12-09: Logo qua route riêng, hai yêu cầu cho một lần bấm Save ở M8. Đổi lại giữ nguyên giới hạn 64 KB an toàn của mọi route khác.
- 2026-12-09: Không thêm sự kiện thời gian thực cho bàn và tài khoản; M1, M7, A1 tải lại khi mở màn. Đủ cho một quán, một Quản lý.

## Open question

- 2026-12-09: Tên bàn trong chi tiết phiên đang mở là tên chụp lúc mở. Nếu Quản lý đổi tên bàn giữa ca, phiên đó vẫn hiện tên cũ đến khi đóng. Nếu người làm muốn phiên đang mở theo tên mới, đổi BR13.2.
