# Code Quality Assessment

## Chỉ số
- Test: `bun test` ở apps/server/test, apps/web/test, packages/{contracts,core,db}/test, packages/ui/test, scripts/test. Không đặt ngưỡng coverage (chủ ý của team).
- Lint/format: Biome; type-check `tsc --noEmit` strict. Cổng cục bộ `bun run verify`.
- CI/CD: không có. Tài liệu: docs/RUNNING-AND-MANUAL-TESTING.md; comment đầu tệp/JSDoc gắn mã BR/AC/FR.
- Bí mật: scripts/scan-secrets.ts và scripts/public-env.txt.

## Phát hiện liên quan intent `share-popup-fit` (đọc trên cây làm việc, nền 5300d89)
1. **Đơn vị viewport sai cho di động**: `Dialog` `max-h-[90vh]` (field.tsx:111) và `Drawer` `max-h-[90vh]` (drawer.tsx:42), `AssistantPanel` `max-h-[80vh]`; `vh` là viewport lớn trên điện thoại, `dvh` mới theo vùng nhìn thấy. `styles.css` và vài route đã dùng `dvh` (`min-h-dvh`), nên đây là chỗ không nhất quán.
2. **Popup chia sẻ cao ~700 px** (QR 256 px + mã ngắn + liên kết + đếm ngược + New code + tiêu đề + Close) mà không có chiều cao tối đa theo vùng nhìn thấy nên `overflow-auto` không bao giờ bật khi nội dung nằm giữa vùng nhìn thấy và 90vh; body bị khóa cuộn (theme.css:23) nên không còn cách xem phần bị cắt.
3. **Nút Close ở đáy** (InviteQrDialog.tsx:85-89), là phần bị cắt/che đầu tiên; không có cách đóng nào khác trên cảm ứng (không bấm nền; Escape chỉ có ở phím).
4. **Stacking context**: dialog dựng trong `<header sticky z-10>` (guest-header.tsx:42, 70-72) nên `z-50` không thoát ra; nav đáy z-10, nút giỏ z-10, FAB z-20, panel z-30 đè lên. Cách sửa gọn là dựng dialog ngoài header hoặc dùng Portal/`showModal()`.
5. **Giả thuyết đã bác**: header không có `transform`/`filter` nên không tạo containing block cho `fixed`; chỉ tạo stacking context. Giả thuyết "mở không modal" đúng (`open`), nhưng là yếu tố phụ (mất `::backdrop` và đóng bằng nền), không phải nguyên nhân cắt.
6. **Khoảng trống test**: `field.test.tsx` chỉ kiểm lớp `fixed`/`inset-0` và Escape; không có test cho `max-h`/`dvh`, cho vị trí dialog trong DOM, cho `InviteQrDialog` mở trong `GuestHeader`, hay cho nút Close; test UI toàn bộ là markup tĩnh nên không bắt được lỗi bố cục. Muốn kiểm hồi quy cần khẳng định lớp CSS (chuỗi `dvh`, `overflow-y-auto`) và vị trí Close, chấp nhận không đo được trên thiết bị thật.
7. **Rủi ro sửa chung**: `Dialog` có ~14 chỗ dùng; đổi lớp mặc định ảnh hưởng tất cả. `InviteQrDialog` còn được staff dùng (`ServiceScreen`, `_staff.m1.tsx`). Phải giữ `data-testid` (`w1-invite-*`, `c7-*`, `guest-*`), `id="dialog-title"`, Escape -> `onDismiss`.
8. Ước tính ~700 px chưa đo trên thiết bị; vùng nhìn thấy thực tế khác nhau theo trình duyệt (iOS Safari có thanh dưới, Chrome Android).

## Phát hiện lần quét trước còn đúng (rút gọn; shallow)
- `guest-table-menu`: khách đã có quyền tạo mã mời cho phiên của mình, server là hàng rào (phiên khác bị 403/`FORBIDDEN`); mỗi lần mở popup mà `sessionStorage` không có mã còn hạn là tạo một mã thật (có giới hạn `JOIN_CODES_PER_MINUTE`); `loadJoin` chia sẻ khóa `join:<sessionId>` giữa nhân viên và khách trong cùng tab; `Dialog` dùng `id="dialog-title"` cố định, không bẫy focus; `joinBaseUrl` rơi về `http://localhost:<port>` im lặng khi thiếu `PUBLIC_BASE_URL` (`qr-localhost-link`). Trang `/c7` và `InviteScreen` đã gỡ ở 8a750cf nên mục "trùng lặp luồng mã mời" cũ không còn.
- Staff Tables/QR (`table-qr-popup-login-tab`): đã chuyển sang popup ở 11fbb9a; trước đó thiếu test cho M1/M2/popup/đăng nhập (chưa kiểm lại).
- `customer-ui-polish`: "Order sent" là `Banner c4-flash` (không toast); test khóa bằng `data-testid` (`c3-*`, `c4-*`, `guest-*`); `CartPanel`/`OrdersPanel` dùng chung nhiều màn.
- `admin-page-layout`: thanh công cụ admin dựng ở ba nơi; `Tabs` panel luôn trong DOM.
- `profile-account-redesign`: có hai đường đổi mật khẩu từng ghi nhận; khớp SSO theo email cần xác minh email.
- Ảnh: Drawer/Portal và nổi bọt submit (`submitPixabaySearch`) vẫn áp dụng; ảnh nhận diện loại từ nội dung, giới hạn byte/điểm ảnh; Pixabay chống SSRF theo `PIXABAY_IMAGE_HOSTS`.
- Nút hành động bảng là icon cần `aria-label` + `title`; `pagination.tsx` nhãn tiếng Anh cứng; quyền bếp từng hardcode, nay là ma trận quyền; `data/`, `backups/`, `logs/` git-ignored.

## Nợ kỹ thuật
- `Dialog`/`Drawer`/`AssistantPanel` dùng `vh`; `Dialog` không modal, không bấm nền, dễ bị stacking context của tổ tiên nhốt; thiếu test bố cục/tương tác cho popup/dropdown/Drawer.
- Thanh công cụ admin chưa có thành phần dùng chung; không CI (phụ thuộc kỷ luật chạy `verify`).
- Vai trò là enum cứng lặp ở nhiều nơi (`user.role`, `role_permission.role`, `ROLES`, `NAV_BY_ROLE`, `HOME_BY_ROLE`, `canManage`, `creatableRoles`).
- Fallback localhost im lặng của QR.
