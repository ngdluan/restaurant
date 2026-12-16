# Dependencies

## Nội bộ
- apps/server -> @app/core, @app/db, @app/contracts
- apps/web -> @app/contracts, @app/ui
- packages/core -> contracts, db; packages/db -> contracts
- scripts/demo.ts -> apps/server/src/config.ts, scripts/db-migrate.ts
- apps/web `build` -> apps/web/dist -> đọc bởi apps/server/src/web.ts lúc chạy.

### Đường import của bàn, QR, đăng nhập, vào phiên (đã kiểm ở intent `table-qr-popup-login-tab`)
- `routes/_staff.m1.tsx` -> `@app/contracts` (`OpenSessionResult`, `TableView`), `@app/ui` (`Badge`, `Banner`, `Button`, `Card`), `components/connection-banner.tsx`, `lib/api.ts`, `lib/badge.ts` (`cancelBadgeText`), `lib/hooks.ts` (`useAsync`), `lib/join-store.ts` (`saveJoin`), `lib/staff.ts` (`canManageSessions`, `useStaff`), `realtime/use-realtime.ts`, `@tanstack/react-router` (`Link`, `useNavigate`).
- `routes/_staff.m2.$sessionId.tsx` -> `@app/contracts` (`JOIN_CODE_TTL_MS`, `JoinCodeResult`), `@app/ui` (`formatCountdown`), `qrcode`, `lib/api.ts`, `lib/hooks.ts` (`useNow`), `lib/join-store.ts` (`loadJoin`, `saveJoin`).
- `components/waiter/InviteQrDialog.tsx` -> `@app/ui` (`Button`, `Dialog`), `qrcode`, `lib/api.ts`, `lib/hooks.ts` (`useNow`), `lib/join-store.ts`, `components/invite-view.tsx`. Được import bởi `components/waiter/ServiceScreen.tsx` (duy nhất).
- `components/invite-view.tsx` -> `@app/ui` (`Banner`, `Button`, `Card`, `formatCountdown`). Được import bởi `routes/_guest.c7.tsx` và `InviteQrDialog.tsx`.
- `routes/_guest.c7.tsx` -> `qrcode`, `components/invite-view.tsx`, `lib/api.ts`, `lib/guest.ts` (`useGuest`), `lib/hooks.ts`.
- `routes/index.tsx` -> `@app/contracts` (`Me`), `@app/ui` (`Banner`, `Button`, `Card`, `Input`, `Label`), `lib/api.ts`, `lib/staff.ts` (`HOME_PATH`).
- `routes/join.$code.tsx` -> `@app/contracts` (`JoinInfo`, `JoinResult`), `@app/ui`, `lib/api.ts`, `lib/hooks.ts`, `lib/join-store.ts` (`saveGuestSession`).
- `routes/_staff.tsx` -> `components/session-expired-dialog.tsx`, `components/user-menu.tsx`, `lib/shop.tsx`, `lib/staff.ts`, `lib/api.ts`, `lib/hooks.ts`.
- `routes/_staff.m7.tsx` -> `components/tables-admin-view.tsx`, `lib/admin.ts`, `lib/api.ts`, `lib/hooks.ts`, `lib/account-rules.ts`; `tables-admin-view.tsx` -> `@app/ui`, `data-table.tsx`, `data-table-filters.tsx`, `query-table.tsx`.
- `routeTree.gen.ts` sinh từ các tệp route (có `/m1`, `/m2/$sessionId`, `/m7`, `/join/$code`, `/_guest/c7`); thêm hoặc xóa route cần sinh lại.
- Server: `api/routes.ts` -> `core.tableSessions`, `core.staffAccess`, `core.views`, `floorPlan`, `config.joinBaseUrl`, `@app/contracts`. `packages/core/src/table-sessions/index.ts` -> `@app/db/schema/table-sessions` (`tableSession`, `guestDevice`, `joinCode`), `floor-plan`, `shop-profile` (`getShop`), `labels`, `ids`, `context` (`emit`). `staff-access/index.ts` -> `@app/db/schema/staff-access` (`user`, `staffSession`), `login-limiter.ts`, `Bun.password`.
- FK: `table_session.table_id -> dining_table.table_id`, `table_session.opened_by -> user.staff_account_id`, `guest_device.session_id -> table_session`, `join_code.session_id -> table_session`, `join_code.used_by_device_id -> guest_device`.
- Không phát hiện vòng import trong phạm vi đọc.

