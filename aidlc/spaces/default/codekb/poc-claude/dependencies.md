# Dependencies

## Nội bộ
- apps/server -> @app/core, @app/db, @app/contracts
- apps/web -> @app/contracts, @app/ui
- packages/core -> contracts, db; packages/db -> contracts
- scripts/demo.ts -> apps/server/src/config.ts, scripts/db-migrate.ts
- apps/web `build` -> apps/web/dist -> đọc bởi apps/server/src/web.ts lúc chạy.

### Đường import khu khách, header, chia sẻ phiên (đã kiểm ở intent `guest-table-menu`)
- `components/guest-header.tsx` -> `react` (`useEffect`), `lib/shop.tsx` (`ShopMark`, `useShop`). Chỉ `routes/_guest.tsx` và `test/guest-header.test.tsx` import nó. Gắn dropdown + popup sẽ thêm: `components/popover.tsx`, `components/waiter/InviteQrDialog.tsx` (hoặc bản chuyển ra chỗ chung).
- `routes/_guest.tsx` -> `@app/contracts` (`SessionChannelState`), `@app/ui` (`Banner`), `@tanstack/react-router` (`createFileRoute`, `Link`, `Outlet`, `useNavigate`), `components/connection-banner.tsx`, `components/guest-header.tsx`, `lib/guest.ts`, `lib/join-store.ts` (`clearGuestSession`, `loadGuestSession`, `GuestSessionInfo`), `realtime/use-realtime.ts`.
- `components/waiter/InviteQrDialog.tsx` -> `@app/contracts` (`JoinCodeResult`), `@app/ui` (`Button`, `Dialog`), `qrcode`, `lib/api.ts`, `lib/hooks.ts` (`useNow`), `lib/join-store.ts` (`loadJoin`, `saveJoin`), `components/invite-view.tsx`. Được import bởi `waiter/ServiceScreen.tsx` (hiện duy nhất).
- `components/invite-view.tsx` -> `@app/ui` (`Banner`, `Button`, `Card`, `formatCountdown`), `react` (`useState`). Được import bởi `routes/_guest.c7.tsx` và `InviteQrDialog.tsx`.
- `routes/_guest.c7.tsx` -> `@app/contracts`, `qrcode`, `components/invite-view.tsx`, `lib/api.ts` (`ApiError`, `api`), `lib/guest.ts` (`useGuest`), `lib/hooks.ts`.
- `components/overflow-menu.tsx` -> `@app/ui` (`Button`, `cn`), `lucide-react` (`MoreHorizontal`), `components/popover.tsx`. `popover.tsx` -> `@app/ui` (`cn`), `react`.
- `packages/ui/src/field.tsx` (`Dialog`) <- mọi hộp thoại khách, admin, checkout, `InviteQrDialog`.
- Server: `api/routes.ts` -> `core.tableSessions` (`createJoinCode`, `openSession`, `getJoinInfo`, `join`), `config.joinBaseUrl`, `@app/core/ids` (`SHORT_CODE_MAX_INPUT`, `sha256`), `./rate-limit.ts`, `@app/contracts` (`JoinBodySchema`...); `api/pipeline.ts` -> rate limiter (`JOIN_CODES_PER_MINUTE`); `packages/core/src/table-sessions/index.ts` -> `@app/db/schema/table-sessions` (`tableSession`, `guestDevice`, `joinCode`).
- FK: `join_code.session_id -> table_session`, `join_code.used_by_device_id -> guest_device`, `guest_device.session_id -> table_session`, `table_session.table_id -> dining_table`, `table_session.opened_by -> user`.
- `routeTree.gen.ts` sinh từ tệp route; thêm/xóa route cần sinh lại (intent này không thêm route).
- Không phát hiện vòng import trong phạm vi đọc.

### Đường import của các màn đã quét trước (shallow)
- Staff Tables/QR: `_staff.m1.tsx` -> `lib/join-store.ts`, `lib/staff.ts`, `InviteQrDialog` (popup), `realtime/use-realtime.ts`; `routes/index.tsx` -> `lib/api.ts`, `lib/staff.ts` (`HOME_PATH`); `routes/join.$code.tsx` -> `lib/join-store.ts` (`saveGuestSession`); `_staff.tsx` -> `components/session-expired-dialog.tsx`, `user-menu.tsx`, `lib/shop.tsx`.
- Khách: `_guest.c3.tsx` -> `cart-panel.tsx` -> `lib/api.ts`, `lib/flash.ts`, `lib/guest.ts`, `lib/recommendations.ts`, `cart-view.tsx`, `suggestions.tsx`; `_guest.c4.tsx` -> `orders-panel.tsx` -> `realtime/merge.ts`, `orders-view.tsx`; `menu-screen.tsx` -> `cart-panel.tsx`, `orders-panel.tsx`.
- Admin: `_staff.m6.tsx` -> `ingredients-view.tsx` -> `image-field.tsx`, `query-table.tsx`; `menu-admin-view.tsx` -> `overflow-menu.tsx`, `tabs.tsx`; `_staff.m9.tsx` -> `accounts-screen.tsx`, `permissions-matrix-view.tsx`; `query-table.tsx` -> `data-table*.tsx`, `pagination.tsx`.
- Hồ sơ/ảnh: `_staff.profile.tsx` -> `profile-view.tsx`, `lib/admin.ts`; server `staff-access/{index,admin}.ts` -> `@app/db/schema/staff-access`, `Bun.password`; `menu-routes.ts` -> `core.menuCatalog`, `Bun.Image`; `ai/index.ts` -> `@google/adk`.

## Bên ngoài (production)
elysia 1.4.32, drizzle-orm 0.45.4, @sinclair/typebox 0.34.52, @google/adk 2.5.0, react / react-dom 19.3.1, @tanstack/react-router 1.171.0, @tanstack/react-start 1.170.1, @tanstack/react-table 8.21.3, qrcode 1.5.4, @dnd-kit/core 6.3.1, lucide-react 1.89.0, class-variance-authority 0.7.1, clsx 2.1.1, tailwind-merge 3.7.3, vaul ^1.1.2, embla-carousel-react ^8.6.0.

## Dev
@biomejs/biome 2.6.10, typescript 7.0.2, turbo 2.11.14, drizzle-kit 0.31.11, vite 8.4.2, @vitejs/plugin-react 6.3.1, tailwindcss/@tailwindcss/vite 4.3.5, @types/bun 1.4.5, @types/react, @types/qrcode.

## Lưu ý
- Chưa kiểm advisory bảo mật cho `vaul` và `embla-carousel-react`.
- Intent `guest-table-menu` không cần phụ thuộc mới (`qrcode`, `Popover`, `Dialog`, `lucide-react` có sẵn).

## Dịch vụ ngoài
DeepSeek API, Google AI Studio, Cloudflare tunnel, Pixabay API (khoá từ `.env`, gọi từ server).
