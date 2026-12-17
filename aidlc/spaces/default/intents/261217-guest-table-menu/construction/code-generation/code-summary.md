# Code Summary — guest-table-menu

## Files

| Đường dẫn | Thay đổi |
|---|---|
| `apps/web/src/components/guest-header.tsx` | Sửa: prop tuỳ chọn `sessionId`; nút tên bàn có ▾ trong `Popover`; export `GuestHeaderMenu` (một mục "Share this session"); mở `InviteQrDialog` ngoài DOM của `Popover` |
| `apps/web/src/routes/_guest.tsx` | Sửa: truyền `sessionId` cho `GuestHeader` |
| `apps/web/src/routes/_guest.c7.tsx` | Xoá (trang `/c7` cũ) |
| `apps/web/src/routeTree.gen.ts` | Sửa tay: gỡ mọi tham chiếu `/c7` |
| `apps/web/test/guest-header.test.tsx` | Thêm test A–D, giữ test cũ |
| `aidlc/.../code-generation-plan.md` | Chỉ tick checkbox |

Không đổi server, contracts, DB; `InviteQrDialog`, `InviteView`, `join-store` giữ nguyên.

## Quyết định chính

- Không có `sessionId` thì `GuestHeader` render y như cũ, nên test render tĩnh hiện có không cần router hay context.
- Dialog là phần tử anh em của `Popover`, vì `Popover` đóng khi mousedown ngoài nó.
- Dùng lại `InviteQrDialog` từ `components/waiter/`, không đổi `w1-invite-*` testid.

## Kết quả kiểm tra

- `bun test apps/web/test/guest-header.test.tsx`: 5 pass, 0 fail.
- `bun test apps/web/test/home-invite.test.tsx apps/web/test/u4-ui.test.tsx apps/web/test/w1.test.tsx`: 45 pass, 0 fail.
- `bun run lint`: không lỗi (chỉ một thông báo deprecation có sẵn trong `biome.json`).
- `bun run typecheck`: 6 package đều qua.

## Test viết nhưng chưa chạy ở stage này

- Toàn bộ `bun test` của repo: để Build and Test chạy.
- Chưa chạy app trên trình duyệt: độ vừa màn 360 px và vùng bấm 40 px chỉ kiểm bằng class, chưa kiểm bằng mắt.

## Sai lệch so với plan

Không có.

## Lưu ý

`PopoverTrigger` dùng chung ghi đè `aria-haspopup` thành `"dialog"` trong khi menu có `role="menu"`. Lệch nhỏ về khả năng truy cập; sửa cần đụng `popover.tsx` dùng chung, ngoài phạm vi plan.