### Đường import của màn khách (lần quét trước, `customer-ui-polish`; shallow)
- `routes/_guest.tsx` -> `components/guest-header.tsx`, `components/connection-banner.tsx`, `lib/guest.ts`, `lib/join-store.ts`, `realtime/use-realtime.ts`. `guest-header.tsx` -> `lib/shop.tsx` (`ShopMark`, `useShop`).
- `routes/_guest.c3.tsx` -> `components/cart-panel.tsx` -> `lib/api.ts`, `lib/flash.ts`, `lib/guest.ts`, `lib/recommendations.ts`, `components/cart-view.tsx`, `components/suggestions.tsx`. `routes/_guest.c4.tsx` -> `components/orders-panel.tsx` -> `lib/flash.ts`, `realtime/merge.ts`, `components/orders-view.tsx`. `menu-screen.tsx` -> `cart-panel.tsx`, `orders-panel.tsx`; `waiter/StaffOrdering.tsx` -> `cart-panel.tsx`.
- `packages/ui/src/field.tsx` (`Dialog`) <- mọi hộp thoại khách, admin M4, checkout, `InviteQrDialog`.

### Đường import của các màn admin (lần quét trước, `admin-page-layout`; shallow)
- `routes/_staff.m6.tsx` -> `components/ingredients-view.tsx` -> `image-field.tsx`, `image-form-layout.tsx`, `query-table.tsx`, `lib/image-draft.ts`.
- `menu-admin-view.tsx` (<- `_staff.m4.tsx`) -> `@app/ui`, `lucide-react`, `image-field.tsx`, `overflow-menu.tsx`, `query-table.tsx`, `tabs.tsx`.
- `routes/_staff.m9.tsx` -> `accounts-screen.tsx` (-> `accounts-view.tsx`), `permissions-matrix-view.tsx`, `tabs.tsx`, `lib/admin.ts`, `lib/staff.ts`. `_staff.a1.tsx` -> `accounts-screen.tsx`.
- `query-table.tsx` -> `lib/data-table-search.ts`, `data-table.tsx`, `data-table-filters.tsx`, `data-table-search.tsx`, `pagination.tsx`. Dùng `Tabs` ở: `menu-admin-view.tsx`, `_staff.m9.tsx`. Dùng `QueryTable` ở: M4, M6, M7, accounts-view.

### Hồ sơ, tài khoản, ảnh (lần trước, shallow)
- `routes/_staff.profile.tsx` -> `profile-view.tsx`, `lib/admin.ts`, `lib/staff.ts`. Server: `api/routes.ts` -> `core.staffAccess`, `core.staffAdmin`, `pipeline.ts`; `staff-access/{index,admin}.ts` -> `@app/db/schema/staff-access`, `sessions.ts`, `ids.ts`, `Bun.password`.
- DB: `user.staff_account_id` là khoá chính; FK trỏ vào: `staff_session`, `user_identity.user_id`, `table_session.opened_by`, `checkout_record`. `user.email` và `user.username` unique.
- `menu-routes.ts` -> `core.menuCatalog`, `core/uploads`, `Bun.Image`; `api/uploads.ts` -> `UPLOAD_PREFIXES`; `ai/index.ts` -> `DeepSeekProvider`, `GoogleProvider` (@google/adk).

## Bên ngoài (production)
elysia 1.4.32, drizzle-orm 0.45.4, @sinclair/typebox 0.34.52, @google/adk 2.5.0, react / react-dom 19.3.1, @tanstack/react-router 1.171.0, @tanstack/react-start 1.170.1, @tanstack/react-table 8.21.3, qrcode 1.5.4, @dnd-kit/core 6.3.1, lucide-react 1.89.0, class-variance-authority 0.7.1, clsx 2.1.1, tailwind-merge 3.7.3, vaul ^1.1.2, embla-carousel-react ^8.6.0.

## Dev
@biomejs/biome 2.6.10, typescript 7.0.2, turbo 2.11.14, drizzle-kit 0.31.11, vite 8.4.2, @vitejs/plugin-react 6.3.1, tailwindcss/@tailwindcss/vite 4.3.5, @types/bun 1.4.5, @types/react, @types/qrcode.

## Lưu ý
- Chưa kiểm advisory bảo mật cho `vaul` và `embla-carousel-react`.
- Intent `table-qr-popup-login-tab`: popup QR và tab đăng nhập không cần phụ thuộc mới (`qrcode`, `Dialog`, `Tabs` có sẵn).

## Dịch vụ ngoài
DeepSeek API, Google AI Studio, Cloudflare tunnel, Pixabay API (khoá từ `.env`, gọi từ server). Khoá từ môi trường, không commit.
