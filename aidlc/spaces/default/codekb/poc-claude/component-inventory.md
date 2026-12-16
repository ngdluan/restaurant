# Component Inventory

## apps/server (chủ yếu lướt)
Vỏ HTTP Elysia, SSE, host web build, cấu hình, bootstrap. Phụ thuộc: core, db, contracts, elysia, @google/adk. `main.ts`, `server.ts`, `web.ts`, `config.ts`, `bootstrap.ts`, `api/routes.ts`, `api/menu-routes.ts`, `api/ai-routes.ts`, `api/uploads.ts`, `api/pipeline.ts`, `ai/index.ts`, `pixabay.ts`, `realtime/index.ts`.

## apps/web
Giao diện TanStack Start cho khách, phục vụ, bếp, quản lý. Phụ thuộc: contracts, ui, lucide-react 1.89.0, @tanstack/react-table 8.21.3, @dnd-kit/core 6.3.1, qrcode 1.5.4, vaul ^1.1.2, embla-carousel-react ^8.6.0.

## Thành phần của intent `table-qr-popup-login-tab` (bàn, QR, đăng nhập, vào phiên)
Mỗi thành phần dưới đây có một mục `###` riêng (tên khớp khối Scope of Analysis).

### TablesScreen
apps/web/src/routes/_staff.m1.tsx (105). Route `/_staff/m1`, màn "Tables" (M1) của Manager/SuperAdmin/Waiter. State `error`, `opening` (tableId đang mở); `useAsync(GET /tables)` khóa `tables-<seq kênh staff>` (`useRealtime(["staff"])`), `ConnectionBanner`. Mỗi bàn là `Card m1-table-<name>`: tên, ghế, khu vực; danh sách `openSessions` (`m1-session-<label>`: `Badge`, huy hiệu yêu cầu hủy, `Link` "QR" `m1-qr-<label>` tới `/m2/$sessionId`, `Link` "Checkout" `m1-checkout-<label>` tới `/m3/$sessionId` khi `canManageSessions`); "Free" nếu không phiên; nút "Open session" `m1-open-<name>` (chỉ `canManageSessions`) gọi `openSession`: `POST /sessions {tableId}` -> `saveJoin` -> `navigate /m2/$sessionId`; lỗi hiện `Banner`. Chưa có test.

### QrScreen
apps/web/src/routes/_staff.m2.$sessionId.tsx (108). Route `/_staff/m2/$sessionId` "Scan to order". State `join` (`loadJoin`), `qr` (data URL 288 px), `error`, `busy`; `useNow(250)`. Hiện `img m2-qr` khi còn hạn, ngược lại ô `m2-expired` ("Expired" hoặc "No QR yet"); `m2-countdown` bằng `formatCountdown`; nút "New QR" `m2-new-qr` gọi `POST /sessions/{id}/join-codes` và `saveJoin`; `Link` "Back to tables" `m2-back` về `/m1`. Chưa có test. Trùng chức năng với `InviteQrDialog`/`InviteView`.

### InviteScreen
apps/web/src/routes/_guest.c7.tsx (71). Route `/_guest/c7` "Invite someone": tạo mã bằng `POST /sessions/{guest.sessionId}/join-codes` một lần mỗi lượt vào (`started` ref), QR 256 px, đếm ngược theo `expiresAt` server; `SESSION_CLOSED` -> `/c6`. Dùng `InviteView`.

### InviteView
apps/web/src/components/invite-view.tsx (79). View thuần "mời": `section[aria-label=Invite] invite-view`; `InviteState` loading|ready|error; `Card` "Scan to join this session", ảnh `c7-qr` 256 px (mờ khi hết hạn) hoặc ô `c7-placeholder`; `c7-countdown` ("One-time code · expires in m:ss" hoặc "Expired"); vùng đọc màn hình `c7-live` (`countdownAnnouncement` ở 5 phút, 1 phút, hết hạn); nút `c7-new` "New code" hoặc `c7-retry` "Try again"; `Banner c7-error`. Dùng bởi `InviteScreen` và `InviteQrDialog`.

