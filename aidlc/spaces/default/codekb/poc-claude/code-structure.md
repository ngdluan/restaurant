# Code Structure

## Bố cục (Bun workspaces: `apps/*`, `packages/*`)
| Đường dẫn | Loại | Nội dung |
|---|---|---|
| apps/server/src | app | `main.ts`, `server.ts`, `config.ts`, `bootstrap.ts`, `web.ts`, `secrets.ts`, `pixabay.ts`, `api/` (app, routes, menu-routes, ai-routes, pipeline, rate-limit, idempotency, uploads, limited-body, logger, admin-log, http, services), `ai/`, `realtime/` |
| apps/server/test | test | gồm `e2e/` (admin, web, shift, menu, skeleton), `admin-routes`, `user-management-routes`, `kitchen-access`, `uploads`, `menu-routes`... |
| apps/web | app | `src/routes/` (file-based), `src/components/`, `src/lib/`, `src/realtime/`, `src/styles.css`; `test/`; `dist/` là build output (git-ignored) |
| packages/contracts/src | lib | `index.ts` (hằng số ảnh, `UPLOAD_PREFIXES`, cookie), `schemas.ts`, `events.ts`, `errors.ts`, `roles.ts`, `actor.ts`, `avatar.ts`, `discount.ts` |
| packages/core/src | lib | bounded context: ai-assistant, checkout, floor-plan, kitchen-workflow, menu-catalog, ordering, recommendations, shop-profile, staff-access, table-sessions, uploads, demo-setup; `admin-guard.ts` |
| packages/db | lib | `src/schema/*`, `ensure-name-keys.ts`, `drizzle/0000..0007` |
| packages/ui | lib | `components.tsx` (Button, Card, Badge, StatusBadge, Input, Textarea, Label, Banner), `field.tsx` (Field, Dialog), `icon-button.tsx`, `action-icons.ts`, `utils.ts` (`cn`, `formatMoney`, `formatCountdown`), `theme.css`; `test/` |
| scripts | tooling | `demo.ts`, `db-migrate.ts`, seed, `reset-password.ts` (CLI), scan-secrets... |
| gốc repo | cấu hình | package.json, turbo.json, bunfig.toml, biome.json, tsconfig.base.json, `.env.example` |

## Script gốc (package.json)
`lint`, `format`, `typecheck`, `test`, `build`, `verify` (lint + typecheck + test + build + scan-secrets), `dev`, `demo`, `start`, `db:migrate`, `db:generate`, `seed`, `reset-password`.

## Mẫu mã
- Route khai báo bằng `defineRoute({method, path, op, auth, idempotency, bodyKind, prepare, write, cleanup})`; ghi chạy trong transaction; việc chậm (băm mật khẩu, xử lý ảnh) ở `prepare` ngoài transaction.
- Cấu hình: `CONFIG_VARS` + `loadConfig(env)` thuần; khoá API đọc riêng bằng `loadAssistantSecrets`.
- Web: route giữ/gọi hành vi (`*Panel`, `*Screen`) và `*View` thuần nhận props; khoá test bằng `data-testid`.
- Đặt tên TypeScript chuẩn; comment đầu tệp giải thích mục đích kèm mã BR/AC/FR.

## apps/web: màn khách (vùng phân tích sâu của intent `customer-ui-polish`; số dòng đo trên cây làm việc)
| Nhóm | Tệp | Dòng | Ghi chú |
|---|---|---|---|
| Layout khách | `routes/_guest.tsx` `GuestLayout` | 86 | header sticky (dòng 55-62), `ConnectionBanner`, `Outlet` (`pb-20`), nav dưới fixed (70-83); `GuestContext` |
| Menu (C1/C1w) | `routes/_guest.c1.tsx` -> `components/menu-screen.tsx` `MenuScreen` | 9 / 266 | nhánh `wide` có cột Cart + History; nút "View cart" fixed `bottom-16` |
| Giỏ (C3) | `routes/_guest.c3.tsx` `CartScreen` -> `components/cart-panel.tsx` `CartPanel` -> `components/cart-view.tsx` `CartView`, `addedByText` | 17 / 212 / 198 | dòng giỏ 60-143; Card tổng + nút `c3-send` 146-168; `Dialog` xác nhận 169-192 |
| Món đã đặt (C4) | `routes/_guest.c4.tsx` `OrdersScreen` -> `components/orders-panel.tsx` `OrdersPanel` -> `components/orders-view.tsx` `OrdersView`, `sortHistory`, `decisionText` | 14 / 124 / 221 | thẻ món 87-156; Subtotal 161-168; Dialog 169-218; `Banner c4-flash` 62-66 |
| Khác trong khu khách | `routes/c6.tsx` + `components/closed-view.tsx` (`ClosedView`, `parseReason`); `routes/_guest.c7.tsx` (QR mời); `routes/join.$code.tsx`; `components/connection-banner.tsx` | | `ClosedView` nhận `phone` từ `useShop` |
| Dữ liệu quán/theme | `lib/shop.tsx`: `DEFAULT_SHOP`, `loadShopOnce`, `refreshShop`, `applyTheme`, `shopInitial`, `ShopProvider`, `useShop`, `ShopMark` | 91 | bọc ở `routes/__root.tsx` |
| Ngữ cảnh/flash | `lib/guest.ts` (`GuestContext`, `useGuest`), `lib/flash.ts` (`setFlash`, `takeFlash`), `lib/join-store.ts` (`loadGuestSession`, `clearGuestSession`) | 26 / 20 | flash qua `sessionStorage` khóa `guest.flash` |
| Primitive dùng | `@app/ui`: `Card`, `Button`, `Input`, `Banner`, `Dialog`, `IconButton`, `StatusBadge`, `formatMoney`, `ACTION_ICONS` (đọc, ngoài tập snapshot) | | xem component-inventory.md |
| Style | `styles.css` (Tailwind 4 + `@app/ui/theme.css`), token ở `packages/ui/src/theme.css` | | không CSS tuỳ chỉnh ngoài `body` |

