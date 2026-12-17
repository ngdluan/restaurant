# Code Structure

## Bố cục (Bun workspaces: `apps/*`, `packages/*`)
| Đường dẫn | Loại | Nội dung |
|---|---|---|
| apps/server/src | app | `main.ts`, `server.ts`, `config.ts`, `bootstrap.ts`, `web.ts`, `secrets.ts`, `pixabay.ts`, `api/` (app, routes, menu-routes, ai-routes, pipeline, rate-limit, idempotency, uploads, limited-body, logger, admin-log, http, services), `ai/`, `realtime/` |
| apps/server/test | test | gồm `e2e/`, `sessions.test.ts`, `join-race.test.ts`, `admin-routes`, `user-management-routes`, `kitchen-access`, `uploads`, `menu-routes`... |
| apps/web | app | `src/routes/` (file-based), `src/components/`, `src/lib/`, `src/realtime/`, `src/styles.css`; `test/`; `dist/` là build output (git-ignored) |
| packages/contracts/src | lib | `index.ts` (hằng số ảnh, `JOIN_CODE_TTL_MS`, `UPLOAD_PREFIXES`, cookie), `schemas.ts`, `events.ts`, `errors.ts`, `roles.ts`, `actor.ts`, `avatar.ts`, `discount.ts` |
| packages/core/src | lib | bounded context: ai-assistant, checkout, floor-plan, kitchen-workflow, menu-catalog, ordering, recommendations, shop-profile, staff-access, table-sessions, uploads, demo-setup; `admin-guard.ts` |
| packages/db | lib | `src/schema/*`, `ensure-name-keys.ts`, `drizzle/0000..0007` |
| packages/ui | lib | `components.tsx` (Button, Card, Badge, StatusBadge, Input, Textarea, Label, Banner), `field.tsx` (Field, Dialog), `icon-button.tsx`, `action-icons.ts`, `utils.ts`, `theme.css`; `test/` |
| scripts | tooling | `demo.ts`, `db-migrate.ts`, seed, `reset-password.ts`, scan-secrets... |
| gốc repo | cấu hình | package.json, turbo.json, bunfig.toml, biome.json, tsconfig.base.json, `.env.example` |

## Script gốc (package.json)
`lint`, `format`, `typecheck`, `test`, `build`, `verify` (lint + typecheck + test + build + scan-secrets), `dev`, `demo`, `start`, `db:migrate`, `db:generate`, `seed`, `reset-password`.

## Mẫu mã
- Route khai báo bằng `defineRoute({method, path, op, auth, idempotency, bodyKind, prepare, write, cleanup})`; ghi chạy trong transaction; việc chậm ở `prepare` ngoài transaction.
- Cấu hình: `CONFIG_VARS` + `loadConfig(env)` thuần; khoá API đọc riêng bằng `loadAssistantSecrets`.
- Web: route giữ/gọi hành vi (`*Panel`, `*Screen`) và `*View` thuần nhận props; khoá test bằng `data-testid`.
- Đặt tên TypeScript chuẩn; comment đầu tệp giải thích mục đích kèm mã BR/AC/FR (JSDoc ngắn trên component).

