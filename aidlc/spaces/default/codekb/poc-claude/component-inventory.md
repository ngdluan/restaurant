# Component Inventory

## apps/server (chủ yếu lướt)
Vỏ HTTP Elysia, SSE, host web build, cấu hình, bootstrap. Phụ thuộc: core, db, contracts, elysia, @google/adk. `main.ts`, `server.ts`, `web.ts`, `config.ts`, `bootstrap.ts`, `api/routes.ts`, `api/menu-routes.ts`, `api/ai-routes.ts`, `api/uploads.ts`, `api/pipeline.ts`, `ai/index.ts`, `pixabay.ts`, `realtime/index.ts`.

## apps/web
Giao diện TanStack Start cho khách, phục vụ, bếp, quản lý. Phụ thuộc: contracts, ui, lucide-react 1.89.0, @tanstack/react-table 8.21.3, @dnd-kit/core 6.3.1, qrcode 1.5.4, vaul ^1.1.2, embla-carousel-react ^8.6.0.

## Thành phần của intent `guest-table-menu` (khu khách, header, chia sẻ phiên)
Mỗi thành phần dưới đây có một mục `###` riêng (tên khớp khối Scope of Analysis).

### GuestHeader
apps/web/src/components/guest-header.tsx (28). `GuestHeader({tableLabel})`: `header.sticky.top-0.z-10.border-b.bg-card`, hàng `mx-auto flex max-w-2xl items-center justify-between`; trái `ShopMark` 32 px + tên quán `guest-shop-name`; phải `span.rounded-full.bg-muted.px-3.py-1.text-sm.font-semibold` `guest-label` (tên bàn, KHÔNG bấm được). `useEffect` đặt `document.title`. Không nhận `sessionId`; test `guest-header.test.tsx` render không có router/`GuestContext`. Chỗ gắn dropdown tên bàn.

### GuestLayout
apps/web/src/routes/_guest.tsx (80). Route layout `/_guest`: `loadGuestSession()` (localStorage) -> `info {sessionId, label, deviceLabel?}`; `useRealtime(["session:<id>"])`; `session-closed` -> `clearGuestSession` + `/c6`; chưa có phiên -> "Scan the QR code"; vẽ `GuestContext`, `<GuestHeader tableLabel={info.label} />`, `ConnectionBanner`, banner `unauthenticated|forbidden`, `Outlet` (`pb-20`), nav dưới `Menu /c1`, `Cart (n) /c3`, `Orders /c4` (không có mục dẫn tới `/c7`).

### guest (lib)
apps/web/src/lib/guest.ts (30). `GuestState {sessionId, label, deviceLabel, state, availability, loads, status}`, `GuestContext`, `useGuest()` (ném lỗi nếu ngoài layout khách).

### InviteQrDialog
apps/web/src/components/waiter/InviteQrDialog.tsx (92). Popup mời dùng lại được: props `{sessionId, label, onClose}`; `Dialog open title="Invite to <label>" className="w-[min(26rem,94vw)]" onDismiss=onClose data-testid="w1-invite-dialog"` chứa `InviteView` và nút Close `w1-invite-close`. State `join`, `qr`, `state`, `busy`; khi mount: `loadJoin(sessionId)` còn hạn và có `shortCode` thì dùng, ngược lại `create()` = `POST /sessions/{id}/join-codes` + `saveJoin`; QR bằng `QRCode.toDataURL(joinUrl, {width: 256, margin: 1})`; đếm ngược `useNow(250)`. Không phụ thuộc vai trò nhân viên (chỉ `api`, cookie của người gọi). Hiện chỉ `waiter/ServiceScreen.tsx` dùng. Không hiện tên bàn ngoài tiêu đề.

### InviteView
apps/web/src/components/invite-view.tsx (136). View thuần "mời": `section[aria-label=Invite] invite-view`; `InviteState` loading|ready|error; `Card` "Scan to join this session", ảnh `c7-qr` 256 px (mờ khi hết hạn) hoặc `c7-placeholder`; khối mã ngắn `c7-short-block` (`c7-short-code` định dạng bởi `formatShortCode` "ABC 234", `c7-copy-code`); khối liên kết `c7-link-block` (`input readOnly c7-link`, `c7-copy-link`); `c7-countdown`; `c7-live` (`countdownAnnouncement`); nút `c7-new` "New code" hoặc `c7-retry`; `Banner c7-error`. Props `{state, qr, remainingMs, busy, onNew, onRetry, join?}`. Dùng bởi `InviteScreen` và `InviteQrDialog`.

### InviteScreen
apps/web/src/routes/_guest.c7.tsx (71). Route `/_guest/c7` "Invite someone": một lần mỗi lượt vào (`started` ref) gọi `POST /sessions/{guest.sessionId}/join-codes`, QR 256 px, đếm ngược `useNow(1000)`; `SESSION_CLOSED` -> `/c6`; link "Back to the menu". Trùng logic với `InviteQrDialog`; không có liên kết dẫn tới.

### join-store (lib)
apps/web/src/lib/join-store.ts (50). Phía nhân viên và popup: `StoredJoin {joinUrl, shortCode?, expiresAt}`, `saveJoin/loadJoin` trong `sessionStorage` khóa `join:<sessionId>`. Phía khách: `GuestSessionInfo {sessionId, label, deviceLabel?}`, `saveGuestSession/loadGuestSession/clearGuestSession` trong `localStorage` khóa `guest.session`.

