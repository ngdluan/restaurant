# Code Structure

## Bố cục (Bun workspaces: `apps/*`, `packages/*`)
| Đường dẫn | Loại | Nội dung |
|---|---|---|
| apps/server/src | app | `main.ts`, `server.ts`, `config.ts`, `bootstrap.ts`, `web.ts`, `secrets.ts`, `pixabay.ts`, `api/` (app, routes, menu-routes, ai-routes, pipeline, rate-limit, idempotency, uploads, limited-body, logger, admin-log, http, services), `ai/` (index, deepseek, google), `realtime/` |
| apps/server/test | test | gồm `e2e/` (admin, web, shift, menu, skeleton), `pixabay.test.ts`, `uploads.test.ts`, `dish-image-variants.test.ts`, `menu-routes.test.ts`, `category-ai-fill.test.ts`, `dish-edit-routes.test.ts`... |
| apps/web | app | `src/routes/` (file-based), `src/components/`, `src/lib/`, `src/realtime/`; `dist/` là build output (git-ignored) |
| packages/contracts/src | lib | `index.ts` (hằng số: `DISH_IMAGE_*`, `UPLOAD_PREFIXES`, `UPLOAD_EXTENSIONS`), `schemas.ts`, events, errors, roles, actor |
| packages/core/src | lib | bounded context: admin, ai-assistant, checkout, floor-plan, kitchen-workflow, menu-catalog (`admin-dishes`, `admin-categories`, `admin-ingredients`, `dish-image`, `dish-image-urls`), ordering, recommendations, shared-cart, shop-profile, staff-access, table-sessions, uploads (`files`, `images`), demo-setup |
| packages/db | lib | `src/schema/*` (menu-catalog.ts: category, dish, ingredient), `ensure-name-keys.ts`, `drizzle/0000..0005` |
| packages/ui | lib | `components.tsx` (Button, `buttonVariants`, Card, Badge, Input, Textarea, Label, Banner), `field.tsx`, `icon-button.tsx`, `action-icons.ts`, `utils.ts`, `theme.css`; `test/` |
| scripts | tooling | `demo.ts`, `db-migrate.ts`, seed, reset-password, scan-secrets... |
| gốc repo | cấu hình | package.json, turbo.json, bunfig.toml, biome.json, tsconfig.base.json, `.env.example` |

## Script gốc (package.json)
`lint`, `format`, `typecheck`, `test`, `build`, `verify` (lint + typecheck + test + build + scan-secrets), `dev`, `demo`, `start`, `db:migrate`, `db:generate`, `seed`, `reset-password`.

## Mẫu mã
- Route khai báo bằng `defineRoute({method, path, op, auth, idempotency, bodyKind, prepare, write, cleanup})`; ghi chạy trong transaction; upload dùng `prepare` ngoài transaction.
- Cấu hình: `CONFIG_VARS` + `loadConfig(env)` thuần; khoá API đọc riêng bằng `loadAssistantSecrets`.
- Đặt tên TypeScript chuẩn; comment đầu tệp giải thích mục đích kèm mã BR/AC.

## apps/web (vùng phân tích sâu của intent `dish-edit-redesign`)
| Nhóm | Tệp |
|---|---|
| Route | `_staff.m4` (thực đơn + danh mục), `_staff.m5` (thêm món), `_staff.m5_.$dishId` (sửa món), `_staff.m6` (nguyên liệu) |
| Màn sửa món | `components/dish-form-screen.tsx` (trạng thái form, ảnh, AI fill, lưu hai bước) + `dish-form-view.tsx` (`DishForm`, `dishBody`, `parseWhole`, `DiscountPreview`, `DishFormView`) |
| Thực đơn/danh mục | `menu-admin-view.tsx`: bảng danh mục (rename, lên/xuống, xoá) và bảng món |
| Nguyên liệu | `ingredients-view.tsx`: bảng + form |
| AI | `components/assistant/FillWithAiButton`, `AiSuggestedTag`; `lib/ai-fill.ts` (`requestFill`, `applyFill`, `editedFields`, `AI_FIELD_LABELS`) |
| lib | `admin.ts` (`adminApi`, `checkDishImageFile`, `dishImageErrorText`, `fieldErrors`), `api.ts`, `hooks.ts` (`useAsync`) |
| Bảng dùng chung | `data-table.tsx`, `query-table.tsx`, `table.tsx`, `popover.tsx`, `pagination.tsx`, `data-table-search/filters.tsx` |

Mẫu: `*View` thuần nhận props + Screen/route dùng `useAsync` + `adminApi`; khoá test bằng `data-testid`. Form dùng `Field`/`Input`/`Textarea` của `@app/ui`.

## apps/web: menu M4, danh mục, Drawer ảnh (vùng phân tích sâu của intent `category-edit-form`, commit bda241b)
| Nhóm | Tệp (số dòng) |
|---|---|
| Route + state | `routes/_staff.m4.tsx` (162): state form danh mục, `submitCategory` (66-88), `resetCategoryForm` (57-64), `aiFillCategory` (91-104), `onEditCategory` (139-147), `onCancelCategory` (148-151) |
| View | `components/menu-admin-view.tsx` (487): `tab` `useState("categories")` (94), `Tabs` (345-461), form danh mục (357-426), bảng danh mục (429-439), bảng món (448-459), `Dialog` xoá món (463-484) |
| Ảnh đơn | `components/image-field.tsx` (98): `ImageField` + `ImageDrawer` (86-95) |
| Drawer ảnh | `components/image-drawer.tsx` (498): `CurrentImages`, `UploadPanel`, `PixabayPanel` (223-376, form 276-299), `ImageDrawerBody` (382-463), `ImageDrawer` (466-495), `coverOf` |
| Primitive | `components/drawer.tsx` (vaul, Portal ở 37), `components/tabs.tsx` |
| Draft ảnh | `lib/image-draft.ts` (258): thuần, không DOM; `applySingleImage` (241-257) |
| Vị trí Drawer ở M5 | `components/dish-form-view.tsx:326-336` (ngoài `<form>` 179-326) |
Test liên quan: `test/m4.test.tsx`, `test/menu-admin-tabs.test.tsx`, `test/image-drawer.test.tsx`, `test/dish-edit.test.tsx`, `test/m6.test.tsx`: đều dùng `renderToStaticMarkup`, không mô phỏng tương tác.
