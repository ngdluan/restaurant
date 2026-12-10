# Code Structure

## Bố cục (Bun workspaces: `apps/*`, `packages/*`)
| Đường dẫn | Loại | Nội dung |
|---|---|---|
| apps/server/src | app | `main.ts`, `server.ts`, `config.ts`, `bootstrap.ts`, `web.ts`, `secrets.ts`, `pixabay.ts`, `api/` (app, routes, menu-routes, ai-routes, pipeline, rate-limit, idempotency, uploads, limited-body, logger, admin-log, http, services), `ai/` (index, deepseek, google), `realtime/` |
| apps/server/test | test | gồm `e2e/` (admin, web, shift, menu, skeleton), `pixabay.test.ts`, `uploads.test.ts`, `menu-routes.test.ts`, `category-ai-fill.test.ts`, `dish-edit-routes.test.ts`... |
| apps/web | app | `src/routes/` (file-based), `src/components/`, `src/lib/`, `src/realtime/`; `dist/` là build output (git-ignored) |
| packages/contracts/src | lib | `index.ts` (hằng số ảnh, `UPLOAD_PREFIXES`), `schemas.ts`, events, errors, roles, actor |
| packages/core/src | lib | bounded context: admin, ai-assistant, checkout, floor-plan, kitchen-workflow, menu-catalog (`admin-dishes`, `admin-categories`, `admin-ingredients`, `dish-image`...), ordering, recommendations, shop-profile, staff-access, table-sessions, uploads, demo-setup |
| packages/db | lib | `src/schema/*` (menu-catalog.ts: category, dish, ingredient), `ensure-name-keys.ts`, `drizzle/0000..0006` |
| packages/ui | lib | `components.tsx` (Button, `buttonVariants`, Card, Badge, Input, Textarea, Label, Banner), `field.tsx` (Field, Dialog), `icon-button.tsx`, `action-icons.ts`, `utils.ts`, `theme.css` |
| scripts | tooling | `demo.ts`, `db-migrate.ts`, seed, reset-password, scan-secrets... |
| gốc repo | cấu hình | package.json, turbo.json, bunfig.toml, biome.json, tsconfig.base.json, `.env.example` |

## Script gốc (package.json)
`lint`, `format`, `typecheck`, `test`, `build`, `verify` (lint + typecheck + test + build + scan-secrets), `dev`, `demo`, `start`, `db:migrate`, `db:generate`, `seed`, `reset-password`.

## Mẫu mã
- Route khai báo bằng `defineRoute({method, path, op, auth, idempotency, bodyKind, prepare, write, cleanup})`; ghi chạy trong transaction; upload dùng `prepare` ngoài transaction.
- Cấu hình: `CONFIG_VARS` + `loadConfig(env)` thuần; khoá API đọc riêng bằng `loadAssistantSecrets`.
- Đặt tên TypeScript chuẩn; comment đầu tệp giải thích mục đích kèm mã BR/AC/FR.

## apps/web: menu M4, nguyên liệu M6, form ảnh (vùng phân tích sâu của intent `ingredient-category-form`, commit 40a5050)
| Nhóm | Tệp (số dòng) |
|---|---|
| Route + state danh mục | `routes/_staff.m4.tsx` (175): `name`, `description`, `image`, `editing`, `editingImage`, `formOpen`; `submitCategory` (69-91), `resetCategoryForm` (59-67), `aiFillCategory` (94-107), `onEditCategory` (151-160) |
| View thực đơn | `components/menu-admin-view.tsx` (503): `tab` mặc định `"dishes"` (99), form danh mục (368-443), `categoryColumns` (135-193), `dishColumns` (194-338) |
| Route + state nguyên liệu | `routes/_staff.m6.tsx`: `form`, `image`, `editing`, `editingImage`, `formOpen`; `submit` (lưu JSON rồi `applySingleImage`), `closeForm` |
| View nguyên liệu | `components/ingredients-view.tsx` (258): `IngredientForm`, `BLANK_INGREDIENT`, `parseStock`, `ingredientBody`, `IngredientsView` (form 187-244) |
| Ảnh đơn | `components/image-field.tsx` (98): `ImageField` + `ImageDrawer` nội bộ |
| Drawer ảnh | `components/image-drawer.tsx` (505): `CurrentImages`, `UploadPanel`, `submitPixabaySearch` (227), `PixabayPanel`, `ImageDrawerBody`, `ImageDrawer` (473), `coverOf` |
| Bố cục tham chiếu | `components/dish-form-view.tsx` (339): `grid gap-4 lg:grid-cols-2` (180); `components/dish-carousel.tsx`: ô "Upload image" là `<button>` (62-75) |
| Primitive | `components/drawer.tsx` (vaul, Portal), `components/tabs.tsx` |
| Draft ảnh | `lib/image-draft.ts` (257): `ImageDraft {items, max}`, `draftFromSingle`, `removeImage`, `blobUrls`, `applySingleImage` |
| API client | `lib/admin.ts` (162): `adminApi.listCategories/createCategory/patchCategory/deleteCategory/setCategoryImage/clearCategoryImage/aiFillCategory`, `*Ingredient*`, `fieldErrors` |
Mẫu: `*View` thuần nhận props + Screen/route dùng `useAsync` + `adminApi`; khoá test bằng `data-testid`. Form dùng `Field`/`Input`/`Textarea` của `@app/ui`. Test liên quan: `test/m4.test.tsx`, `test/m6.test.tsx`, `test/menu-admin-tabs.test.tsx`, `test/image-drawer.test.tsx`, `test/dish-edit.test.tsx`: đều dùng `renderToStaticMarkup`.

## apps/web: nhóm còn lại (chỉ lướt)
Màn sửa món `components/dish-form-screen.tsx` + `dish-form-view.tsx`; AI `components/assistant/*`, `lib/ai-fill.ts`; bảng dùng chung `data-table.tsx`, `query-table.tsx`, `table.tsx`, `popover.tsx`, `pagination.tsx`; bếp `kitchen/*`; phục vụ `waiter/*`; thanh toán `checkout/*`.
