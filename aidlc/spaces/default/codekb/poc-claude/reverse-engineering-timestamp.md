# Reverse Engineering Timestamp

## Run Record

- Date: 2026-12-17
- Commit: ee1333a445eef9fc6e39884ce21e32ecb923afea
- Breadth: focused (khu khách đặt món: `GuestHeader`, `GuestLayout`, trang mời `/c7`, popup mời `InviteQrDialog` + `InviteView`, `join-store`, `Popover`/`OverflowMenu`, `Dialog`, route `join-codes` và `TableSessions.createJoinCode`; intent guest-table-menu, depth Minimal). Store cũ ở trạng thái UNVERIFIED: prose ngoài vùng phân tích được giữ (có sửa chỗ lỗi thời về mã ngắn), `analyzed` chỉ ghi lần quét này; các đường dẫn phân tích sâu của store trước được chuyển xuống `shallow.paths` cùng các đường dẫn shallow cũ và mới. Phạm vi vân tay là các tệp liệt kê trong `analyzed.paths`, đọc từ cây làm việc.

## Scope of Analysis

```yaml
scope_version: 1
kind: partial
intent: guest-table-menu
fingerprint: df9174ebef438b2f83bc8e95d2105f6c581079fa
analyzed:
  paths:
    - apps/web/src/components/guest-header.tsx
    - apps/web/src/components/waiter/InviteQrDialog.tsx
    - apps/web/src/components/invite-view.tsx
    - apps/web/src/components/popover.tsx
    - apps/web/src/components/overflow-menu.tsx
    - apps/web/src/routes/_guest.tsx
    - apps/web/src/routes/_guest.c7.tsx
    - apps/web/src/lib/join-store.ts
    - apps/web/src/lib/guest.ts
    - apps/web/test/guest-header.test.tsx
    - apps/server/src/api/routes.ts
    - packages/core/src/table-sessions/
    - packages/contracts/src/schemas.ts
    - packages/ui/src/field.tsx
  components:
    - GuestHeader
    - GuestLayout
    - guest (lib)
    - InviteQrDialog
    - InviteView
    - InviteScreen
    - join-store (lib)
    - Popover
    - OverflowMenu
    - Dialog
    - TableSessions
    - ServerRoutes
shallow:
  paths:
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
    - apps/web/src/components/menu-screen.tsx
    - apps/web/src/components/dish-card.tsx
    - apps/web/src/components/suggestions.tsx
    - apps/web/src/components/profile-view.tsx
    - apps/web/src/components/user-menu.tsx
    - apps/web/src/components/drawer.tsx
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
