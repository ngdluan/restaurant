# Component Inventory

## apps/server (chủ yếu lướt)
Vỏ HTTP Elysia, SSE, host web build, cấu hình, bootstrap. Phụ thuộc: core, db, contracts, elysia, @google/adk. `main.ts`, `server.ts`, `web.ts`, `config.ts`, `bootstrap.ts`, `api/routes.ts`, `api/menu-routes.ts`, `api/ai-routes.ts`, `api/uploads.ts`, `api/pipeline.ts`, `ai/index.ts`, `pixabay.ts`, `realtime/index.ts`.

## apps/web
Giao diện TanStack Start cho khách, phục vụ, bếp, quản lý. Phụ thuộc: contracts, ui, lucide-react 1.89.0, @tanstack/react-table 8.21.3, @dnd-kit/core 6.3.1, qrcode 1.5.4, vaul ^1.1.2, embla-carousel-react ^8.6.0.

## Thành phần của intent `share-popup-fit` (kích thước/xếp lớp `Dialog`, `Drawer`, popup chia sẻ phiên của khách)
Mỗi thành phần dưới đây có một mục `###` riêng (tên khớp khối Scope of Analysis).

### GuestHeader
apps/web/src/components/guest-header.tsx (82). `GuestHeader({tableLabel, sessionId?})`: `header.sticky.top-0.z-10.border-b.bg-card.px-4.py-2` (stacking context z-10), hàng `mx-auto flex max-w-2xl items-center justify-between`; trái `ShopMark` 32 px + `guest-shop-name`; phải: có `sessionId` thì `Popover` + nút `guest-label` (caret ▾, `aria-haspopup="menu"`) + `GuestHeaderMenu` (`role="menu"`, `w-52`, một mục `guest-menu-share` "Share this session"), kèm `{inviteOpen ? <InviteQrDialog sessionId label onClose/> : null}` dựng NGOÀI `Popover` nhưng TRONG `<header>` (dòng 70-72); không có `sessionId` thì `span guest-label`. `useEffect` đặt `document.title`. Test `guest-header.test.tsx` render tĩnh (không router/`GuestContext`) và chỉ kiểm markup (menu đóng, một mục menu, route `/c7` đã gỡ); không có test cho popup mở.

### InviteQrDialog
apps/web/src/components/waiter/InviteQrDialog.tsx (92). Props `{sessionId, label, onClose}`; `Dialog open title="Invite to <label>" className="w-[min(26rem,94vw)]" onDismiss=onClose data-testid="w1-invite-dialog"`; thân: `InviteView` rồi `div.mt-3.flex.justify-end` chứa `Button outline` Close `w1-invite-close` (dòng 85-89) ở ĐÁY dialog. State `join`, `qr`, `state`, `busy`; khi mount: `loadJoin(sessionId)` còn hạn và có `shortCode` thì dùng, ngược lại `create()` = `POST /sessions/{id}/join-codes` + `saveJoin`; QR `QRCode.toDataURL(joinUrl, {width: 256, margin: 1})`; đếm ngược `useNow(250)`. Dùng bởi `waiter/ServiceScreen.tsx`, `_staff.m1.tsx` và `GuestHeader`. Chiều cao hiển thị ~700 px (xem architecture.md). Chỉ có nút Close và Escape để đóng.

### InviteView
apps/web/src/components/invite-view.tsx (136). View thuần "mời": `section[aria-label=Invite].flex.flex-col.items-center.gap-3` `invite-view`; `InviteState` loading|ready|error; `Card` (`p-4`, `gap-3`) gồm: dòng "Scan to join this session" (`text-lg`), ảnh `c7-qr` 256x256 (mờ khi hết hạn) hoặc `c7-placeholder` `h-64 w-64`; khối mã ngắn `c7-short-block` (`c7-short-code` `text-3xl`, định dạng bởi `formatShortCode` "ABC 234", `c7-copy-code`); khối liên kết `c7-link-block` (`input readOnly c7-link` `min-h-11`, `c7-copy-link`); `c7-countdown` `text-xl`; `c7-live` (sr-only); nút `c7-new` "New code" hoặc `c7-retry`; `Banner c7-error`. Props `{state, qr, remainingMs, busy, onNew, onRetry, join?}`. Dùng bởi `InviteQrDialog`. Không giới hạn chiều cao, không tự cuộn; chiều cao cố định bởi QR 256 px.

### Dialog
packages/ui/src/field.tsx (hàm ở dòng 100-133). `<dialog open>` gốc (không modal), props `{title, onDismiss?, onKeyDown?, className?, ...dialogProps}`; lớp `fixed inset-0 z-50 m-auto h-fit max-h-[90vh] w-[min(28rem,92vw)] overflow-auto rounded-xl border border-border bg-card p-5 shadow-[0_0_0_100vmax_rgb(0_0_0/0.45)]` (nền mờ bằng bóng lan vì không có `::backdrop`); `className` truyền vào hợp nhất bằng `cn`; `tabIndex={-1}`, `autoFocus`; Escape -> `stopPropagation` + `onDismiss`; không có handler bấm nền; `h2#dialog-title` cố định (trùng id nếu hai dialog); không `showModal()`, không bẫy focus. Nhờ `fixed`, nhưng `z-50` chỉ có nghĩa trong stacking context gần nhất của tổ tiên (xem `GuestHeader`). Test `packages/ui/test/field.test.tsx` kiểm `fixed`, `inset-0` và Escape -> `onDismiss` (gọi hàm thành phần, không DOM), không kiểm `max-h`/`dvh`. Người dùng: InviteQrDialog, SoldOutDialog (`w-[min(32rem,94vw)]`), OrderingForBar, SessionDetail (2), DecisionDialog, ConfirmCheckoutDialog, cart-view (2), orders-view (2), menu-admin-view, session-expired-dialog.

