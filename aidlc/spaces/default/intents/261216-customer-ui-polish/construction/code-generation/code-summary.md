# Code Summary: customer-ui-polish

## Files created / modified

| File | Thay đổi |
|---|---|
| `apps/web/src/components/guest-header.tsx` (mới) | `GuestHeader`: logo (`ShopMark`) + tên quán bên trái, nhãn bàn bên phải; đặt `document.title` theo tên quán (FR1) |
| `apps/web/src/routes/_guest.tsx` | Dùng `GuestHeader` thay chuỗi cứng "Table Ordering" |
| `apps/web/src/components/cart-view.tsx` | Tách `CartLineCard`: icon thùng rác, nút −/+ tròn 44 px, giá lớn `whitespace-nowrap`, note ẩn ("Add note"/"Edit"), `onDismiss` cho hộp thoại (FR2, FR3.2) |
| `apps/web/src/components/orders-view.tsx` | Thẻ món bo `rounded-2xl`, bóng; nút hủy "x" nhỏ `absolute right-2 top-2`; giá lớn không xuống dòng (FR4) |
| `packages/ui/src/field.tsx` | `Dialog` cố định theo viewport (`fixed inset-0 m-auto`), nền mờ bằng bóng lan, `onDismiss` khi Escape, tự lấy focus (FR3) |
| `packages/ui/src/theme.css` | `body:has(dialog[open])` khoá cuộn trang |
| `apps/web/test/u4-ui.test.tsx`, `packages/ui/test/field.test.tsx`, `apps/web/test/guest-header.test.tsx` (mới) | 6 test mới |

## Key decisions

- Sửa `Dialog` dùng chung, không dùng `showModal()`: giữ `<dialog open>` nên test markup và `SessionExpiredDialog` (tự nâng lên modal) vẫn chạy.
- Nền mờ vẽ bằng `box-shadow` lan rộng vì `<dialog open>` không modal không có `::backdrop`.
- Giữ nguyên mọi `data-testid` cũ; thêm `c3-price-*`, `c3-add-note-*`, `c3-edit-note-*`, `c3-note-text-*`, `guest-shop-name`.
- Vùng chạm nút "x": hiển thị 28 px, vùng chạm mở rộng bằng `before:-inset-2` (44 px).
- `<title>` theo tên quán được làm bằng `useEffect` trong `GuestHeader`, không đổi `head()` tĩnh.

## Test coverage

6 test mới (header, giỏ ×2, thẻ đơn ×2, Dialog) + bộ cũ. `bun run verify` (Biome, `tsc`, `bun test`, build, scan-secrets): 1259 pass, 0 fail.

## Tests written but not executed

Không có. Chưa duyệt bằng trình duyệt thật: vị trí hộp xác nhận khi cuộn và bố cục trên màn 360 px dựa trên CSS, chưa xem trực quan.

## Deviations from the plan

- Khoá cuộn trang đặt ở `packages/ui/src/theme.css` như kế hoạch; nút Remove của test cũ không đổi vì test cũ chỉ kiểm `data-testid`.
- Không có sai lệch khác.
