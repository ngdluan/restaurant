# Dependencies

## Nội bộ
- apps/server -> @app/core, @app/db, @app/contracts
- apps/web -> @app/contracts, @app/ui
- packages/core -> contracts, db; packages/db -> contracts
- scripts/demo.ts -> apps/server/src/config.ts, scripts/db-migrate.ts
- apps/web `build` -> apps/web/dist -> đọc bởi apps/server/src/web.ts lúc chạy.

### Đường import của màn khách (đã kiểm ở intent `customer-ui-polish`)
- `routes/__root.tsx` -> `lib/shop.tsx` (`ShopProvider`), `styles.css?url`.
- `routes/_guest.tsx` -> `@app/ui` (`Banner`), `components/connection-banner.tsx`, `lib/guest.ts` (`GuestContext`), `lib/join-store.ts` (`loadGuestSession`, `clearGuestSession`), `realtime/use-realtime.ts`, `@tanstack/react-router`.
- `routes/_guest.c3.tsx` -> `components/cart-panel.tsx`, `lib/menu-view.ts` (`useLiveMenu`). `routes/_guest.c4.tsx` -> `components/orders-panel.tsx`. `routes/_guest.c1.tsx` -> `components/menu-screen.tsx`.
- `components/cart-panel.tsx` -> `lib/api.ts` (`api`, `ApiError`, `errorText`), `lib/flash.ts` (`setFlash`), `lib/guest.ts` (`useGuest`), `lib/hooks.ts` (`newKey`, `useFlash`), `lib/recommendations.ts`, `components/cart-view.tsx`, `components/suggestions.tsx` (`TogetherBlock`).
- `components/cart-view.tsx` -> `@app/ui` (`Banner`, `Button`, `Card`, `Dialog`, `formatMoney`, `Input`), `@app/contracts` (kiểu).
- `components/orders-panel.tsx` -> `lib/api.ts`, `lib/flash.ts` (`takeFlash`), `lib/guest.ts`, `lib/hooks.ts` (`useFlash`), `realtime/merge.ts` (`newerItem`), `components/orders-view.tsx`.
- `components/orders-view.tsx` -> `@app/ui` (`ACTION_ICONS`, `Banner`, `Button`, `Card`, `Dialog`, `formatMoney`, `IconButton`, `StatusBadge`, `Textarea`), `realtime/merge.ts` (`subtotalOf`).
- `components/menu-screen.tsx` -> `cart-panel.tsx`, `orders-panel.tsx` (cột phải C1w). `components/waiter/StaffOrdering.tsx` -> `cart-panel.tsx`.
- `lib/shop.tsx` -> `lib/api.ts`, `@app/contracts` (`ShopProfile`). Người dùng `useShop`/`ShopMark`: `routes/_staff.tsx`, `routes/_staff.m8.tsx`, `routes/c6.tsx` (không có ở `_guest.tsx`).
- `packages/ui/src/utils.ts` (`formatMoney`) <- `cart-view.tsx`, `orders-view.tsx`, `menu-admin-view.tsx` và thẻ món. `packages/ui/src/field.tsx` (`Dialog`) <- mọi hộp thoại khách, admin M4, checkout.
- Không phát hiện vòng import trong phạm vi đọc.

