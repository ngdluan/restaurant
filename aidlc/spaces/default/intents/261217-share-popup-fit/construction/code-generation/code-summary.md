# Code Summary — share-popup-fit

## Files

| Đường dẫn | Thay đổi |
|---|---|
| `packages/ui/src/field.tsx` | `Dialog` dùng chung: chiều cao tối đa theo `100dvh` (dự phòng `90vh`), cuộn dọc trong hộp thoại, hàng tiêu đề dính có nút "×" khi có `onDismiss`, thêm kiểu `ref` |
| `apps/web/src/components/guest-header.tsx` | Trả về fragment; `InviteQrDialog` nằm sau `</header>` thay vì trong header |
| `apps/web/src/components/waiter/InviteQrDialog.tsx` | Chạm ra ngoài hộp thoại (`pointerdown` trên `document`) thì đóng |
| `packages/ui/test/field.test.tsx` | Test A–C cho `Dialog` |
| `apps/web/test/guest-header.test.tsx` | Test D, E và một test đọc nguồn cho FR2.2 |
| `aidlc/.../code-generation-plan.md` | Chỉ tick checkbox |

Không đổi server, contracts, DB; không thêm thư viện.

## Quyết định chính

- `Dialog` vẫn không dùng hook (test gọi nó như hàm); `ref` đi qua `...props` (React 19).
- Listener `pointerdown` đăng ký sau khi hộp thoại mount nên không đóng ngay trong lần bấm mở nó.
- Mọi `Dialog` có `onDismiss` giờ có nút "×" (theo FR2.1).

## Kết quả kiểm tra

- `bun test packages/ui/test/field.test.tsx apps/web/test/guest-header.test.tsx`: 17 pass, 0 fail.
- `bun test apps/web/test packages/ui/test`: 412 pass, 0 fail.
- `bun run lint`: không lỗi (1 thông báo info có sẵn của `biome.json`).
- `bun run typecheck`: 6/6 qua (lần đầu lỗi `ref` thiếu trong kiểu props, đã sửa).

## Test viết nhưng chưa chạy ở stage này

- Toàn bộ `bun test` của repo: để Build and Test.
- Bố cục thật trên điện thoại (chiều cao, cuộn, nút Close không bị thanh dưới đè, chạm nền để đóng): chưa kiểm được ở đây.

## Sai lệch so với plan

- Thêm kiểu `ref` vào props của `Dialog` (cần để typecheck).
- Thêm một test đọc nguồn cho FR2.2.

## Lưu ý

Nơi gọi `Dialog` có thể ghi đè `max-h` bằng `className`; các nơi hiện có chỉ đổi chiều rộng.
