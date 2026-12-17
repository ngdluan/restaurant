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
| packages/ui | lib | `components.tsx` (Button, Card, Badge, StatusBadge, Input, Textarea, Label, Banner), `field.tsx` (Field, Dialog), `icon-button.tsx`, `action-icons.ts`, `utils.ts`, `theme.css`; `test/` (`button-variants`, `contrast`, `field`, `icon-button`) |
| scripts | tooling | `demo.ts`, `db-migrate.ts`, seed, `reset-password.ts`, scan-secrets... |
| gốc repo | cấu hình | package.json, turbo.json, bunfig.toml, biome.json, tsconfig.base.json, `.env.example` |

## Script gốc (package.json)
`lint`, `format`, `typecheck`, `test`, `build`, `verify` (lint + typecheck + test + build + scan-secrets), `dev`, `demo`, `start`, `db:migrate`, `db:generate`, `seed`, `reset-password`.

## Mẫu mã
- Route khai báo bằng `defineRoute({method, path, op, auth, idempotency, bodyKind, prepare, write, cleanup})`; ghi chạy trong transaction; việc chậm ở `prepare` ngoài transaction.
- Cấu hình: `CONFIG_VARS` + `loadConfig(env)` thuần; khoá API đọc riêng bằng `loadAssistantSecrets`.
- Web: route giữ/gọi hành vi (`*Panel`, `*Screen`) và `*View` thuần nhận props; khoá test bằng `data-testid`.
- Đặt tên TypeScript chuẩn; comment đầu tệp giải thích mục đích kèm mã BR/AC/FR (JSDoc ngắn trên component).

## Vùng phân tích sâu của intent `share-popup-fit`: `Dialog`/`Drawer` và popup chia sẻ phiên (nền 5300d89)
| Nhóm | Tệp | Dòng | Ghi chú |
|---|---|---|---|
| Hộp thoại chung | `packages/ui/src/field.tsx` `Dialog` | 100-133 | lớp ở dòng 111: `fixed inset-0 z-50 m-auto h-fit max-h-[90vh] w-[min(28rem,92vw)] overflow-auto ... shadow-[0_0_0_100vmax_...]`; Escape ở dòng 118-124; không bấm nền |
| Theme | `packages/ui/src/theme.css` | 25 | `body:has(dialog[open]) { overflow: hidden }` (dòng 23-25); token màu |
| Styles app | `apps/web/src/styles.css` | 10 | `body { min-height: 100dvh }`; `@source` quét `packages/ui/src` |
| Header khách | `components/guest-header.tsx` `GuestHeader`, `GuestHeaderMenu` | 82 | header `sticky top-0 z-10` (dòng 42); popup dựng bên trong (dòng 70-72) |
| Popup mời | `components/waiter/InviteQrDialog.tsx` | 92 | `Dialog ... className="w-[min(26rem,94vw)]"` (66-72); Close ở đáy (85-89) |
| View mời | `components/invite-view.tsx` `InviteView` | 136 | `Card` p-4 gap-3: QR 256, mã ngắn, liên kết, đếm ngược, New code |
| Drawer | `components/drawer.tsx` | 101 | `DrawerContent` `max-h-[90vh]` (dòng 42) |
| Test | `apps/web/test/guest-header.test.tsx`, `packages/ui/test/field.test.tsx` | | markup tĩnh; `Dialog` kiểm `fixed`, `inset-0`, Escape; không kiểm `max-h`/`dvh`/vị trí DOM |

Khu vực liên quan, đọc lướt: `routes/_guest.tsx` (nav `fixed bottom-0 z-10`, dòng 66), `components/menu-screen.tsx` (nút giỏ `fixed bottom-16 z-10`, dòng 243), `components/assistant/AssistantFab.tsx` (`fixed bottom-32 z-20`), `AssistantPanel.tsx` (`fixed z-30 max-h-[80vh]`), và các nơi dùng `Dialog` (xem component-inventory.md, mục `Dialog`). Khóa `data-testid` cần giữ: `w1-invite-dialog`, `w1-invite-close`, `c7-*`, `guest-label`, `guest-menu-share`, `guest-shop-name`.

## Vùng đã quét trước (shallow)
- Khu khách, header, chia sẻ phiên (`guest-table-menu`): `routes/_guest.tsx`, `lib/guest.ts`, `lib/join-store.ts`, `components/popover.tsx`, `components/overflow-menu.tsx`; server `apps/server/src/api/routes.ts` (`POST /sessions/{id}/join-codes` ~435-452, `GET|POST /join/{code}` ~133-195), `api/pipeline.ts`, `packages/core/src/table-sessions/index.ts`, `packages/contracts/src/schemas.ts` (`JoinCodeResultSchema`), `roles.ts` (`X_ROLES`).
- Staff Tables/QR/đăng nhập/vào phiên (`table-qr-popup-login-tab`): `routes/_staff.m1.tsx`, `_staff.m2.$sessionId.tsx`, `index.tsx`, `join.$code.tsx`, `_staff.tsx`, `lib/staff.ts`, `lib/api.ts`, `components/tabs.tsx`, `tables-admin-view.tsx`; `packages/db/src/schema/{table-sessions,floor-plan}.ts`.
- Màn khách khác: `_guest.c1/c3/c4`, `menu-screen.tsx`, `cart-panel.tsx` -> `cart-view.tsx`, `orders-panel.tsx` -> `orders-view.tsx`, `routes/c6.tsx` + `closed-view.tsx`, `lib/shop.tsx`, `lib/flash.ts`. Test markup tĩnh: `u4-ui`, `u7-ui`, `theme`, `c1-realtime`, `no-raw-html`.
- Admin (`admin-page-layout`): M4 `menu-admin-view.tsx`, M6 `ingredients-view.tsx`, M7 `tables-admin-view.tsx`, M9 `accounts-screen.tsx`/`accounts-view.tsx`/`permissions-matrix-view.tsx`, `query-table.tsx`, `data-table*.tsx`, `pagination.tsx`, `lib/admin.ts`, `lib/account-rules.ts`.
- Hồ sơ: `routes/_staff.profile.tsx`, `profile-view.tsx`, `user-menu.tsx`, `avatar.tsx`; core `staff-access/{index,admin,avatar,permissions,sessions}.ts`.
- Ảnh/form: `image-field.tsx`, `image-drawer.tsx`, `dish-form-view.tsx`, `dish-carousel.tsx`, `lib/image-draft.ts`. Bếp `kitchen/*`, phục vụ `waiter/*`, thanh toán `checkout/*`, AI `assistant/*`.