### InviteQrDialog
apps/web/src/components/waiter/InviteQrDialog.tsx (81). Popup "Invite to <label>" đã có: props `{sessionId, label, onClose}`; `Dialog open className="w-[min(24rem,92vw)]"` (`w1-invite-dialog`) chứa `InviteView` và nút Close `w1-invite-close`. State `join`, `qr`, `state`, `busy`; khi mount dùng `loadJoin(sessionId)` nếu chưa hết hạn, ngược lại `create()` = `POST /sessions/{id}/join-codes` + `saveJoin`; vẽ QR 256 px bằng `qrcode`; đếm ngược `useNow(250)`. Hạn chế: không nhận `joinUrl` có sẵn từ `POST /sessions` (mở ngay sau "Open session" mà `sessionStorage` đã có thì dùng lại, còn lại tạo thêm mã). Hiện chỉ `waiter/ServiceScreen.tsx` dùng (`invite` state, `SessionList onInvite`); không `onDismiss` (Escape không đóng).

### LoginScreen
apps/web/src/routes/index.tsx (75). Route `/` (S1) đăng nhập nhân viên: `main.mx-auto.min-h-dvh.max-w-sm`, h1 "Sign in", một `Card > form` với `Input` username (`login-username`) và password (`login-password`), `Banner login-error`, nút `login-submit` ("Signing in..." khi bận). Submit: `POST /auth/login {username, password}` (`key: null`) rồi `navigate(HOME_PATH[me.home])`. Không có tab, không có lối vào cho khách, không đọc `useShop`. Chưa có test.

### JoinScreen
apps/web/src/routes/join.$code.tsx (138). Route `/join/$code` "Start ordering": `GET /join/{code}` (`useAsync`, khóa là `code`), tiêu đề = `shopName`, "You are joining <label>" (`join-label`); nút `join-start` ("Continue ordering" nếu `alreadyInSession`); `POST /join/{code}` rồi `saveGuestSession` và `/c1`; đang ở phiên khác thì `dialog join-switch` ("Leave and join"/"Stay in"); mã `used`/`invalidated`/lạ hoặc `SESSION_CLOSED` chuyển `/c6?reason=` (`reasonFor`). Mở trang không dùng mã.

### StaffLayout
apps/web/src/routes/_staff.tsx (99). Layout `/_staff`: `GET /auth/me` (`useAsync` khóa "me"); 401 -> `/`; header với `ShopMark` + `shop-name`, `nav[aria-label=Screens]` theo `NAV_BY_ROLE[role]` (M1 nhãn "Tables") + `visibleSetupNav(permissions)` (M7 nhãn "Table setup"), `UserMenu`; `StaffContext`, `ReloadMeContext`, `SessionExpiredDialog`; `logOut` = `POST /auth/logout` rồi `/`.

### Dialog
packages/ui/src/field.tsx (hàm ở dòng 100-133). `<dialog>` gốc, props `{title, onDismiss?, className?, ...}`; lớp `fixed inset-0 z-50 m-auto h-fit max-h-[90vh] w-[min(28rem,92vw)] overflow-auto ... shadow-[0_0_0_100vmax_rgb(0_0_0/0.45)]` (nền mờ bằng bóng lan), `autoFocus`, Escape -> `onDismiss`; caller đặt `open`; `h2#dialog-title`. Dùng ở mọi hộp thoại khách, M4, checkout, `InviteQrDialog`. Mọi `Dialog` cùng trang trùng `id="dialog-title"`.

### TableSessions
packages/core/src/table-sessions/index.ts (389). Lớp miền phiên bàn: `openSession(tx, actor, tableId)` (SA, M; nhãn bằng `smallestFreeLetter`; hook `onSessionOpened` tạo giỏ; `issueJoinCode`; `emit session.opened`), `createJoinCode`, `getJoinInfo`, `join` (cập nhật có điều kiện `used_at`; `SESSION_SWITCH_REQUIRED`), `replayJoin` (cửa sổ 60 s, `JOIN_REPLAY_WINDOW_MS`), `authenticateDevice`, `canSubscribe`, `closeSession` (vô hiệu mã chưa dùng). Phụ thuộc `floor-plan`, `shop-profile`, `labels`, `ids`.

