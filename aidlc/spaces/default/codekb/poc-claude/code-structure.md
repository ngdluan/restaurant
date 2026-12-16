# Code Structure

## Bố cục (Bun workspaces: `apps/*`, `packages/*`)
| Đường dẫn | Loại | Nội dung |
|---|---|---|
| apps/server/src | app | `main.ts`, `server.ts`, `config.ts`, `bootstrap.ts`, `web.ts`, `secrets.ts`, `pixabay.ts`, `api/` (app, routes, menu-routes, ai-routes, pipeline, rate-limit, idempotency, uploads, limited-body, logger, admin-log, http, services), `ai/`, `realtime/` |
| apps/server/test | test | gồm `e2e/` (admin, web, shift, menu, skeleton), `sessions.test.ts`, `join-race.test.ts`, `admin-routes`, `user-management-routes`, `kitchen-access`, `uploads`, `menu-routes`... |
| apps/web | app | `src/routes/` (file-based), `src/components/`, `src/lib/`, `src/realtime/`, `src/styles.css`; `test/`; `dist/` là build output (git-ignored) |
| packages/contracts/src | lib | `index.ts` (hằng số ảnh, `JOIN_CODE_TTL_MS`, `UPLOAD_PREFIXES`, cookie), `schemas.ts`, `events.ts`, `errors.ts`, `roles.ts`, `actor.ts`, `avatar.ts`, `discount.ts` |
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

## Vùng phân tích sâu của intent `table-qr-popup-login-tab`: bàn, QR, đăng nhập, vào phiên (đọc trên cây làm việc, nền b64e3fa)
| Nhóm | Tệp | Dòng | Ghi chú |
|---|---|---|---|
| Màn Tables (M1) | `routes/_staff.m1.tsx` `TablesScreen` | 105 | lưới `m1-tables`; `openSession` (24-35) gọi `POST /sessions`, `saveJoin`, `navigate /m2/$sessionId`; `Link` QR `m1-qr-*` (67-74); Checkout `m1-checkout-*`; nút `m1-open-*` chỉ SA, M (`canManageSessions`); `useRealtime(["staff"])` làm mới danh sách |
| Trang QR (M2) | `routes/_staff.m2.$sessionId.tsx` `QrScreen` | 108 | `loadJoin`, `QRCode.toDataURL` 288 px, đếm ngược (`useNow(250)`), `m2-qr`, `m2-countdown`, `m2-new-qr`, `m2-back` |
| Popup mời (W1) | `components/waiter/InviteQrDialog.tsx` `InviteQrDialog` | 81 | `Dialog open` (`w1-invite-dialog`) + `InviteView`; tự gọi `POST .../join-codes` nếu `loadJoin` trống/hết hạn; nút Close `w1-invite-close`; dùng ở `ServiceScreen.tsx` (`invite` state, `onInvite`) |
| View mời | `components/invite-view.tsx` `InviteView`, `countdownAnnouncement`, `InviteState` | 79 | `c7-qr`, `c7-countdown`, `c7-new`, `c7-retry`, `c7-error`, `c7-live`; dùng bởi C7 và `InviteQrDialog` |
| Mời của khách (C7) | `routes/_guest.c7.tsx` `InviteScreen` | 71 | `POST /sessions/{guest.sessionId}/join-codes`, QR 256 px |
| Đăng nhập | `routes/index.tsx` `LoginScreen` | 75 | `POST /auth/login {username,password}` với `key: null`; `login-username`, `login-password`, `login-submit`, `login-error`; chuyển tới `HOME_PATH[me.home]` |
| Vào phiên | `routes/join.$code.tsx` `JoinScreen`, `reasonFor` | 138 | `GET|POST /join/{code}`; hộp chuyển phiên `join-switch*`; nút `join-start`; `saveGuestSession` |
| Layout nhân viên | `routes/_staff.tsx` `StaffLayout` | 99 | `GET /auth/me`, 401 -> `/`; nav theo `NAV_BY_ROLE` + `visibleSetupNav` |
| Lưu QR/phiên | `lib/join-store.ts` | 48 | `saveJoin/loadJoin` (`sessionStorage` `join:<id>`), `saveGuestSession/loadGuestSession/clearGuestSession` (`localStorage` `guest.session`) |
| Điều hướng, quyền (web) | `lib/staff.ts` | 61 | `HOME_PATH`, `NAV_BY_ROLE`, `SCREEN_NAME` (M1 = "Tables"), `canManageSessions`, `SETUP_NAV` (M7 = "Table setup") |
| Client API | `lib/api.ts` | 134 | `api<T>` (retry một lần với cùng key), `ApiError`, `errorText`, `notifySessionExpired` |
| Table setup (M7) | `routes/_staff.m7.tsx` / `components/tables-admin-view.tsx` | 114 / 213 | `formOpen`, `m7-add` qua `toolbarExtra`, `m7-form`, `QueryTable` |
| Tabs | `components/tabs.tsx` `Tabs`, `TabList`, `TabPanel` | 149 | điều khiển (`value`, `onValueChange`); `TabList` phải đặt trong từng `TabPanel` |
| Server: route | `apps/server/src/api/routes.ts` | 906 | auth/join (101-208), admin tables (336-376), `/tables`, `/sessions`, `join-codes` (379-441) |
| Server: miền | `packages/core/src/table-sessions/index.ts` `TableSessions`; `packages/core/src/staff-access/index.ts` `StaffAccess.login` | 389 | `openSession`, `createJoinCode`, `getJoinInfo`, `join`, `replayJoin`, `closeSession` |
| DB | `packages/db/src/schema/table-sessions.ts` (`tableSession`, `guestDevice`, `joinCode`); `floor-plan.ts` (`diningTable`) | 70 / 21 | xem api-documentation.md |
| UI | `packages/ui/src/field.tsx` `Dialog` | | `fixed inset-0 z-50`, Escape -> `onDismiss` |