Test (apps/web/test, markup tĩnh): `u4-ui.test.tsx` (C3 cart, C4 cancel, C7, C6, C1w), `u7-ui.test.tsx` (CartView với gợi ý), `theme.test.tsx` (shop/theme), `c1-realtime.test.tsx`, `no-raw-html.test.ts`; `packages/ui/test/*`.

## apps/web: các màn admin và bố cục thanh công cụ (intent `admin-page-layout`, lần quét trước; nay shallow, số dòng cũ)
| Màn | Route (state) | View | Ghi chú |
|---|---|---|---|
| Menu M4 | `routes/_staff.m4.tsx` | `components/menu-admin-view.tsx` `MenuAdminView` | `Tabs` Categories/Dishes; `categoryFormOpen`; hàng nút Add riêng trong từng `TabPanel`; hai `QueryTable` |
| Ingredients M6 | `routes/_staff.m6.tsx` | `components/ingredients-view.tsx` `IngredientsView`, `IngredientForm`, `BLANK_INGREDIENT`, `parseStock`, `ingredientBody`, `usedInText` | nút `m6-add` ẩn khi form mở |
| Table setup M7 | `routes/_staff.m7.tsx` | `components/tables-admin-view.tsx` `TablesAdminView`, `TableForm`, `BLANK_TABLE`, `parseSeats`, `tableBody`, `deleteMessage`, `IN_USE_TEXT` | form `m7-form` luôn hiện (lần quét trước) |
| Users M9 | `routes/_staff.m9.tsx` (`UsersScreen`, `Tabs` Users/Permissions) | `components/accounts-screen.tsx` `AccountsScreen embedded` -> `accounts-view.tsx` `AccountsView`, `AddForm`, `EditForm`; `permissions-matrix-view.tsx` | A1 (`routes/_staff.a1.tsx`) dùng cùng `AccountsScreen` |
| Dùng chung | | `components/tabs.tsx` `Tabs`, `TabPanel`, `TabDef`; `query-table.tsx` `QueryTable` (`toolbarExtra`...); `data-table-search.tsx`; `data-table.tsx`; `data-table-filters.tsx`; `pagination.tsx`; `lib/data-table-search.ts`; `lib/admin.ts`; `lib/account-rules.ts`; `lib/staff.ts` | |

Test admin: `m7.test.tsx`, `m6.test.tsx`, `m4.test.tsx`, `menu-admin-tabs.test.tsx`, `a1.test.tsx`, `user-management.test.tsx`, `data-table.test.tsx`, `kitchen-access-view.test.tsx`.

## Hồ sơ và tài khoản (intent `profile-account-redesign`, lần trước; shallow)
| Nhóm | Tệp |
|---|---|
| Trang Profile | `routes/_staff.profile.tsx`: `ProfileScreen`; `components/profile-view.tsx`: `ProfileView`, `PasswordForm` |
| Menu người dùng | `components/user-menu.tsx`, `components/avatar.tsx` |
| Luật tài khoản (web) | `lib/account-rules.ts`: `creatableRoles`, `rowActions`, `FORBIDDEN_TEXT` |
| Ngữ cảnh và API client | `lib/staff.ts`, `lib/admin.ts` |
| Route server | `apps/server/src/api/routes.ts`: `/auth/*`, `/admin/accounts`, `/me/password`, `/me/avatar`, `/admin/permissions` |
| Core | `packages/core/src/staff-access/{index,admin,avatar,permissions,sessions}.ts` |
| Schema, contracts | `packages/db/src/schema/staff-access.ts`; `packages/contracts/src/{schemas,roles}.ts` |
Tệp phía server và core chưa đọc lại; số dòng cũ đã bỏ vì có thay đổi chưa commit.

## apps/web: M4, M6, form ảnh (shallow)
`image-field.tsx`; `image-drawer.tsx` (`submitPixabaySearch`); bố cục tham chiếu `dish-form-view.tsx` (`grid gap-4 lg:grid-cols-2`) và `dish-carousel.tsx`; primitive `drawer.tsx` (vaul, Portal); `lib/image-draft.ts`.

## apps/web: nhóm còn lại (chỉ lướt)
Màn sửa món `dish-form-screen.tsx` + `dish-form-view.tsx`; AI `components/assistant/*`, `lib/ai-fill.ts`; `dish-card.tsx`, `suggestions.tsx`, `table.tsx`, `popover.tsx`, `overflow-menu.tsx`; bếp `kitchen/*`; phục vụ `waiter/*`; thanh toán `checkout/*`.