### StaffAccess
packages/core/src/staff-access/index.ts (hàm `login` dòng 114-146 được đọc sâu; phần còn lại shallow). `login(username, password)`: kiểm `LoginLimiter`, argon2 (`Bun.password.verify`, dummy hash khi không có user), ghi `staff_session` (SHA-256 của token 32 byte, TTL `SESSION_TTL_MS`), trả `{token, expiresAt, me}`; mọi lỗi `WRONG_CREDENTIALS`.

### TablesAdminView
apps/web/src/components/tables-admin-view.tsx (213). View thuần M7 "Table setup" (`main.max-w-6xl`): `banner`, `notice` (`m7-notice`), `Card > form m7-form` chỉ khi `formOpen` (name/seats/area, `m7-save`, `m7-cancel`), `QueryTable` (`m7-tables`, `searchText`, filter `area`, cột Table/Seats/Area/Open sessions/Actions với `IconButton` sửa `m7-edit-*` và xóa `m7-delete-*`) và nút `m7-add` "Add table" đặt qua `toolbarExtra` khi form đóng. Xuất `TableForm`, `BLANK_TABLE`, `IN_USE_TEXT`, `parseSeats`, `tableBody`, `deleteMessage`. Không có nút QR/Open session. Test: `m7.test.tsx`.

### TablesAdminScreen
apps/web/src/routes/_staff.m7.tsx (114). Route `/_staff/m7`; state `form`, `editing`, `errors`, `banner`, `notice`, `busy`, `formOpen`; `useAsync(adminApi.listTables)`; `run` (đặt lại thông báo, gọi, `reload()` luôn), `submit` (create/patch, đóng form khi ok), `remove`; lỗi `TABLE_NAME_TAKEN` vào ô name, `CONFLICT_IN_USE` -> banner `IN_USE_TEXT`.

### join-store (lib)
apps/web/src/lib/join-store.ts (48). Phía nhân viên: `StoredJoin {joinUrl, expiresAt}`, `saveJoin/loadJoin` trong `sessionStorage` khóa `join:<sessionId>` (chỉ tab này, không để URL). Phía khách: `GuestSessionInfo {sessionId, label, deviceLabel?}`, `saveGuestSession/loadGuestSession/clearGuestSession` trong `localStorage` khóa `guest.session`.

### api (lib)
apps/web/src/lib/api.ts (134). `api<T>(method, path, opts)`: `fetch /api<path>` cùng origin; `Idempotency-Key` UUID cho ghi (trừ `key: null`), thử lại một lần khi lỗi mạng; `ApiError`; `errorText`; `notifySessionExpired` (401, ngoài `/auth/login|me|logout`); `apiBlob`.

## Thành phần của intent `customer-ui-polish` (màn khách; lần quét trước, đã hiện thực ở f28231d; shallow)
- `GuestLayout` (`routes/_guest.tsx`): đọc phiên khách (`loadGuestSession`), SSE `session:<id>`, cấp `GuestContext`; header nay là `GuestHeader` (`components/guest-header.tsx`: `ShopMark` + tên quán `guest-shop-name`, nhãn bàn `guest-label`, đặt `document.title`), `ConnectionBanner`, `Outlet`, nav dưới.
- `CartScreen` (`routes/_guest.c3.tsx`) -> `CartPanel` (`cart-panel.tsx`: hành vi C3, dùng chung C1w và `waiter/StaffOrdering.tsx`; `setFlash("Order sent")` rồi `/c4`) -> `CartView` (`cart-view.tsx`: `c3-line-*`, `c3-send`, `c3-confirm*`).
- `OrdersScreen` (`routes/_guest.c4.tsx`) -> `OrdersPanel` (`orders-panel.tsx`, `takeFlash`) -> `OrdersView` (`orders-view.tsx`: `c4-flash`, `c4-item-*`, `c4-cancel-*`, `c4-request-*`, `c4-subtotal`).
- `ConnectionBanner` (`connection-banner.tsx`), `shop (lib)` (`lib/shop.tsx`: `DEFAULT_SHOP`, `loadShopOnce`, `applyTheme`, `ShopProvider`, `useShop`, `ShopMark`), `guest (lib)` (`lib/guest.ts`), `flash (lib)` (`lib/flash.ts`).

