# Reverse Engineering Timestamp

## Run Record

- Date: 2026-12-17
- Commit: 5300d89df38bf02a6aec85638cd5d9f4793e9674
- Breadth: focused (kích thước và xếp lớp của `Dialog`/`Drawer`, popup chia sẻ phiên của khách: `field.tsx`, `theme.css`, `styles.css`, `GuestHeader`, `InviteQrDialog`, `InviteView`, `drawer.tsx`, `guest-header.test.tsx`, `packages/ui/test/`; intent share-popup-fit, depth Minimal). Store cũ ở trạng thái UNVERIFIED: prose ngoài vùng phân tích được giữ (có sửa chỗ lỗi thời về trang `/c7` đã gỡ), `analyzed` chỉ ghi lần quét này; các đường dẫn phân tích sâu của store trước được chuyển xuống `shallow.paths` cùng các đường dẫn shallow cũ và mới. Phạm vi vân tay là các tệp liệt kê trong `analyzed.paths`, đọc từ cây làm việc.
- Kết luận: popup cao ~700 px vượt vùng nhìn thấy của điện thoại (`max-h-[90vh]` theo viewport lớn nên `overflow-auto` không bật) và nằm trong stacking context z-10 của header (nav/giỏ/FAB đè lên nút Close); không có đóng bằng nền trên cảm ứng.

## Scope of Analysis

```yaml
scope_version: 1
kind: partial
intent: share-popup-fit
fingerprint: 82edddb3e5f8681458d88734d64d94e052583950
analyzed:
  paths:
    - packages/ui/src/field.tsx
    - packages/ui/src/theme.css
    - apps/web/src/styles.css
    - apps/web/src/components/guest-header.tsx
    - apps/web/src/components/waiter/InviteQrDialog.tsx
    - apps/web/src/components/invite-view.tsx
    - apps/web/src/components/drawer.tsx
    - apps/web/test/guest-header.test.tsx
    - packages/ui/test/
  components:
    - GuestHeader
    - InviteQrDialog
    - InviteView
    - Dialog
    - Drawer
shallow:
  paths:
    - apps/web/src/components/popover.tsx
    - apps/web/src/components/overflow-menu.tsx
    - apps/web/src/routes/_guest.tsx
    - apps/web/src/routes/_guest.c7.tsx
    - apps/web/src/lib/join-store.ts
    - apps/web/src/lib/guest.ts
    - apps/server/src/api/routes.ts
    - packages/core/src/table-sessions/
    - packages/contracts/src/schemas.ts
    - apps/web/src/components/menu-screen.tsx
    - apps/web/src/components/assistant/
    - apps/web/src/components/cart-view.tsx
    - apps/web/src/components/orders-view.tsx
    - apps/web/src/components/session-expired-dialog.tsx
    - apps/web/src/components/checkout/ConfirmCheckoutDialog.tsx
    - apps/web/src/components/waiter/SoldOutDialog.tsx
    - apps/web/src/components/waiter/SessionDetail.tsx
    - apps/web/src/components/waiter/OrderingForBar.tsx
    - apps/web/src/components/kitchen/DecisionDialog.tsx
    - apps/web/src/routes/_staff.m1.tsx
    - apps/web/src/routes/_staff.m2.$sessionId.tsx
    - apps/web/src/routes/_staff.m7.tsx
    - apps/web/src/routes/_staff.tsx
    - apps/web/src/routes/index.tsx
    - apps/web/src/routes/join.$code.tsx
    - apps/web/src/components/tables-admin-view.tsx
    - apps/web/src/components/tabs.tsx
    - apps/web/src/lib/staff.ts
    - apps/web/src/lib/api.ts
    - apps/web/src/lib/shop.tsx
    - apps/web/test/home-invite.test.tsx
    - apps/server/src/api/pipeline.ts
    - packages/core/src/staff-access/index.ts
    - packages/db/src/schema/table-sessions.ts
    - packages/db/src/schema/floor-plan.ts
    - packages/contracts/src/roles.ts
    - packages/ui/src/components.tsx
    - apps/web/src/components/
    - apps/web/src/routes/
    - apps/web/src/lib/
    - apps/web/test/
    - apps/web/src/components/waiter/ServiceScreen.tsx
    - apps/web/src/components/waiter/SessionList.tsx
    - apps/web/src/components/dish-card.tsx
    - apps/web/src/components/suggestions.tsx
    - apps/web/src/components/profile-view.tsx
    - apps/web/src/components/user-menu.tsx
    - apps/web/src/components/ingredients-view.tsx
    - apps/web/src/components/menu-admin-view.tsx
    - apps/web/src/components/accounts-view.tsx
    - apps/web/src/components/query-table.tsx
    - apps/web/src/components/avatar.tsx
    - apps/web/src/components/permissions-matrix-view.tsx
    - apps/web/src/components/image-field.tsx
    - apps/web/src/components/image-drawer.tsx
    - apps/web/src/components/dish-form-view.tsx
    - apps/web/src/components/dish-carousel.tsx
    - apps/web/src/routes/__root.tsx
    - apps/web/src/routes/_staff.profile.tsx
    - apps/web/src/routes/_staff.a1.tsx
    - apps/web/src/routes/_staff.m9.tsx
    - apps/web/src/routes/_staff.m4.tsx
    - apps/web/src/routes/_staff.m6.tsx
    - apps/web/src/lib/admin.ts
    - apps/web/src/lib/hooks.ts
    - apps/web/src/lib/image-draft.ts
    - apps/web/src/lib/kitchen-access.ts
    - apps/server/src/api/menu-routes.ts
    - apps/server/src/api/uploads.ts
    - apps/server/src/config.ts
    - apps/server/test/e2e/
    - packages/ui/
    - packages/core/src/staff-access/
    - packages/core/src/kitchen-workflow/index.ts
    - packages/db/src/schema/staff-access.ts
    - packages/db/src/schema/kitchen-workflow.ts
    - packages/db/src/schema/columns.ts
    - packages/contracts/src/actor.ts
    - packages/contracts/src/index.ts
    - apps/server/
    - apps/web/
    - packages/
    - scripts/
    - package.json
```