Test liên quan: `apps/web/test/m7.test.tsx` (M7); `u4-ui.test.tsx` (C7, C6); `apps/server/test/sessions.test.ts`, `join-race.test.ts`. KHÔNG có test cho M1, M2, `InviteQrDialog` hay `LoginScreen`.

## apps/web: màn khách (lần quét trước, intent `customer-ui-polish`; đã hiện thực ở f28231d, số dòng cũ)
| Nhóm | Tệp | Ghi chú |
|---|---|---|
| Layout khách | `routes/_guest.tsx` `GuestLayout`; `components/guest-header.tsx` `GuestHeader` | header sticky nay do `GuestHeader` (tên quán + logo + nhãn bàn), `ConnectionBanner`, `Outlet` (`pb-20`), nav dưới fixed; `GuestContext` |
| Menu (C1/C1w) | `routes/_guest.c1.tsx` -> `components/menu-screen.tsx` `MenuScreen` | nhánh `wide` có cột Cart + History; nút "View cart" fixed |
| Giỏ (C3) | `routes/_guest.c3.tsx` `CartScreen` -> `cart-panel.tsx` `CartPanel` -> `cart-view.tsx` `CartView`, `addedByText` | dòng giỏ, Card tổng + `c3-send`, `Dialog` xác nhận |
| Món đã đặt (C4) | `routes/_guest.c4.tsx` `OrdersScreen` -> `orders-panel.tsx` `OrdersPanel` -> `orders-view.tsx` `OrdersView`, `sortHistory`, `decisionText` | thẻ món, Subtotal, Dialog, `Banner c4-flash` |
| Khác trong khu khách | `routes/c6.tsx` + `components/closed-view.tsx` (`ClosedView`, `parseReason`); `connection-banner.tsx` | `ClosedView` nhận `phone` từ `useShop` |
| Dữ liệu quán/theme | `lib/shop.tsx`: `DEFAULT_SHOP`, `loadShopOnce`, `refreshShop`, `applyTheme`, `shopInitial`, `ShopProvider`, `useShop`, `ShopMark` | bọc ở `routes/__root.tsx` |
| Ngữ cảnh/flash | `lib/guest.ts` (`GuestContext`, `useGuest`), `lib/flash.ts` (`setFlash`, `takeFlash`) | flash qua `sessionStorage` khóa `guest.flash` |
| Style | `styles.css` (Tailwind 4 + `@app/ui/theme.css`) | không CSS tuỳ chỉnh ngoài `body` |

