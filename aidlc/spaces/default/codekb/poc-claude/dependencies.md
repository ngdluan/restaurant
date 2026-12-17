# Dependencies

## Nội bộ
- apps/server -> @app/core, @app/db, @app/contracts
- apps/web -> @app/contracts, @app/ui
- packages/core -> contracts, db; packages/db -> contracts
- scripts/demo.ts -> apps/server/src/config.ts, scripts/db-migrate.ts
- apps/web `build` -> apps/web/dist -> đọc bởi apps/server/src/web.ts lúc chạy.

### Đường import của `Dialog`, `Drawer` và popup chia sẻ (đã kiểm ở intent `share-popup-fit`)
- `packages/ui/src/field.tsx` -> `react` (types), `./components.tsx` (`Label`), `./utils.ts` (`cn`). `Dialog` được export qua `@app/ui` và import bởi: `components/waiter/InviteQrDialog.tsx`, `waiter/SoldOutDialog.tsx`, `waiter/OrderingForBar.tsx`, `waiter/SessionDetail.tsx` (2 chỗ), `kitchen/DecisionDialog.tsx`, `checkout/ConfirmCheckoutDialog.tsx`, `cart-view.tsx` (2), `orders-view.tsx` (2), `menu-admin-view.tsx`, `session-expired-dialog.tsx`. Đổi lớp CSS mặc định của `Dialog` ảnh hưởng tất cả các nơi này.
- `packages/ui/src/theme.css` -> khối `body:has(dialog[open]) { overflow: hidden }`; được `apps/web/src/styles.css` `@import "@app/ui/theme.css"`.
- `components/drawer.tsx` -> `@app/ui` (`cn`), `react` (types), `vaul`. Người dùng (shallow): `image-drawer.tsx`.
- `components/guest-header.tsx` -> `react` (`useEffect`, `useState`), `lib/shop.tsx` (`ShopMark`, `useShop`), `components/popover.tsx`, `components/waiter/InviteQrDialog.tsx`. Chỉ `routes/_guest.tsx` và `test/guest-header.test.tsx` import nó. `InviteQrDialog` được dựng TRONG phần tử `header.sticky.z-10` của chính `GuestHeader` (guest-header.tsx:42, 70-72).
- `components/waiter/InviteQrDialog.tsx` -> `@app/contracts` (`JoinCodeResult`), `@app/ui` (`Button`, `Dialog`), `qrcode`, `lib/api.ts`, `lib/hooks.ts` (`useNow`), `lib/join-store.ts` (`loadJoin`, `saveJoin`), `components/invite-view.tsx`. Được import bởi `waiter/ServiceScreen.tsx`, `_staff.m1.tsx` và `guest-header.tsx`.
- `components/invite-view.tsx` -> `@app/ui` (`Banner`, `Button`, `Card`, `formatCountdown`), `react` (`useState`). Được import bởi `InviteQrDialog.tsx` (và `home-invite.test.tsx`, `u4-ui.test.tsx`).
- `routes/_guest.tsx` (shallow) -> `components/guest-header.tsx`, `lib/guest.ts`, `lib/join-store.ts`, `realtime/use-realtime.ts`; vẽ nav `fixed bottom-0 z-10` sau `GuestHeader`.
- Phần tử `fixed` khác trong khu khách (shallow): `menu-screen.tsx` nút giỏ `z-10`; `assistant/AssistantFab.tsx` `z-20`; `assistant/AssistantPanel.tsx` `z-30` và `max-h-[80vh]`.
- Không phát hiện vòng import trong phạm vi đọc.

### Đường import khu khách, header, chia sẻ phiên (lần quét trước, `guest-table-menu`; shallow)
- `routes/_guest.tsx` -> `@app/contracts` (`SessionChannelState`), `@app/ui` (`Banner`), `@tanstack/react-router`, `components/connection-banner.tsx`, `components/guest-header.tsx`, `lib/guest.ts`, `lib/join-store.ts` (`clearGuestSession`, `loadGuestSession`, `GuestSessionInfo`), `realtime/use-realtime.ts`.
- `components/overflow-menu.tsx` -> `@app/ui` (`Button`, `cn`), `lucide-react` (`MoreHorizontal`), `components/popover.tsx`. `popover.tsx` -> `@app/ui` (`cn`), `react`.
- Server: `api/routes.ts` -> `core.tableSessions` (`createJoinCode`, `openSession`, `getJoinInfo`, `join`), `config.joinBaseUrl`, `@app/core/ids`, `./rate-limit.ts`, `@app/contracts`; `api/pipeline.ts` -> rate limiter (`JOIN_CODES_PER_MINUTE`); `packages/core/src/table-sessions/index.ts` -> `@app/db/schema/table-sessions`.
- FK: `join_code.session_id -> table_session`, `join_code.used_by_device_id -> guest_device`, `guest_device.session_id -> table_session`, `table_session.table_id -> dining_table`, `table_session.opened_by -> user`.
- `routeTree.gen.ts` sinh từ tệp route; thêm/xóa route cần sinh lại (intent này không thêm route).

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
- Intent `share-popup-fit` không cần phụ thuộc mới (Tailwind 4 có sẵn `dvh`).

## Dịch vụ ngoài
DeepSeek API, Google AI Studio, Cloudflare tunnel, Pixabay API (khoá từ `.env`, gọi từ server).
