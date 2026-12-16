# Code Quality Assessment

## Chỉ số
- Test: `bun test` ở apps/server/test, apps/web/test, packages/{contracts,core,db}/test, packages/ui/test, scripts/test. Không đặt ngưỡng coverage (chủ ý của team).
- Lint/format: Biome; type-check `tsc --noEmit` strict. Cổng cục bộ `bun run verify`.
- CI/CD: không có. Tài liệu: docs/RUNNING-AND-MANUAL-TESTING.md; comment đầu tệp gắn mã BR/AC/FR.
- Bí mật: scripts/scan-secrets.ts và scripts/public-env.txt.

## Phát hiện liên quan intent `table-qr-popup-login-tab` (đọc trên cây làm việc, nền b64e3fa)
1. QR của bàn nằm ở trang riêng: `TablesScreen` (M1) chuyển sang `/m2/$sessionId` sau "Open session" và qua nút "QR" (`_staff.m1.tsx` 24-35, 67-74). Popup `InviteQrDialog` đã có (W1) nhưng M1 không dùng.
2. Trùng lặp: `QrScreen` (M2) và `InviteQrDialog`+`InviteView` đều gọi `POST /sessions/{id}/join-codes`, đều `QRCode.toDataURL`, đều đếm ngược và đọc/ghi `join:<sessionId>`; kích thước QR khác (288 và 256); nhãn khác ("New QR" và "New code").
3. `InviteQrDialog` không nhận `joinUrl` vừa tạo; luồng "Open session" -> popup phải dựa vào `sessionStorage` (`saveJoin` trước khi mở) nếu muốn tránh tạo mã thứ hai. Mỗi lần gọi `join-codes` có giới hạn tốc độ (10/phút, theo ghi chú) và mỗi mã cũ chưa dùng vẫn hợp lệ.
4. `InviteQrDialog` không truyền `onDismiss` (Escape không đóng) và `Dialog` dùng `id="dialog-title"` cố định; nút Close có `data-testid` `w1-invite-close`.
5. Trang đăng nhập (`index.tsx`) một form, chưa có tab; cấu trúc `Tabs` hiện có là component điều khiển, `TabList` chỉ hiện trong panel đang chọn (đặt trong từng `TabPanel`), không phải cặp tab/panel bao ngoài đơn giản; phù hợp đặt tab trên trang công khai cần xem lại cách dùng.
6. Không có "mã ngắn": mã mời 128-bit, chỉ vào qua URL. Thêm tab nhập mã ngắn cho khách cần route tra cứu mới, bảng/cột mới và giới hạn tốc độ chống dò mã (rủi ro bảo mật); chỉ làm tab giao diện thì không đổi backend.
7. `joinBaseUrl` rơi về `http://localhost:<port>` im lặng khi thiếu `PUBLIC_BASE_URL`: QR trỏ localhost không mở được trên điện thoại (intent `qr-localhost-link`).
8. Test: KHÔNG có test cho M1, M2, `InviteQrDialog`, `LoginScreen`; `m7.test.tsx` cover `TablesAdminView`; server có `sessions.test.ts`, `join-race.test.ts`. Khóa test cần giữ: `m1-tables`, `m1-table-*`, `m1-session-*`, `m1-qr-*`, `m1-checkout-*`, `m1-open-*`, `m2-*`, `w1-invite-*`, `c7-*`, `login-*`, `join-*`.
9. Điểm tốt: server là hàng rào quyền thật (`X_ROLES` + kiểm vai trò trong `openSession`); mã chỉ lưu hash; `GET /join` không dùng mã; thiết bị thắng đua mã là duy nhất (có test race); `api()` giữ Idempotency-Key khi thử lại.
10. Lỗi nhỏ: `JoinScreen` có `dialog` tự dựng với `aria-modal` thay vì dùng `Dialog` chung; `Dialog` chung vẫn không `showModal()` (không bẫy focus).
11. Cây làm việc sạch ở vùng phân tích (chỉ thay đổi tệp ghi nhận audit).

## Phát hiện khác còn đúng (rút gọn)
- Màn khách (`customer-ui-polish`, đã hiện thực ở f28231d): header nay dùng tên/logo quán; `Dialog` cố định theo viewport; "Order sent" vẫn là `Banner c4-flash` trong luồng ở C4 (không toast). Test khóa bằng `data-testid` (`c3-*`, `c4-*`, `guest-*`); không test tương tác; `CartPanel`/`OrdersPanel` dùng chung nhiều màn nên đổi `CartView`/`OrdersView` ảnh hưởng nhiều nơi. Không i18n.
- `admin-page-layout`: M7 nay có `formOpen` và nút `m7-add` qua `toolbarExtra`; thanh công cụ admin vẫn dựng ở ba nơi (`Tabs`, hàng Add của view, `QueryTable`); `Tabs` panel luôn trong DOM.
- `profile-account-redesign` (phía server và Profile chưa đọc lại): có hai đường đổi mật khẩu từng ghi nhận; tạo tài khoản bắt buộc mật khẩu; khớp SSO theo email cần xác minh email trước.
- `ingredient-category-form`, `category-edit-form`: ràng buộc Drawer/Portal và nổi bọt submit (`submitPixabaySearch`) vẫn áp dụng.
- `dish-edit-redesign`: đường ảnh chắc (nhận diện loại từ nội dung, giới hạn byte/điểm ảnh, WebP 400/800/1200, ghi tạm rồi đổi tên, dọn mồ côi); Pixabay chống SSRF theo `PIXABAY_IMAGE_HOSTS`.
- `action-icon-buttons`: nút hành động bảng là icon, cần `aria-label` + `title`, giữ `data-testid`. `common-data-table`: `pagination.tsx` nhãn tiếng Anh cứng; realtime cần `getRowId` ổn định.
- `kitchen-*`: quyền bếp từng hardcode nhiều nơi, nay chuyển sang ma trận quyền. `dev-prod-modes`: đã xử lý (91becea); `data/`, `backups/`, `logs/` git-ignored.

## Nợ kỹ thuật
- Trùng lặp QR giữa M2 và popup; thiếu test cho M1/M2/popup/đăng nhập.
- Thiếu test tương tác cho form có Drawer/Portal, nút Add mở form và hộp thoại.
- Thanh công cụ admin chưa có thành phần dùng chung.
- Không CI; phụ thuộc kỷ luật chạy `verify`.
- Vai trò là enum cứng lặp ở nhiều nơi (`user.role`, `role_permission.role`, `ROLES`, `NAV_BY_ROLE`, `HOME_BY_ROLE`, `canManage`, `creatableRoles`).
- Fallback localhost im lặng của QR.
