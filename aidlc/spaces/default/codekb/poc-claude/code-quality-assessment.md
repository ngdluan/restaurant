# Code Quality Assessment

## Chỉ số
- Test: `bun test` ở apps/server/test, apps/web/test, packages/{contracts,core,db}/test, packages/ui/test, scripts/test. Không đặt ngưỡng coverage (chủ ý của team).
- Lint/format: Biome; type-check `tsc --noEmit` strict. Cổng cục bộ `bun run verify`.
- CI/CD: không có. Tài liệu: docs/RUNNING-AND-MANUAL-TESTING.md; comment đầu tệp gắn mã BR/AC/FR.
- Bí mật: scripts/scan-secrets.ts và scripts/public-env.txt.

## Phát hiện liên quan intent `customer-ui-polish` (đọc trên cây làm việc, apps/web màn khách)
1. Header khách ghi cứng "Table Ordering" (`routes/_guest.tsx` dòng 57; `<title>` ở `routes/__root.tsx` dòng 13) trong khi `useShop()` (tên, logo) có sẵn và `_staff.tsx` đã dùng `ShopMark` + `shop.name`. Lần render đầu `useShop()` trả `DEFAULT_SHOP` ("My Restaurant"), có thể nháy tên mặc định.
2. Hộp xác nhận gửi đơn và các hộp khác là `<dialog open>` không modal (`Dialog` ở `packages/ui/src/field.tsx` 94-114): nằm trong luồng, không backdrop, cuộn cùng trang. "Order sent" là `Banner c4-flash` ở đầu `OrdersView` (không sticky/fixed). Chưa có toast cố định theo viewport; muốn có cần chỗ render ở layout và nâng trạng thái (C3 điều hướng sang C4 ngay sau khi gửi). Chưa kiểm chứng hành vi trên trình duyệt.
3. Dòng giỏ (`cart-view.tsx` 94-139) dồn `-`, số lượng, `+`, ô ghi chú và "Remove" vào một hàng `flex gap-2`; trên điện thoại hẹp và ở cột phải C1w (`menu-screen.tsx` `aside`) dễ chật. Nút Remove là chữ, nút hủy món ở C4 là icon `X` (`ACTION_ICONS.cancel`): hai kiểu khác nhau cho cùng ý nghĩa.
4. Giá hiển thị bằng `formatMoney` ở `cart-view.tsx` và `orders-view.tsx` (số nguyên VND, "65,000 ₫"); không phát hiện chỗ tự định dạng tiền khác trong khu khách.
5. Không i18n: toàn bộ chuỗi tiếng Anh cứng (quy ước team); `ACTION_ICONS` và `closed-view.tsx` cũng cứng.
6. Test: markup tĩnh, khoá bằng `data-testid` (`c3-*`, `c4-*`); KHÔNG có test cho header khách, `guest-label`, "Order sent", hay vị trí hộp thoại; không test tương tác. Đổi bố cục phải giữ nguyên id: `c3-line-*`, `c3-minus-*`, `c3-plus-*`, `c3-note-*`, `c3-remove-*`, `c3-send`, `c3-confirm*`, `c3-total`, `c4-item-*`, `c4-cancel-*`, `c4-request-*`, `c4-flash`, `c4-subtotal`; riêng aria-label "Cancel {dishName}" được test (`u4-ui.test.tsx`).
7. Điểm tốt: `*View` thuần nhận props, `Button` có mục tiêu chạm `min-h-11`, `IconButton` bắt buộc `aria-label`, `title`, thông báo có `role=status`/`alert`, giữ Idempotency-Key sau lỗi mạng khi gửi đơn.
8. `CartPanel`/`OrdersPanel` dùng chung với C1w và (CartPanel) màn nhân viên, nên đổi `CartView`/`OrdersView` ảnh hưởng nhiều màn.
9. Cây làm việc có thay đổi chưa commit ở các màn admin; các tệp khu khách trong phạm vi không có thay đổi chưa commit.

## Phát hiện từ các intent trước (rút gọn, shallow)
- `admin-page-layout` (quét trước): M7 từng là màn duy nhất có form luôn hiện (`tables-admin-view.tsx` không có `formOpen`/`onAdd`); thanh công cụ admin lặp ở ba nơi (hàng Add + `QueryTable` + `Tabs`), `QueryTable.toolbarExtra` chưa dùng; ràng buộc gom một hàng: panel `Tabs` luôn trong DOM, state query nằm trong `QueryTable`, `AccountsView` có hai vỏ, độ rộng trang khác nhau; `m7.test.tsx` giả định form hiện mặc định. Trạng thái hiện tại của các màn này chưa quét lại, đọc lại tệp trước khi dựa vào.
- `profile-account-redesign` (phía server và Profile chưa đọc lại): email có cột nhưng chưa dùng ở các tầng server vào thời điểm đó; có hai đường đổi mật khẩu; tạo tài khoản bắt buộc mật khẩu; khớp SSO theo email cần xác minh email trước.
- `ingredient-category-form`: form danh mục/nguyên liệu lặp bố cục; đã xử lý ở e2df308; ràng buộc Drawer/Portal và nổi bọt submit vẫn áp dụng (`submitPixabaySearch`).
- `category-edit-form`: lỗi form bị xoá trắng khi tìm Pixabay đã sửa ở 6d39eef.
- `dish-edit-redesign`: đường ảnh chắc (nhận diện loại từ nội dung, giới hạn byte/điểm ảnh, WebP 400/800/1200, ghi tạm rồi đổi tên, xoá sau commit, dọn mồ côi); Pixabay chống SSRF theo `PIXABAY_IMAGE_HOSTS`.
- `action-icon-buttons`: nút hành động bảng là icon, cần `aria-label` + `title`, giữ `data-testid`.
- `common-data-table`: `pagination.tsx` nhãn tiếng Anh cứng; realtime cần `getRowId` ổn định.
- `dev-prod-modes`: đã xử lý (91becea); `data/`, `backups/`, `logs/` git-ignored.
- `kitchen-*`: quyền bếp từng hardcode nhiều nơi, nay chuyển sang ma trận quyền.
- `qr-localhost-link`: `joinBaseUrl` rơi về localhost âm thầm.

## Nợ kỹ thuật
- Màn khách: header chưa dùng dữ liệu quán; thiếu toast cố định; `Dialog` không modal; dòng giỏ chật; thiếu test cho header và thông báo (mục 1-6 ở trên).
- Thiếu test tương tác cho form có Drawer/Portal, cho nút Add mở form và cho hộp thoại khách.
- Thanh công cụ admin chưa có thành phần dùng chung.
- Không CI; phụ thuộc kỷ luật chạy `verify`.
- Vai trò là enum cứng lặp ở nhiều nơi (`user.role`, `role_permission.role`, `ROLES`, `NAV_BY_ROLE`, `HOME_BY_ROLE`, `canManage`, `creatableRoles`).
- Danh sách còn lại (W1, M3, M1) chưa dùng bảng chung.
- Fallback localhost im lặng của QR.