### Drawer
apps/web/src/components/drawer.tsx (101). Bộ shadcn-style trên `vaul`: `Drawer`, `DrawerTrigger`, `DrawerClose`, `DrawerOverlay` (`fixed inset-0 z-50 bg-black/50`), `DrawerContent` (`Portal`; `fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[90vh] w-full max-w-3xl flex-col rounded-t-2xl`, tay nắm kéo `h-1.5 w-12`), `DrawerHeader`, `DrawerFooter`, `DrawerTitle`, `DrawerDescription`. Cùng đơn vị `vh` như `Dialog`; không tự `overflow` (con quyết định). Qua Portal nên không bị nhốt z; vaul tự xử lý đóng bằng kéo/bấm nền. Người dùng (shallow): `image-drawer.tsx`.

## Thành phần từ các intent trước (shallow; số dòng cũ)
- Khu khách `guest-table-menu` (8a750cf): `GuestLayout` (`routes/_guest.tsx`: `loadGuestSession`, `useRealtime`, `GuestContext`, nav `fixed bottom-0 z-10`), `guest (lib)` (`lib/guest.ts`: `GuestContext`, `useGuest`), `join-store (lib)` (`lib/join-store.ts`: `saveJoin/loadJoin` sessionStorage `join:<id>`, `saveGuestSession/loadGuestSession/clearGuestSession` localStorage `guest.session`), `Popover` (`components/popover.tsx`: đóng khi `mousedown` ngoài và Escape; `PopoverContent` `absolute top-full z-50`), `OverflowMenu` (`components/overflow-menu.tsx`), `TableSessions` (`packages/core/src/table-sessions/index.ts`: `createJoinCode`, `issueJoinCode`, `findCode`, `join`, `closeSession`), `ServerRoutes` (`apps/server/src/api/routes.ts`: `POST /sessions/{id}/join-codes` `auth: "any"`, `GET|POST /join/{code}`).
- Staff Tables/QR (`table-qr-popup-login-tab`): `TablesScreen` (`routes/_staff.m1.tsx`, mở popup), `QrScreen` (`_staff.m2.$sessionId.tsx`), `LoginScreen` (`routes/index.tsx`), `JoinScreen` (`routes/join.$code.tsx`), `StaffLayout` (`_staff.tsx`), `StaffAccess`, `TablesAdminView`/`TablesAdminScreen` (M7), `api (lib)`, `Tabs` (`components/tabs.tsx`).
- Màn khách (`customer-ui-polish`): `CartScreen` -> `CartPanel` -> `CartView`; `OrdersScreen` -> `OrdersPanel` -> `OrdersView`; `ConnectionBanner`; `shop (lib)` (`lib/shop.tsx`); `flash (lib)`; `MenuScreen` (nút giỏ `fixed bottom-16 z-10`, `AssistantFab` z-20, `AssistantPanel` z-30 `max-h-[80vh]`).
- Admin (`admin-page-layout`): `IngredientsView` (M6), `MenuAdminView` (M4), `AccountsView`/`AccountsScreen`, `UsersScreen` (M9), `QueryTable`, `DataTableSearch`, `PermissionsMatrixView`, `account-rules`, `adminApi`, `staff (lib)`.
- Hồ sơ: `ProfileScreen`, `ProfileView`, `UserMenu`; `StaffAdmin`, `user` schema, `roles` contracts.
- Còn lại: `DishCard`, `TogetherBlock`, `ImageField`, `ImageDrawer` (vaul), `DishFormView`, `DishCarousel`, `DataTable`, `Avatar`, bếp K1, phục vụ W1 (`ServiceScreen`, `SessionList`, `SessionDetail`), thanh toán, trợ lý AI.

## packages/ui (ngoài `Dialog`, shallow)
Viết tay kiểu shadcn (cva + `cn`): `Button` (variant default/outline/ghost/danger; size default/sm/lg/icon/icon-xs; `min-h-11`; mặc định `type="button"`), `Card` (`rounded-xl border bg-card p-4 shadow-sm`), `Badge`/`StatusBadge`, `Input`, `Textarea`, `Label`, `Banner` (tone info/warning/error), `Field`, `IconButton`, `ACTION_ICONS`, `cn`, `formatMoney`, `formatCountdown`; `theme.css` (token màu, font `Nunito Sans`, khóa cuộn `body:has(dialog[open])`).

## packages/db, packages/core khác
Drizzle SQLite, migration 0000-0007 (kế tiếp 0008); các bounded context core khác (floor-plan, ordering, checkout...) không đọc ở lần này.

## scripts, spikes
Công cụ vận hành (`demo.ts`, `db-migrate.ts`, seed, `reset-password.ts`, scan-secrets...) và bốn spike S1-S4 (ngoài runtime).
