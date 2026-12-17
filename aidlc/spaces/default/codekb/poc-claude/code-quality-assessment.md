# Code Quality Assessment

## Chỉ số
- Test: `bun test` ở apps/server/test, apps/web/test, packages/{contracts,core,db}/test, packages/ui/test, scripts/test. Không đặt ngưỡng coverage (chủ ý của team).
- Lint/format: Biome; type-check `tsc --noEmit` strict. Cổng cục bộ `bun run verify`.
- CI/CD: không có. Tài liệu: docs/RUNNING-AND-MANUAL-TESTING.md; comment đầu tệp/JSDoc gắn mã BR/AC/FR.
- Bí mật: scripts/scan-secrets.ts và scripts/public-env.txt.

## Phát hiện liên quan intent `guest-table-menu` (đọc trên cây làm việc, nền ee1333a)
1. Khách đã có quyền tạo mã mời cho phiên của mình (`join-codes` `auth: "any"`, `X_ROLES` có `G`, `createJoinCode` chỉ chặn phiên khác); không cần đổi server. Điểm tốt về bảo mật: server vẫn là hàng rào (khách phiên khác bị 403/`FORBIDDEN`).
2. `GuestHeader` chỉ nhận `tableLabel` và vẽ tên bàn là `span` không bấm được; test `guest-header.test.tsx` render tĩnh không có router/`GuestContext`, nên không thêm prop bắt buộc hay hook ngữ cảnh vào `GuestHeader`.
3. Chưa có menu dropdown với trigger là chữ: `OverflowMenu` cố định nút "..." icon; `Popover` đóng khi `mousedown` ngoài vùng nên hộp thoại phải dựng ngoài cây DOM của `Popover`; `PopoverContent` có `role="dialog"` (menu thực sự nên có `role="menu"`/`menuitem` hoặc chấp nhận mẫu hiện có); không điều hướng bàn phím bằng mũi tên.
4. `InviteQrDialog` nằm ở `components/waiter/` nhưng dùng được cho khách; dùng lại thì import chéo thư mục hoặc chuyển ra chỗ chung (tránh đổi `data-testid` `w1-invite-*`).
5. Trùng lặp: `InviteScreen` (C7) lặp lại tạo mã + QR + đếm ngược của `InviteQrDialog`; không có liên kết nào dẫn tới `/c7`.
6. Mỗi lần mở `InviteQrDialog` mà `sessionStorage` không có mã còn hạn là tạo một mã thật; có giới hạn `JOIN_CODES_PER_MINUTE`; mã cũ chưa dùng vẫn hợp lệ. `loadJoin` chia sẻ khóa `join:<sessionId>` giữa nhân viên và khách trong cùng tab.
7. `Dialog` dùng `id="dialog-title"` cố định và không `showModal()` (không bẫy focus); popup mở từ menu cần trả focus về trigger tự xử lý.
8. Không có test cho `InviteQrDialog`, `OverflowMenu`, `Popover`; `InviteView` có test markup tĩnh (`home-invite.test.tsx`, `u4-ui.test.tsx`); server có `sessions.test.ts`, `join-race.test.ts`. Khóa test cần giữ: `guest-label`, `guest-shop-name`, `w1-invite-*`, `c7-*`.
9. `joinBaseUrl` rơi về `http://localhost:<port>` im lặng khi thiếu `PUBLIC_BASE_URL`: QR/liên kết trỏ localhost không mở được trên điện thoại (`qr-localhost-link`).
10. Kho kiến thức cũ ghi "không có mã ngắn" là lỗi thời: mã ngắn đã có ở server, `InviteView` và `join-store`.

## Phát hiện khác còn đúng (rút gọn; shallow)
- Staff Tables/QR (`table-qr-popup-login-tab`): đã chuyển sang popup ở 11fbb9a; trước đó thiếu test cho M1/M2/popup/đăng nhập (chưa kiểm lại).
- `customer-ui-polish`: "Order sent" là `Banner c4-flash` (không toast); test khóa bằng `data-testid` (`c3-*`, `c4-*`, `guest-*`); `CartPanel`/`OrdersPanel` dùng chung nhiều màn.
- `admin-page-layout`: thanh công cụ admin dựng ở ba nơi; `Tabs` panel luôn trong DOM.
- `profile-account-redesign`: có hai đường đổi mật khẩu từng ghi nhận; khớp SSO theo email cần xác minh email.
- Ảnh: Drawer/Portal và nổi bọt submit (`submitPixabaySearch`) vẫn áp dụng; ảnh nhận diện loại từ nội dung, giới hạn byte/điểm ảnh; Pixabay chống SSRF theo `PIXABAY_IMAGE_HOSTS`.
- Nút hành động bảng là icon cần `aria-label` + `title`; `pagination.tsx` nhãn tiếng Anh cứng; quyền bếp từng hardcode, nay là ma trận quyền; `data/`, `backups/`, `logs/` git-ignored.

## Nợ kỹ thuật
- Trùng lặp luồng mã mời giữa `InviteScreen` (C7) và `InviteQrDialog`; thiếu test tương tác cho popup/dropdown/Drawer.
- Thanh công cụ admin chưa có thành phần dùng chung; không CI (phụ thuộc kỷ luật chạy `verify`).
- Vai trò là enum cứng lặp ở nhiều nơi (`user.role`, `role_permission.role`, `ROLES`, `NAV_BY_ROLE`, `HOME_BY_ROLE`, `canManage`, `creatableRoles`).
- Fallback localhost im lặng của QR.