### Popover
apps/web/src/components/popover.tsx (93). `Popover({open, onOpenChange, className})` bọc `div.relative.inline-block`; đóng khi `mousedown` ngoài và Escape; `PopoverTrigger` (`cloneElement` thêm `aria-expanded`, `aria-controls`, `aria-haspopup="dialog"`, `onClick` bật/tắt); `PopoverContent({align: start|center|end})` `absolute top-full z-50 mt-2 rounded-lg border bg-card p-4 shadow-md`, `role="dialog"`, chỉ vẽ khi `open`.

### OverflowMenu
apps/web/src/components/overflow-menu.tsx (70). `OverflowMenu({label, items, testId, className})`: trigger là `Button outline icon` với `MoreHorizontal`, `PopoverContent align="end" w-52 p-1`, `ul` các nút `min-h-11` (`OverflowItem {id, label, icon?, onSelect, disabled?, danger?, testId?, pressed?}`); chọn mục `setOpen(false)` rồi `onSelect`. Dùng ở bảng admin; trigger không đổi được thành chữ.

### Dialog
packages/ui/src/field.tsx (hàm ở dòng ~100-133). `<dialog open>` gốc, props `{title, onDismiss?, className?, ...}`; lớp `fixed inset-0 z-50 m-auto h-fit max-h-[90vh] w-[min(28rem,92vw)] overflow-auto ... shadow-[0_0_0_100vmax_rgb(0_0_0/0.45)]`, `autoFocus`, Escape -> `onDismiss`; `h2#dialog-title` cố định (trùng id nếu hai dialog); không `showModal()`, không bẫy focus.

### TableSessions
packages/core/src/table-sessions/index.ts (389). Lớp miền phiên bàn: `openSession` (SA, M), `createJoinCode(tx, actor, sessionId)` (`assertSessionOpen`; thiết bị khách khác phiên -> `FORBIDDEN`), `issueJoinCode` (`newToken(16)`, `newShortCode` thử lại <= 10 lần, TTL `JOIN_CODE_TTL_MS`), `findCode` (mã dài hoặc mã ngắn), `getJoinInfo`, `join`, `replayJoin` (60 s), `authenticateDevice`, `canSubscribe`, `closeSession` (vô hiệu mã chưa dùng).

### ServerRoutes
apps/server/src/api/routes.ts (~906). Khai báo `defineRoute` của API; phần liên quan: `joinUrl()`, `replayWithNewCode`, `limitShortLookups`, `GET|POST /join/{code}`, `POST /sessions`, `POST /sessions/{sessionId}/join-codes` (`auth: "any"`); quyền ở `X_ROLES` (`packages/contracts/src/roles.ts`); giới hạn tốc độ `join-codes` ở `api/pipeline.ts`.

## Thành phần từ các intent trước (shallow; số dòng cũ)
- Staff Tables/QR (`table-qr-popup-login-tab`): `TablesScreen` (`routes/_staff.m1.tsx`, nút QR/Open session mở popup), `QrScreen` (`_staff.m2.$sessionId.tsx`, trang QR cũ), `LoginScreen` (`routes/index.tsx`, đăng nhập + tab), `JoinScreen` (`routes/join.$code.tsx`, `GET|POST /join/{code}`), `StaffLayout` (`_staff.tsx`), `StaffAccess` (`packages/core/src/staff-access/index.ts`, `login`), `TablesAdminView`/`TablesAdminScreen` (M7), `api (lib)` (`lib/api.ts`: `api<T>`, `ApiError`, Idempotency-Key, thử lại một lần), `Tabs` (`components/tabs.tsx`, điều khiển, `TabList` trong từng `TabPanel`).
- Màn khách (`customer-ui-polish`): `CartScreen` -> `CartPanel` -> `CartView`; `OrdersScreen` -> `OrdersPanel` -> `OrdersView`; `ConnectionBanner`; `shop (lib)` (`lib/shop.tsx`: `DEFAULT_SHOP`, `loadShopOnce`, `applyTheme`, `ShopProvider`, `useShop`, `ShopMark`); `flash (lib)`.
- Admin (`admin-page-layout`): `IngredientsView` (M6), `MenuAdminView` (M4), `AccountsView`/`AccountsScreen`, `UsersScreen` (M9), `QueryTable`, `DataTableSearch`, `PermissionsMatrixView`, `account-rules`, `adminApi`, `staff (lib)` (`HOME_PATH`, `NAV_BY_ROLE`, `canManageSessions`).
- Hồ sơ: `ProfileScreen`, `ProfileView`, `UserMenu`; `StaffAdmin`, `user` schema, `roles` contracts.
- Còn lại: `MenuScreen` (C1/C1w), `DishCard`, `TogetherBlock`, `ImageField`, `ImageDrawer` (vaul), `DishFormView`, `DishCarousel`, `DataTable`, `Avatar`, bếp K1, phục vụ W1 (`ServiceScreen`, `SessionList`, `SessionDetail`), thanh toán, trợ lý AI.

## packages/ui (ngoài `Dialog`, shallow)
Viết tay kiểu shadcn (cva + `cn`): `Button` (variant default/outline/ghost/danger; size default/sm/lg/icon/icon-xs; `min-h-11`; mặc định `type="button"`), `Card`, `Badge`/`StatusBadge`, `Input`, `Textarea`, `Label`, `Banner` (tone info/warning/error), `Field`, `IconButton`, `ACTION_ICONS`, `cn`, `formatMoney`, `formatCountdown`; `theme.css` (token màu, font `Nunito Sans`).

## packages/db, packages/core khác
Drizzle SQLite, migration 0000-0007 (kế tiếp 0008); các bounded context core khác (floor-plan, ordering, checkout...) không đọc ở lần này.

## scripts, spikes
Công cụ vận hành (`demo.ts`, `db-migrate.ts`, seed, `reset-password.ts`, scan-secrets...) và bốn spike S1-S4 (ngoài runtime).
