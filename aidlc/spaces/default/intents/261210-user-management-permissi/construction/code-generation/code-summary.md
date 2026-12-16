# Code Summary — Quản lý người dùng, phân quyền, Profile

## Files tạo mới

- DB: `packages/db/drizzle/0007_user_permissions.sql`, `packages/db/drizzle/meta/0007_snapshot.json`, `packages/db/test/user-migration.test.ts`
- Contracts: `packages/contracts/src/avatar.ts` (`avatarInitials`, `avatarColor`), `packages/contracts/test/user-permissions-contracts.test.ts`
- Core: `staff-access/permissions.ts` (`PermissionStore`), `staff-access/sessions.ts` (`revokeSessions` dùng chung), `staff-access/avatar.ts`, `packages/core/test/user-permissions.test.ts`
- Server: `apps/server/test/user-management-routes.test.ts`
- Web: `components/avatar.tsx`, `user-menu.tsx`, `accounts-screen.tsx`, `profile-view.tsx`, `routes/_staff.profile.tsx`, `test/user-management.test.tsx`; `kitchen-access-view.tsx` đổi thành `permissions-matrix-view.tsx`

## Files sửa chính

Schema DB (`staff-access.ts`, `table-sessions.ts`, `checkout.ts`, `kitchen-workflow.ts`), contracts (`roles.ts`, `schemas.ts`, `index.ts`), core (`staff-access`, `kitchen-workflow`, `uploads`), server (`pipeline.ts`, `routes.ts`, `server.ts`, `realtime`), web (`_staff.tsx`, `_staff.m9.tsx`, `_staff.a1.tsx`, `lib/staff.ts`, `lib/admin.ts`, `accounts-view.tsx`, `routeTree.gen.ts`), cùng các test cũ chuyển sang hành vi permission.

## Quyết định chính

- `staff_account` đổi tên thành `user` (thêm `email`, avatar, role `Customer`; `username`/`password_hash` cho phép rỗng); alias `staffAccount` được giữ. Thêm `user_identity`, `role_permission`, cột `guest_device.user_id`.
- Migration 0007 seed 36 hàng `role_permission` từ mặc định `X_ROLES`, lấy giá trị `kitchen_board_access` làm `kitchen.operate`, rồi bỏ bảng cũ. Đã kiểm trên DB tạm có dữ liệu cũ; không chạm file SQLite thật. **Trước khi chạy migration trên máy demo, sao lưu file SQLite** (theo thực hành của team).
- `authorize()` dùng `PermissionStore` cho route đã ánh xạ permission, route còn lại dùng `X_ROLES`.
- `PUT /me/password` băm trước giao dịch, `idempotency: false`, trả 204, thu hồi phiên khác, giữ phiên hiện tại.
- SuperAdmin luôn giữ `users.manage` và `permissions.manage` (UI khoá, server trả 400).
- `/m9` thành màn "Users" (tab Users | Permissions); menu trên cùng dùng avatar (Profile, Log out).

## Kết quả test (do developer báo)

- `bun run lint`: 0 lỗi. `bun run typecheck`: 6/6 xanh. Bộ test đầy đủ: 1219 pass, 0 fail (159 file). `bun run build:web` thành công.
- Test mới: 3 test migration, test contracts, test core, 9 test route, test giao diện.

## Test viết nhưng không chạy

- Không có test trình duyệt hay e2e giao diện thật; giao diện kiểm bằng `renderToStaticMarkup`.

## Lệch so với plan

- `bun run db:generate` cần TTY cho câu hỏi đổi tên bảng: snapshot sinh bằng API `drizzle-kit/api`, SQL và journal viết tay. Migration dựng lại bảng bằng rename, sao lưu, drop, tạo lại, copy ngược.
- `unit-test-instructions.md` không đổi.

## Hạn chế đã biết

- `assertAdmin` và `canManage` ở core chưa theo permission: cấp quyền admin cho role không phải Manager có thể qua cổng API nhưng core vẫn từ chối. Nên làm tiếp.
- `Customer` chỉ có trong enum và schema; đăng nhập và realtime từ chối `Customer`.
