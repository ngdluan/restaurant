# Reverse Engineering Timestamp

## Run Record

- Date: 2026-12-16
- Commit: d201fe6b65e10aaefed4a502f37df659bee380fa
- Breadth: focused (màn khách của apps/web: header, giỏ hàng, hộp xác nhận/thông báo "Send order", danh sách món đã đặt, dữ liệu tên/logo quán, theme Tailwind và test liên quan, cho intent customer-ui-polish, depth Minimal). Store cũ ở trạng thái STALE: prose ngoài vùng phân tích được giữ, `analyzed` chỉ ghi lần quét này; các đường dẫn phân tích sâu của lần trước (cùng ba thư mục apps/web/src/{components,routes,lib}) trùng với tập của lần này nên không lặp lại trong `shallow.paths`, còn các tệp admin lần trước đọc sâu nay chỉ còn ở mức shallow (đã liệt kê). Phạm vi vân tay là ba thư mục apps/web/src/{components,routes,lib}; việc đọc sâu tập trung vào `_guest.tsx`, `cart-view.tsx`, `cart-panel.tsx`, `orders-view.tsx`, `orders-panel.tsx`, `shop.tsx`, `guest.ts`, `flash.ts`, `connection-banner.tsx` và test U4/U7/theme. Mọi tệp đọc từ cây làm việc (có thay đổi chưa commit ở các màn admin so với d201fe6; tệp khu khách không đổi).

## Scope of Analysis

```yaml
scope_version: 1
kind: partial
intent: customer-ui-polish
fingerprint: 586ebce1c3bd5bd3999ef8c5092d5df0cda2c39d
analyzed:
  paths:
    - apps/web/src/components/
    - apps/web/src/routes/
    - apps/web/src/lib/
  components:
    - GuestLayout
    - CartScreen
    - CartPanel
    - CartView
    - OrdersScreen
    - OrdersPanel
    - OrdersView
    - ConnectionBanner
    - shop (lib)
    - guest (lib)
    - flash (lib)
shallow:
  paths:
    - apps/web/test/
    - apps/web/src/components/menu-screen.tsx
    - apps/web/src/components/dish-card.tsx
    - apps/web/src/components/suggestions.tsx
    - apps/web/src/components/profile-view.tsx
    - apps/web/src/components/user-menu.tsx
    - apps/web/src/components/drawer.tsx
    - apps/web/src/components/ingredients-view.tsx
    - apps/web/src/components/menu-admin-view.tsx
    - apps/web/src/components/tables-admin-view.tsx
    - apps/web/src/components/accounts-view.tsx
    - apps/web/src/components/tabs.tsx
    - apps/web/src/components/query-table.tsx
    - apps/web/src/components/avatar.tsx
    - apps/web/src/components/permissions-matrix-view.tsx
    - apps/web/src/components/image-field.tsx
    - apps/web/src/components/image-drawer.tsx
    - apps/web/src/components/dish-form-view.tsx
    - apps/web/src/components/dish-carousel.tsx
    - apps/web/src/routes/_staff.profile.tsx
    - apps/web/src/routes/_staff.tsx
    - apps/web/src/routes/_staff.a1.tsx
    - apps/web/src/routes/_staff.m9.tsx
    - apps/web/src/routes/_staff.m4.tsx
    - apps/web/src/routes/_staff.m6.tsx
    - apps/web/src/routes/_staff.m7.tsx
    - apps/web/src/lib/staff.ts
    - apps/web/src/lib/admin.ts
    - apps/web/src/lib/api.ts
    - apps/web/src/lib/hooks.ts
    - apps/web/src/lib/image-draft.ts
    - apps/web/src/lib/kitchen-access.ts
    - apps/server/src/api/routes.ts
    - apps/server/src/api/pipeline.ts
    - apps/server/src/api/menu-routes.ts
    - apps/server/src/api/uploads.ts
    - apps/server/test/e2e/
    - packages/ui/
    - packages/core/src/staff-access/
    - packages/core/src/kitchen-workflow/index.ts
    - packages/db/src/schema/staff-access.ts
    - packages/db/src/schema/kitchen-workflow.ts
    - packages/db/src/schema/table-sessions.ts
    - packages/db/src/schema/columns.ts
    - packages/contracts/src/schemas.ts
    - packages/contracts/src/roles.ts
    - packages/contracts/src/actor.ts
    - packages/contracts/src/index.ts
    - apps/server/
    - apps/web/
    - packages/
    - scripts/
    - package.json
```
