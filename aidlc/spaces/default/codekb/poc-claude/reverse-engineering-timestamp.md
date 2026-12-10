# Reverse Engineering Timestamp

## Run Record

- Date: 2026-12-10
- Commit: 40a5050f9e042d957f77b17717183ec8e41a6b1b
- Breadth: focused (apps/web form danh mục M4, form nguyên liệu M6, `ImageField` và Drawer ảnh, mẫu bố cục `DishFormView`/`DishCarousel`; apps/server `menu-routes.ts`; cho intent ingredient-category-form, depth Minimal). Store cũ ở trạng thái STALE (intent category-edit-form) được hợp nhất: prose ngoài vùng phân tích giữ nguyên; phần phân tích rộng cũ (apps/web/, apps/server/, packages/*) chỉ còn là shallow vì lần này chỉ đọc sâu các tệp liệt kê bên dưới.

## Scope of Analysis

```yaml
scope_version: 1
kind: partial
intent: ingredient-category-form
fingerprint: 123177dc88dfbf6a54052a5a12a3ec96c68b1b95
analyzed:
  paths:
    - apps/web/src/components/menu-admin-view.tsx
    - apps/web/src/components/ingredients-view.tsx
    - apps/web/src/components/image-field.tsx
    - apps/web/src/components/image-drawer.tsx
    - apps/web/src/components/dish-form-view.tsx
    - apps/web/src/components/dish-carousel.tsx
    - apps/web/src/routes/_staff.m4.tsx
    - apps/web/src/routes/_staff.m6.tsx
    - apps/web/src/lib/image-draft.ts
    - apps/web/src/lib/admin.ts
    - apps/server/src/api/menu-routes.ts
  components:
    - menu-routes
    - MenuAdminScreen
    - MenuAdminView
    - IngredientsScreen
    - IngredientsView
    - ImageField
    - ImageDrawer
    - DishFormView
    - DishCarousel
    - image-draft (lib)
    - adminApi (lib)
shallow:
  paths:
    - apps/web/
    - apps/server/
    - packages/
    - scripts/
    - package.json
```
