## Developer Code Scan Results

Quét tập trung (focused) cho intent `261216-table-qr-popup-login-tab`, depth Minimal, nền `b64e3fa`. Đọc từ cây làm việc; chỉ đọc, không chạy test hay build.

### Scan Coverage
- **Analyzed deeply**:
  - apps/web/src/routes/_staff.m1.tsx
  - apps/web/src/routes/_staff.m2.$sessionId.tsx
  - apps/web/src/routes/_staff.m7.tsx
  - apps/web/src/routes/_staff.tsx
  - apps/web/src/routes/index.tsx
  - apps/web/src/routes/join.$code.tsx
  - apps/web/src/routes/_guest.c7.tsx
  - apps/web/src/components/tables-admin-view.tsx
  - apps/web/src/components/invite-view.tsx
  - apps/web/src/components/waiter/InviteQrDialog.tsx
  - apps/web/src/components/tabs.tsx
  - apps/web/src/lib/join-store.ts
  - apps/web/src/lib/staff.ts
  - apps/web/src/lib/api.ts
  - apps/server/src/api/routes.ts (các route /auth/login, /join/{code}, /admin/tables, /tables, /sessions, /sessions/{id}/join-codes)
  - packages/core/src/table-sessions/index.ts
  - packages/core/src/staff-access/index.ts (hàm `login`)
  - packages/db/src/schema/table-sessions.ts
  - packages/db/src/schema/floor-plan.ts
  - packages/contracts/src/schemas.ts (LoginBody, Me, TableView, AdminTableView, OpenSessionResult, JoinCodeResult, JoinInfo)
  - packages/contracts/src/roles.ts (các hàng `X_ROLES` của tables/sessions/join/auth)
  - packages/ui/src/field.tsx (`Dialog`)
- **Skimmed only**:
  - apps/web/src/components/guest-header.tsx, apps/web/src/components/waiter/ServiceScreen.tsx (chỗ dùng `InviteQrDialog`), apps/web/src/components/waiter/SessionList.tsx (`onInvite`)
  - apps/web/src/routes/__root.tsx
  - apps/web/src/components/query-table.tsx, apps/web/src/components/toolbar-row.tsx
  - apps/web/test/m7.test.tsx (đầu tệp), tên các tệp test trong apps/web/test và apps/server/test
  - apps/server/src/config.ts (`joinBaseUrl`), apps/server/src/api/pipeline.ts (tên giới hạn tốc độ join-codes)
  - packages/core/src/index.ts (`views.tables`), packages/core/src/staff-access/login-limiter.ts
  - packages/db/drizzle (danh sách migration)
- **Left out**: node_modules/, apps/web/dist/, data/, backups/, logs/, .git/; cài đặt AI-DLC (.claude/, aidlc/ ngoài các tệp codekb cần đọc).

### Packages Found
- apps/web — app — TypeScript/React 19 (TanStack Start) — giao diện khách, phục vụ, bếp, quản lý
- apps/server — app — TypeScript/Elysia — API `/api`, SSE, phục vụ web build
- packages/core — lib — TypeScript — logic miền (table-sessions, staff-access, floor-plan...)
- packages/db — lib — Drizzle/SQLite — schema và migration 0000-0007
- packages/contracts — lib — TypeBox — schema, vai trò, mã lỗi
- packages/ui — lib — React/Tailwind — Button, Card, Dialog, Field...

### Build System
- **Type**: Bun workspaces + Turborepo; Vite cho web
- **Config Files**: package.json, turbo.json, bunfig.toml, biome.json, apps/web/vite.config.ts
- **Build Dependencies**: web -> contracts, ui; server -> core, db, contracts; core -> contracts, db

### APIs Discovered
- REST `/api` (Elysia) — apps/server/src/api/routes.ts — các route của vùng quét:
  - `POST /auth/login` (public; body `{username, password}`; trả `Me` + cookie `staff_session`)
  - `GET /join/{code}` và `POST /join/{code}` (public; body `{leaveCurrent?}`; không bao giờ dùng mã khi GET)
  - `GET /tables` (SA, M, W): bàn kèm `openSessions`
  - `GET|POST /admin/tables`, `PATCH|DELETE /admin/tables/{tableId}` (SA, M)
  - `POST /sessions {tableId}` (SA, M): 201 `{session, joinUrl, expiresAt}`
  - `POST /sessions/{sessionId}/join-codes` (SA, M, W, G): 201 `{joinUrl, expiresAt}`

### Frameworks & Libraries
- React 19.3.1, TanStack Router 1.171.0, Elysia 1.4.32, drizzle-orm 0.45.4 — như store hiện có
- qrcode 1.5.4 — `QRCode.toDataURL(joinUrl, {width, margin: 1})` vẽ QR trên máy người xem (không có QR phía server)