Test (apps/web/test, markup tĩnh): `u4-ui.test.tsx`, `u7-ui.test.tsx`, `theme.test.tsx`, `guest-header.test.tsx`, `c1-realtime.test.tsx`, `no-raw-html.test.ts`; `packages/ui/test/*`.

## apps/web: các màn admin và bố cục thanh công cụ (intent `admin-page-layout`, lần quét trước; nay shallow)
| Màn | Route (state) | View | Ghi chú |
|---|---|---|---|
| Menu M4 | `routes/_staff.m4.tsx` | `components/menu-admin-view.tsx` `MenuAdminView` | `Tabs` Categories/Dishes; `categoryFormOpen`; hai `QueryTable` |
| Ingredients M6 | `routes/_staff.m6.tsx` | `components/ingredients-view.tsx` `IngredientsView`, `IngredientForm`, `BLANK_INGREDIENT`, `parseStock`, `ingredientBody`, `usedInText` | nút `m6-add` ẩn khi form mở |
| Users M9 | `routes/_staff.m9.tsx` (`UsersScreen`, `Tabs` Users/Permissions) | `accounts-screen.tsx` `AccountsScreen embedded` -> `accounts-view.tsx` `AccountsView`; `permissions-matrix-view.tsx` | A1 (`_staff.a1.tsx`) dùng cùng `AccountsScreen` |
| Dùng chung | | `query-table.tsx` `QueryTable` (`toolbarExtra`); `data-table-search.tsx`; `data-table.tsx`; `data-table-filters.tsx`; `pagination.tsx`; `lib/data-table-search.ts`; `lib/admin.ts`; `lib/account-rules.ts` | |

Test admin: `m7.test.tsx`, `m6.test.tsx`, `m4.test.tsx`, `menu-admin-tabs.test.tsx`, `a1.test.tsx`, `user-management.test.tsx`, `data-table.test.tsx`, `kitchen-access-view.test.tsx`.

## Hồ sơ và tài khoản (intent `profile-account-redesign`, lần trước; shallow)
| Nhóm | Tệp |
|---|---|
| Trang Profile | `routes/_staff.profile.tsx`: `ProfileScreen`; `components/profile-view.tsx`: `ProfileView`, `PasswordForm` |
| Menu người dùng | `components/user-menu.tsx`, `components/avatar.tsx` |
| Luật tài khoản (web) | `lib/account-rules.ts`: `creatableRoles`, `rowActions`, `FORBIDDEN_TEXT` |
| Route server | `apps/server/src/api/routes.ts`: `/auth/*`, `/admin/accounts`, `/me/password`, `/me/avatar`, `/admin/permissions` |
| Core | `packages/core/src/staff-access/{index,admin,avatar,permissions,sessions}.ts` |
| Schema, contracts | `packages/db/src/schema/staff-access.ts`; `packages/contracts/src/{schemas,roles}.ts` |

## apps/web: M4, M6, form ảnh (shallow)
`image-field.tsx`; `image-drawer.tsx` (`submitPixabaySearch`); `dish-form-view.tsx` (`grid gap-4 lg:grid-cols-2`) và `dish-carousel.tsx`; `drawer.tsx` (vaul, Portal); `lib/image-draft.ts`.

## apps/web: nhóm còn lại (chỉ lướt)
Màn sửa món `dish-form-screen.tsx` + `dish-form-view.tsx`; AI `components/assistant/*`, `lib/ai-fill.ts`; `dish-card.tsx`, `suggestions.tsx`, `table.tsx`, `popover.tsx`, `overflow-menu.tsx`; bếp `kitchen/*`; phục vụ `waiter/*` (`ServiceScreen`, `SessionList`, `SessionDetail`); thanh toán `checkout/*`.
