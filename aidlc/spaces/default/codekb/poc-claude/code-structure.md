# Code Structure

## Bố cục (Bun workspaces: `apps/*`, `packages/*`)
| Đường dẫn | Loại | Nội dung |
|---|---|---|
| apps/server/src | app | `main.ts`, `server.ts`, `config.ts`, `bootstrap.ts`, `web.ts`, `secrets.ts`, `api/` (app, routes, menu-routes, ai-routes, pipeline, rate-limit, idempotency, uploads, limited-body, logger), `ai/` (index, deepseek, google), `realtime/` |
| apps/server/test | test | 43 mục, gồm `e2e/` (uploads, dish-image-variants, menu-routes, ai-routes...) |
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
| Màn sửa món | `components/dish-form-screen.tsx` (180 dòng: trạng thái form, ảnh, AI fill, lưu hai bước) + `dish-form-view.tsx` (320 dòng: `DishForm`, `dishBody`, `parseWhole`, `DiscountPreview`, `DishFormView`) |
| Thực đơn/danh mục | `menu-admin-view.tsx` (380 dòng): bảng danh mục (rename, lên/xuống, xoá) và bảng món |
| Nguyên liệu | `ingredients-view.tsx` (161 dòng): bảng + form `{name, unit}` |
| AI | `components/assistant/FillWithAiButton`, `AiSuggestedTag`; `lib/ai-fill.ts` (`requestFill`, `applyFill`, `editedFields`, `AI_FIELD_LABELS`) |
| lib | `admin.ts` (`adminApi`, `checkDishImageFile`, `dishImageErrorText`, `fieldErrors`), `api.ts`, `hooks.ts` (`useAsync`) |
| Bảng dùng chung | `data-table.tsx`, `query-table.tsx`, `table.tsx`, `popover.tsx`, `pagination.tsx`, `data-table-search/filters.tsx` |

Mẫu: `*View` thuần nhận props + Screen/route dùng `useAsync` + `adminApi`; khoá test bằng `data-testid`. Form dùng `Field`/`Input`/`Textarea` của `@app/ui`, `<select>` HTML gốc cho danh mục, hộp kiểm cho nguyên liệu, `<input type=file>` cho ảnh. Chưa có Drawer/Dialog dùng chung (chỉ `session-expired-dialog`, `ConfirmCheckoutDialog`...).