### Test Coverage
- **Test Directories**: apps/web/test, apps/server/test (+ e2e/), packages/*/test
- **Test Frameworks**: `bun test`, `renderToStaticMarkup`
- **Coverage Config**: absent (chủ ý của team). Không có test nào cho M1 (`_staff.m1.tsx`), M2, `InviteQrDialog`, màn đăng nhập (`index.tsx`); `m7.test.tsx` cover `TablesAdminView`; server có `sessions.test.ts`, `join-race.test.ts`.

### Code Quality Indicators
- **Linting**: Biome (biome.json), `tsc --noEmit` strict
- **CI/CD**: không có; cổng cục bộ `bun run verify`
- **Documentation**: comment đầu tệp ghi mã BR/AC/FR

### Technical Debt Signals
- M1 (`_staff.m1.tsx`) tự gọi `POST /sessions` rồi `navigate` sang trang riêng `/m2/$sessionId` (dòng 24-35); nút "QR" mỗi phiên là `Link` tới `/m2/$sessionId` (dòng 67-74). M2 (`_staff.m2.$sessionId.tsx`) lặp lại logic vẽ QR + đếm ngược mà `InviteQrDialog` + `InviteView` đã có (hai nơi gọi `POST .../join-codes`, hai nơi `QRCode.toDataURL`).
- `InviteQrDialog` đã tồn tại (dùng ở W1/`ServiceScreen`): `Dialog open` + `InviteView`, tự gọi `POST /sessions/{id}/join-codes` khi mount nếu `loadJoin(sessionId)` hết hạn; chưa nhận `joinUrl` có sẵn từ `POST /sessions` (không có prop truyền mã vừa tạo, nên mở popup ngay sau "Open session" sẽ phát sinh thêm một mã).
- `join-store.ts` giữ mã QR của nhân viên trong `sessionStorage` khóa `join:<sessionId>`; M1/M2 dùng chung, `InviteQrDialog` cũng ghi vào cùng khóa.
- Màn đăng nhập `routes/index.tsx` là một form duy nhất (username, password), không có tab hay luồng nhập mã ngắn. Luồng khách chỉ có `/join/$code` với mã 128-bit (`newToken(16)`, chỉ lưu SHA-256, TTL 15 phút, dùng một lần) nên không có "mã ngắn" cho người gõ tay; mọi truy cập của khách đi qua URL/QR.
- Sau đăng nhập `navigate({to: HOME_PATH[me.home]})`; `_staff.tsx` đọc `GET /auth/me`, 401 thì về `/`.
- `joinBaseUrl(config)` rơi về `http://localhost:<port>` khi thiếu `PUBLIC_BASE_URL` (QR trỏ localhost không mở được trên điện thoại).
- `Dialog` (`@app/ui`) nay là `fixed inset-0 z-50 m-auto` với bóng lan làm nền mờ, Escape gọi `onDismiss`; KHÔNG còn là dialog không modal như ghi chép của intent `customer-ui-polish` (đã đổi ở f28231d). `GuestHeader` mới dùng `useShop()` (tên + logo).
- Giới hạn tốc độ: `POST /sessions/{id}/join-codes` có giới hạn 10 lần/phút (dòng pipeline.ts 192; ghi chú ở `_guest.c7.tsx`).

## Handoff Summary
- **Intent-relevant finding**: Màn "Tables" của quản lý là M1 (`apps/web/src/routes/_staff.m1.tsx`), không phải M7 "Table setup". Nút "Open session" (dòng 89-98) gọi `POST /sessions`, lưu `{joinUrl, expiresAt}` bằng `saveJoin`, rồi điều hướng sang trang riêng `/m2/$sessionId`; nút "QR" (dòng 67-74) cũng là `Link` tới M2. Popup có sẵn để tái dùng: `components/waiter/InviteQrDialog.tsx` (props `sessionId`, `label`, `onClose`) bọc `InviteView`, dựa vào `Dialog` cố định theo viewport. Màn đăng nhập là `apps/web/src/routes/index.tsx` (`LoginScreen`, `data-testid` `login-username`, `login-password`, `login-submit`, `login-error`); tab "Join" cho khách chưa có nền sẵn: `/join/$code` chỉ nhận mã dài từ URL, `GET /join/{code}` + `POST /join/{code}` là API công khai cho việc đó, và `Tabs` (`components/tabs.tsx`) có sẵn nhưng là component điều khiển với `TabList` phải đặt trong từng `TabPanel`.
- **Risks / follow-up**:
  - Giữ các `data-testid` hiện có: `m1-tables`, `m1-table-*`, `m1-session-*`, `m1-qr-*`, `m1-checkout-*`, `m1-open-*`, `m2-qr`, `m2-countdown`, `m2-new-qr`, `m2-back`, `w1-invite-dialog`, `w1-invite-close`, `c7-*`, `login-*`. M1/M2 chưa có test; đổi sang popup cần thêm test hoặc cập nhật `e2e/web.test.ts` nếu nó trỏ `/m2`.
  - `routeTree.gen.ts` là tệp sinh từ route; xóa/đổi route `_staff.m2.$sessionId.tsx` cần sinh lại.
  - Mã join dùng một lần, TTL 15 phút, mỗi lần gọi `join-codes` tạo mã mới (mã cũ chưa dùng vẫn hợp lệ): popup mở lại nên cân nhắc `loadJoin` (sessionStorage) để không tạo mã thừa và giới hạn 10/phút.
  - "Mã ngắn" cho khách sẽ cần thay đổi backend (mã 128-bit chỉ lưu hash; không có route tra mã ngắn); nếu tab đăng nhập chỉ là tab giao diện thì chỉ cần web.
  - `useStaff().role` quyết định `canManageSessions` (Manager, SuperAdmin) cho nút Open session và Checkout; nút QR hiện thấy với mọi vai trò xem được `GET /tables` (SA, M, W).