## Vùng phân tích sâu của intent `guest-table-menu`: khu khách, header, chia sẻ phiên (nền ee1333a)
| Nhóm | Tệp | Dòng | Ghi chú |
|---|---|---|---|
| Header khách | `components/guest-header.tsx` `GuestHeader({tableLabel})` | 28 | `header.sticky.top-0.z-10`; `ShopMark` + `guest-shop-name`; nhãn bàn `span.rounded-full.bg-muted` `guest-label` (không bấm được); đặt `document.title`; không biết `sessionId` |
| Layout khách | `routes/_guest.tsx` `GuestLayout` | 80 | `loadGuestSession`, `useRealtime`, `GuestContext`, `<GuestHeader tableLabel={info.label} />`, nav Menu/Cart/Orders; chưa có phiên thì hiện "Scan the QR code" |
| Ngữ cảnh khách | `lib/guest.ts` `GuestContext`, `useGuest`, `GuestState` | 30 | có `sessionId`, `label`, `deviceLabel` |
| Popup mời | `components/waiter/InviteQrDialog.tsx` `InviteQrDialog({sessionId,label,onClose})` | 92 | `Dialog` `w1-invite-dialog` title `Invite to <label>`; `loadJoin` còn hạn thì dùng, ngược lại `POST .../join-codes` + `saveJoin`; `onDismiss=onClose`; nút `w1-invite-close` |
| View mời | `components/invite-view.tsx` `InviteView`, `countdownAnnouncement`, `formatShortCode` | 136 | `c7-qr`, `c7-short-code`, `c7-copy-code`, `c7-link`, `c7-copy-link`, `c7-countdown`, `c7-new`, `c7-retry`, `c7-error`, `c7-live` |
| Trang mời của khách | `routes/_guest.c7.tsx` `InviteScreen` | 71 | cùng lời gọi, nhưng không có liên kết tới `/c7` trong nav; lặp logic với popup |
| Lưu QR/phiên | `lib/join-store.ts` | 50 | `StoredJoin {joinUrl, shortCode?, expiresAt}`; `saveJoin/loadJoin` (sessionStorage `join:<id>`); `saveGuestSession/loadGuestSession/clearGuestSession` (localStorage `guest.session`) |
| Dropdown có sẵn | `components/popover.tsx` `Popover`, `PopoverTrigger`, `PopoverContent`; `components/overflow-menu.tsx` `OverflowMenu`, `OverflowItem` | 93 / 70 | `OverflowMenu` có trigger là nút "..." icon, mục `{id,label,icon,onSelect,disabled,danger,testId}`, `role="dialog"` cho `PopoverContent`; chưa có menu với trigger là chữ |
| Server: route | `apps/server/src/api/routes.ts` | ~906 | `POST /sessions/{sessionId}/join-codes` (~435-452), `GET|POST /join/{code}` (~133-195), `replayWithNewCode` |
| Server: giới hạn | `apps/server/src/api/pipeline.ts` `enforceRateLimit` | | thêm `jc:<kind>:<id>` `JOIN_CODES_PER_MINUTE` cho `join-codes` |
| Server: miền | `packages/core/src/table-sessions/index.ts` `TableSessions.createJoinCode`, `issueJoinCode`, `findCode` | 389 | thiết bị khách khác phiên -> `FORBIDDEN`; phiên đóng -> `SESSION_CLOSED` |
| Contracts | `packages/contracts/src/schemas.ts` `JoinCodeResultSchema`; `roles.ts` hàng `X_ROLES` | | `{joinUrl, shortCode, expiresAt}`; `["SA","M","W","G"]` |
| UI | `packages/ui/src/field.tsx` `Dialog` | | `fixed inset-0 z-50`, Escape -> `onDismiss` |

Test liên quan: `apps/web/test/guest-header.test.tsx` (header, markup tĩnh, không router); `home-invite.test.tsx` và `u4-ui.test.tsx` (`InviteView` `c7-*`); `apps/server/test/sessions.test.ts`, `join-race.test.ts`. Chưa có test cho `InviteQrDialog` hay `OverflowMenu`.

## Vùng đã quét trước (shallow)
- Staff Tables/QR/đăng nhập/vào phiên (`table-qr-popup-login-tab`): `routes/_staff.m1.tsx`, `_staff.m2.$sessionId.tsx`, `index.tsx`, `join.$code.tsx`, `_staff.tsx`, `lib/staff.ts`, `lib/api.ts`, `components/tabs.tsx`, `tables-admin-view.tsx`; `packages/db/src/schema/{table-sessions,floor-plan}.ts`.
- Màn khách khác: `_guest.c1/c3/c4`, `menu-screen.tsx`, `cart-panel.tsx` -> `cart-view.tsx`, `orders-panel.tsx` -> `orders-view.tsx`, `routes/c6.tsx` + `closed-view.tsx`, `lib/shop.tsx`, `lib/flash.ts`, `styles.css`. Test markup tĩnh: `u4-ui`, `u7-ui`, `theme`, `c1-realtime`, `no-raw-html`.
- Admin (`admin-page-layout`): M4 `menu-admin-view.tsx`, M6 `ingredients-view.tsx`, M7 `tables-admin-view.tsx`, M9 `accounts-screen.tsx`/`accounts-view.tsx`/`permissions-matrix-view.tsx`, `query-table.tsx`, `data-table*.tsx`, `pagination.tsx`, `lib/admin.ts`, `lib/account-rules.ts`.
- Hồ sơ: `routes/_staff.profile.tsx`, `profile-view.tsx`, `user-menu.tsx`, `avatar.tsx`; core `staff-access/{index,admin,avatar,permissions,sessions}.ts`.
- Ảnh/form: `image-field.tsx`, `image-drawer.tsx`, `dish-form-view.tsx`, `dish-carousel.tsx`, `drawer.tsx`, `lib/image-draft.ts`. Bếp `kitchen/*`, phục vụ `waiter/*`, thanh toán `checkout/*`, AI `assistant/*`.