### Đường import của các màn admin (intent `admin-page-layout`, quét trước)
- `routes/_staff.m7.tsx` -> `components/tables-admin-view.tsx`, `lib/admin.ts`, `lib/api.ts`, `lib/hooks.ts` (`useAsync`), `lib/account-rules.ts`.
- `tables-admin-view.tsx` -> `@app/ui`, `data-table.tsx`, `data-table-filters.tsx`, `query-table.tsx`.
- `routes/_staff.m6.tsx` -> `components/ingredients-view.tsx` -> `@app/ui`, `image-field.tsx`, `image-form-layout.tsx`, `query-table.tsx`, `lib/image-draft.ts`.
- `components/menu-admin-view.tsx` (<- `routes/_staff.m4.tsx`) -> `@app/ui`, `lucide-react`, `image-field.tsx`, `image-form-layout.tsx`, `overflow-menu.tsx`, `query-table.tsx`, `tabs.tsx`.
- `routes/_staff.m9.tsx` -> `components/accounts-screen.tsx` (-> `accounts-view.tsx`), `permissions-matrix-view.tsx`, `tabs.tsx`, `lib/admin.ts`, `lib/staff.ts`. `routes/_staff.a1.tsx` -> `accounts-screen.tsx`.
- `query-table.tsx` -> `lib/data-table-search.ts`, `data-table.tsx`, `data-table-filters.tsx`, `data-table-search.tsx`, `pagination.tsx`. `tabs.tsx` -> `@app/ui` (`cn`).
- Dùng `Tabs` ở: `menu-admin-view.tsx`, `_staff.m9.tsx`. Dùng `QueryTable` ở: M4, M6, M7, accounts-view.

### Đường hồ sơ và tài khoản phía server (lần quét trước, shallow)
- `routes/_staff.profile.tsx` -> `components/profile-view.tsx`, `lib/admin.ts`, `lib/staff.ts`. `routes/_staff.tsx` -> `user-menu.tsx`, `lib/staff.ts`, `session-expired-dialog.tsx`.
- Server: `api/routes.ts` -> `core.staffAccess`, `core.staffAdmin`, `@app/contracts`, `pipeline.ts`. `packages/core/src/staff-access/{index,admin}.ts` -> `@app/db/schema/staff-access` (`user`, `staffSession`), `sessions.ts`, `ids.ts`, `context.ts`, `Bun.password`.
- DB: `user.staff_account_id` là khoá chính; FK trỏ vào: `staff_session`, `user_identity.user_id`, `table_session.opened_by`, `checkout_record`. `user.email` và `user.username` unique.

### Đường ảnh và form món (lần trước, shallow)
- `menu-routes.ts` -> `@app/core` `menuCatalog`, `core/uploads`, `@app/contracts`, `Bun.Image`; `api/uploads.ts` -> `UPLOAD_PREFIXES`.
- `apps/server/src/ai/index.ts` -> `DeepSeekProvider`, `GoogleProvider` (@google/adk), khoá từ `process.env`.
- `dish.categoryId` -> `category.categoryId`; `category.nameKey` unique khi chưa archived.

## Bên ngoài (production)
elysia 1.4.32, drizzle-orm 0.45.4, @sinclair/typebox 0.34.52, @google/adk 2.5.0, react / react-dom 19.3.1, @tanstack/react-router 1.171.0, @tanstack/react-start 1.170.1, @tanstack/react-table 8.21.3, qrcode 1.5.4, @dnd-kit/core 6.3.1, lucide-react 1.89.0, class-variance-authority 0.7.1, clsx 2.1.1, tailwind-merge 3.7.3, vaul ^1.1.2, embla-carousel-react ^8.6.0.

## Dev
@biomejs/biome 2.6.10, typescript 7.0.2, turbo 2.11.14, drizzle-kit 0.31.11, vite 8.4.2, @vitejs/plugin-react 6.3.1, tailwindcss/@tailwindcss/vite 4.3.5, @types/bun 1.4.5, @types/react, @types/qrcode.

## Lưu ý
- Chưa kiểm advisory bảo mật cho `vaul` và `embla-carousel-react`.
- Intent `customer-ui-polish` không cần phụ thuộc mới (tên/logo quán có sẵn qua `useShop`; icon từ `lucide-react` đã có).

## Dịch vụ ngoài
DeepSeek API, Google AI Studio, Cloudflare tunnel, Pixabay API (khoá `PIXABAY_API_KEY` từ `.env`, gọi từ server). Khoá từ môi trường, không commit.