## Thành phần của intent `admin-page-layout` (lần quét trước; shallow)
- `IngredientsView` (`ingredients-view.tsx`, M6: `m6-add`, `m6-form`, `QueryTable m6-ingredients`), `MenuAdminView` (`menu-admin-view.tsx`, M4: `Tabs idPrefix="m4"`, `m4-add-*`, `Dialog` xóa `m4-confirm-*`), `AccountsView` (`accounts-view.tsx`: `a1-add`, `a1-add-form`) và `AccountsScreen` (`accounts-screen.tsx`, A1 và tab Users `embedded`), `UsersScreen` (`routes/_staff.m9.tsx`, `Tabs idPrefix="m9"`), `Tabs` (`tabs.tsx`: `Tabs`, `TabList`, `TabPanel`; WAI-ARIA, điều khiển), `QueryTable` (`query-table.tsx`: search + filter + `DataTable` + pager, `toolbarExtra`), `DataTableSearch`, `PermissionsMatrixView`, `account-rules` (lib), `adminApi` (lib `admin.ts`), `staff (lib)` (`lib/staff.ts`: `StaffContext`, `useStaff`, `HOME_PATH`, `NAV_BY_ROLE`, `SETUP_NAV`, `visibleSetupNav`, `canManageSessions`).

## Thành phần của intent `profile-account-redesign` (lần trước; shallow)
`ProfileScreen` (`routes/_staff.profile.tsx`), `ProfileView` (`profile-view.tsx`), `UserMenu` (`user-menu.tsx`); server/core/db: `StaffAdmin` (`staff-access/admin.ts`), `user` (schema), `roles` (contracts `X_ROLES`, `PERMISSIONS`), `routes` (`api/routes.ts`).

## Còn lại của apps/web (shallow)
`MenuScreen` (`menu-screen.tsx`, C1/C1w), `DishCard`, `TogetherBlock` (`suggestions.tsx`), `MenuAdminScreen` (M4), `IngredientsScreen` (M6), `ImageField`, `ImageDrawer` (`drawer.tsx` bọc vaul, Portal), `DishFormView`, `DishCarousel`, `image-draft` (lib), `DataTable`, `Popover`, `Avatar`, `OverflowMenu`, bếp K1, phục vụ W1 (`ServiceScreen`, `SessionList`, `SessionDetail`), thanh toán, trợ lý AI.

## packages/ui (ngoài vùng sâu, trừ `Dialog`)
Viết tay kiểu shadcn (cva + `cn`): `Button` (variant default/outline/ghost/danger; size default/sm/lg/icon/icon-xs; `min-h-11`; mặc định `type="button"`), `Card`, `Badge`/`StatusBadge`, `Input`, `Textarea`, `Label`, `Banner` (tone info/warning/error), `Field`, `IconButton` (`label` bắt buộc -> `aria-label` + `title`), `ACTION_ICONS`, `cn`, `formatMoney`, `formatCountdown`; `theme.css` (token màu, font `Nunito Sans`).

## packages/db, packages/core khác
Drizzle SQLite, migration 0000-0007; các bounded context core khác (floor-plan, ordering, checkout...) không đọc ở lần này.

## scripts, spikes
Công cụ vận hành (`demo.ts`, `db-migrate.ts`, seed, `reset-password.ts`, scan-secrets...) và bốn spike S1-S4 (ngoài runtime).
