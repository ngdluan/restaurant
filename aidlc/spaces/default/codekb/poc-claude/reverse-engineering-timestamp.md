# Reverse Engineering Timestamp

## Run Record

- Date: 2026-12-17
- Commit: b64e3faa3140ade256a2064f433a4f359b65ab41
- Breadth: focused (màn "Tables" M1 của quản lý với nút QR và "Open session" đang mở QR ở trang riêng M2, popup `InviteQrDialog`, trang đăng nhập `/` và luồng vào phiên `/join/$code`, cùng route/dịch vụ/DB của bàn, phiên, mã mời và đăng nhập; intent table-qr-popup-login-tab, depth Minimal). Store cũ ở trạng thái STALE: prose ngoài vùng phân tích được giữ, `analyzed` chỉ ghi lần quét này; các thư mục phân tích sâu của lần trước (apps/web/src/{components,routes,lib}/) được chuyển xuống `shallow.paths` cùng các đường dẫn shallow cũ và mới. Phạm vi vân tay là các tệp liệt kê trong `analyzed.paths`, đọc từ cây làm việc.

## Scope of Analysis

```yaml
scope_version: 1
kind: partial
intent: table-qr-popup-login-tab
fingerprint: 919d25aab925b3d358e1ca835b290fac154655fd
analyzed:
  paths:
    - apps/web/src/routes/_staff.m1.tsx
    - apps/web/src/routes/_staff.m2.$sessionId.tsx
    - apps/web/src/routes/_staff.m7.tsx
    - apps/web/src/routes/_staff.tsx
    - apps/web/src/routes/index.tsx
    - apps/web/src/routes/join.$code.tsx
    - apps/web/src/routes/_guest.c7.tsx
    - apps/web/src/components/tables-admin-view.tsx
    - apps/web/src/components/invite-view.tsx
    - apps/web/src/components/waiter/InviteQrDialog.tsx
    - apps/web/src/components/tabs.tsx
    - apps/web/src/lib/join-store.ts
    - apps/web/src/lib/staff.ts
    - apps/web/src/lib/api.ts
    - apps/server/src/api/routes.ts
    - packages/core/src/table-sessions/
    - packages/core/src/staff-access/index.ts
    - packages/db/src/schema/table-sessions.ts
    - packages/db/src/schema/floor-plan.ts
    - packages/contracts/src/schemas.ts
    - packages/contracts/src/roles.ts
    - packages/ui/src/field.tsx
  components:
    - TablesScreen
    - QrScreen
    - InviteScreen
    - InviteView
    - InviteQrDialog
    - LoginScreen
    - JoinScreen
    - StaffLayout
    - Dialog
    - TableSessions
    - StaffAccess
    - TablesAdminView
    - TablesAdminScreen
    - join-store (lib)
    - api (lib)
shallow:
  paths:
    - apps/web/src/components/
    - apps/web/src/routes/
    - apps/web/src/lib/
    - apps/web/test/
    - apps/web/src/components/guest-header.tsx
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
    - apps/server/src/api/pipeline.ts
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
