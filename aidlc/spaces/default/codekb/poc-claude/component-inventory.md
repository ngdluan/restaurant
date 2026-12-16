# Component Inventory

## apps/server (chủ yếu lướt)
Vỏ HTTP Elysia, SSE, host web build, cấu hình, bootstrap. Phụ thuộc: core, db, contracts, elysia, @google/adk. `main.ts`, `server.ts`, `web.ts`, `config.ts`, `bootstrap.ts`, `api/routes.ts`, `api/menu-routes.ts`, `api/ai-routes.ts`, `api/uploads.ts`, `api/pipeline.ts`, `ai/index.ts`, `pixabay.ts`, `realtime/index.ts`.

## apps/web
Giao diện TanStack Start cho khách, phục vụ, bếp, quản lý. Phụ thuộc: contracts, ui, lucide-react 1.89.0, @tanstack/react-table 8.21.3, @dnd-kit/core 6.3.1, qrcode, vaul ^1.1.2, embla-carousel-react ^8.6.0.

### Thành phần của intent `customer-ui-polish` (màn khách)
Mỗi thành phần dưới đây có một mục `###` riêng (tên khớp khối Scope of Analysis).

### GuestLayout
apps/web/src/routes/_guest.tsx (86). Route layout `/_guest`. State `info` (`loadGuestSession`), `useRealtime(["session:<id>"])` -> `model`, `status`, `stopReason`; cấp `GuestContext {sessionId, label, deviceLabel, state, status, availability, loads}`. Vẽ: `header` `sticky top-0 z-10 border-b bg-card px-4 py-2` (dòng 55-62) với `span.text-lg.font-bold.text-primary` chuỗi cứng "Table Ordering" và `span[data-testid=guest-label]` = `info.label`; `ConnectionBanner`; `Banner` lỗi khi `unauthenticated|forbidden`; `div.pb-20 > Outlet`; `nav[aria-label=Guest]` `fixed inset-x-0 bottom-0 z-10` với `nav-menu`, `nav-cart` ("Cart (n)", n = tổng số lượng), `nav-orders`. Chưa có phiên: màn "Scan the QR code"; hết phiên: xóa phiên và chuyển `/c6`. Không dùng `useShop`.

### CartScreen
apps/web/src/routes/_guest.c3.tsx (17). Route `/_guest/c3`: `main.mx-auto.max-w-2xl.p-4`, h1 "Cart", `CartPanel` (kèm `menuDishes` từ `useLiveMenu`).

### CartPanel
apps/web/src/components/cart-panel.tsx (212). Hành vi C3 (BR22.3), dùng chung C3, cột phải C1w và nhân viên (`waiter/StaffOrdering.tsx`). Props `onSent`, `onSessionClosed`, `menuDishes`. State `local` (giỏ mới hơn từ lỗi), `error`, `warning`, `notices`, `sending`, `confirming {count, version}`, `removing`, `serverUnavailable`; `sendKey` (ref, Idempotency-Key giữ sau lỗi mạng). Hàm `change`, `remove`, `addSuggested`, `removeUnavailable`, `askSend`, `confirmSend` (gọi `setFlash("Order sent")` rồi `navigate("/c4")` hoặc `onSent`), `handle` (SESSION_CLOSED, CART_LINE_REMOVED, CART_CHANGED, DISH_UNAVAILABLE). Truyền hết cho `CartView`; khối gợi ý qua `TogetherBlock`.

### CartView
apps/web/src/components/cart-view.tsx (198). View thuần C3; xuất `CartViewProps`, `addedByText`. `section[aria-label=Cart][data-testid=cart-view]`. Mỗi dòng `li > Card[c3-line-*]`: tên (`font-bold`) + giá `formatMoney(unitPrice*quantity)` (`tabular-nums`), "Added by ..."/"You" (`c3-added-*`), nhãn hết hàng (`c3-gone-*`), thông báo dòng (`c3-notice-*`, `role=status`), rồi MỘT hàng `flex items-center gap-2`: `Button outline icon` `-` (`c3-minus-*`), số lượng (`c3-qty-*`, `w-8`), `+` (`c3-plus-*`, tắt >= 20), `Input` ghi chú (`c3-note-*`, `maxLength 200`, lưu onBlur, `key` theo `cart.version`), `Button ghost` "Remove" (`c3-remove-*`). Card tổng (`c3-total`), `Banner` cảnh báo `c3-warning`, nút "Remove unavailable items" (`c3-remove-unavailable`), nút `Button size="lg"` "Send order" (`c3-send`, tắt khi `sending` hoặc có món hết). Hộp `Dialog open` "Send N items to the kitchen?" (`c3-confirm`, `c3-confirm-send`, `c3-confirm-back`) và "Remove X?" (`c3-remove-confirm`, `c3-remove-yes`, `c3-remove-no`). Giỏ rỗng `c3-empty`; `c3-count` sr-only. Test: `u4-ui.test.tsx`, `u7-ui.test.tsx`.

### OrdersScreen
apps/web/src/routes/_guest.c4.tsx (14). Route `/_guest/c4`: `main.mx-auto.max-w-2xl.p-4`, h1 "Your orders", `OrdersPanel`.

### OrdersPanel
apps/web/src/components/orders-panel.tsx (124). Hành vi C4 (BR22.4), dùng chung C4 và cột History của C1w. State `overrides`, `notices`, `error`, `busy`, `dialog {kind: cancel|request, item}`, `note`, `flash` (`takeFlash()` một lần khi mount). `cancel`, `request`, `withdraw`, `fail` (STATUS_CONFLICT, CANCEL_ALREADY_REQUESTED, CANCEL_REQUEST_CLOSED, SESSION_CLOSED); món lấy từ `guest.state.items` hợp nhất với `overrides` qua `newerItem`.

### OrdersView
apps/web/src/components/orders-view.tsx (221). View thuần C4; xuất `OrdersViewProps`, `sortHistory` (chưa phục vụ trước, Served sau), `decisionText`. `Banner info c4-flash` (thông báo "Order sent", đầu phần, trong luồng), `Banner` lỗi `c4-error`, `ul c4-items aria-live=polite`. Mỗi món `li > Card[c4-item-*]`: `"{quantity} × {dishName}"`, "Note: ...", `formatMoney`, `StatusBadge`, nút hủy `IconButton` icon-only (`ACTION_ICONS.cancel`, icon `X`, `c4-cancel-*`, chỉ khi `New`), nút chữ "Request cancel" (`c4-request-*`, chỉ khi Cooking/Ready), khối "Cancel requested" + "Withdraw cancel request" (`c4-pending-*`, `c4-withdraw-*`), `c4-decision-*`, `c4-notice-*`. Card "Subtotal" (`c4-subtotal`, `subtotalOf` từ `realtime/merge.ts`). `Dialog` `c4-cancel-dialog` (`c4-cancel-yes/no`) và `c4-request-dialog` (`Textarea c4-request-note` 200 ký tự, `c4-request-send`, `c4-request-keep`). Test: `u4-ui.test.tsx`.

### ConnectionBanner
apps/web/src/components/connection-banner.tsx (12). `Banner warning data-testid=reconnecting` "Reconnecting..." khi `status === "reconnecting"` (BR7.4); nằm trong luồng dưới header.

### shop (lib)
apps/web/src/lib/shop.tsx (91). `DEFAULT_SHOP` (name "My Restaurant", logoUrl null, primaryColor "#B4532A"), `loadShopOnce`/`refreshShop`/`resetShopCache` (một `GET /shop` mỗi lần tải trang, NFR2.8), `applyTheme` (ghi `--color-primary`), `shopInitial`, `ShopProvider` (bọc ở `__root.tsx`), `useShop()` -> `{shop, reload}`, `ShopMark({shop, size=32})` (logo qua `<img>` `shop-logo` hoặc chữ cái đầu `shop-initial`). Dùng ở `_staff.tsx` (header: `ShopMark` + `shop-name`), `c6.tsx` (`phone`), `_staff.m8.tsx`; CHƯA dùng ở `GuestLayout`. Test: `theme.test.tsx`.

### guest (lib)
apps/web/src/lib/guest.ts (26). `GuestState`, `GuestContext`, `useGuest()` (ném lỗi ngoài layout khách).

### flash (lib)
apps/web/src/lib/flash.ts (20). `setFlash(message)`, `takeFlash()`: một thông báo ngắn từ màn này sang màn sau qua `sessionStorage["guest.flash"]` (C3 -> C4 "Order sent"); lỗi lưu trữ bị nuốt có chủ ý.

## Thành phần của intent `admin-page-layout` (lần quét trước; nay shallow, mô tả giữ nguyên)
### TablesAdminView
apps/web/src/components/tables-admin-view.tsx. View thuần M7 "Table setup" (`main.max-w-4xl`): `Card > form m7-form` luôn render (lúc quét), `QueryTable` (`searchText`, filter `area`, `m7-tables`). Chưa có `formOpen`/`onAdd` lúc đó. Test: `m7.test.tsx`.

### TablesAdminScreen
apps/web/src/routes/_staff.m7.tsx. Route `/_staff/m7`; state `form`, `editing`, `errors`, `banner`, `notice`, `busy`; `useAsync(adminApi.listTables)`.

### IngredientsView
apps/web/src/components/ingredients-view.tsx. View thuần M6: nút `m6-add` khi `formOpen` false; `Card > form m6-form` khi mở; `QueryTable` `m6-ingredients`. Route `routes/_staff.m6.tsx`.

### MenuAdminView
apps/web/src/components/menu-admin-view.tsx. View thuần M4 (`max-w-6xl`): `Tabs idPrefix="m4"` Categories/Dishes, `m4-add-category`, `m4-add-dish`, `Dialog` xóa (`m4-confirm-*`). Test: `m4.test.tsx`, `menu-admin-tabs.test.tsx`.

### AccountsView
apps/web/src/components/accounts-view.tsx. View thuần A1/tab Users: `PageShell` hoặc `EmbeddedShell`; nút `a1-add`, form `a1-add-form`, `QueryTable` cột Display name/Username/Email/Role/Status/Actions; `AddForm`, `EditForm`. Test: `a1.test.tsx`.

### AccountsScreen
apps/web/src/components/accounts-screen.tsx. State `formOpen`, `form`, `editingId`, `editForm`, `errors`, `banner`, `busy`; dùng làm A1 và tab Users (`embedded`).

### UsersScreen
apps/web/src/routes/_staff.m9.tsx. M9 "User management": `Tabs idPrefix="m9"` Users (nhúng `AccountsScreen embedded`) và Permissions (`PermissionsPanel` -> `PermissionsMatrixView`).

### Tabs
apps/web/src/components/tabs.tsx. `Tabs` (controlled), `TabPanel` (`hidden` khi không chọn), `TabDef`; WAI-ARIA; không có slot cùng dòng với tablist.

### QueryTable
apps/web/src/components/query-table.tsx. Search + filter + `DataTable` + pager; thanh công cụ `flex flex-wrap items-center gap-2` với `toolbarExtra` (chưa view nào dùng).

### DataTableSearch
apps/web/src/components/data-table-search.tsx. Ô tìm kiếm có icon `Search`/`X`; `relative w-full sm:max-w-sm`.

### PermissionsMatrixView
apps/web/src/components/permissions-matrix-view.tsx. Tab Permissions của M9 (thay `kitchen-access-view.tsx`). Chỉ lướt.

### account-rules (lib)
apps/web/src/lib/account-rules.ts. `creatableRoles`, `rowActions`, `FORBIDDEN_TEXT`.

### adminApi (lib)
apps/web/src/lib/admin.ts. `adminApi` (xem api-documentation.md), `fieldErrors`, `checkDishImageFile`, `dishImageErrorText`.

### staff (lib)
apps/web/src/lib/staff.ts. `StaffContext`, `useStaff`, `useReloadMe`, `NAV_BY_ROLE`, `SETUP_NAV`, `visibleSetupNav`. Chỉ lướt.

## Thành phần của intent `profile-account-redesign` (lần trước; shallow, đọc lại tệp khi cần)
- `ProfileScreen` (`routes/_staff.profile.tsx`), `ProfileView` (`components/profile-view.tsx`), `UserMenu` (`components/user-menu.tsx`), `StaffLayout` (`routes/_staff.tsx`: header với `ShopMark` + tên quán, `UserMenu`, `StaffContext`, `ReloadMeContext`, `SessionExpiredDialog`).
- Server/core/db: `StaffAccess` (`packages/core/src/staff-access/index.ts`), `StaffAdmin` (`admin.ts`), `user` (schema), `roles` (contracts `X_ROLES`, `PERMISSIONS`), `routes` (server `api/routes.ts`).

## Còn lại của apps/web (shallow)
`MenuScreen` (`components/menu-screen.tsx`, C1/C1w, dùng `CartPanel`/`OrdersPanel`), `DishCard`, `TogetherBlock` (`suggestions.tsx`), `MenuAdminScreen` (M4 route), `IngredientsScreen` (M6 route), `ImageField`, `ImageDrawer` (`drawer.tsx` bọc vaul, Portal), `DishFormView`, `DishCarousel`, `image-draft` (lib), `DataTable`, `Popover`, `Avatar`, `OverflowMenu`, bếp K1, phục vụ, thanh toán, trợ lý AI.

## packages/ui (đọc để trả lời, ngoài tập snapshot)
Viết tay kiểu shadcn (cva + `cn`): `Button` (variant default/outline/ghost/danger; size default/sm/lg/icon/icon-xs; `min-h-11`; mặc định `type="button"`), `Card` (`rounded-xl border p-4 shadow-sm`), `Badge`/`StatusBadge`, `Input`, `Textarea`, `Label`, `Banner` (tone info/warning/error; `role` alert cho error, status cho còn lại), `Field`, `IconButton` (`label` bắt buộc -> `aria-label` + `title`), `ACTION_ICONS` (nhãn tiếng Anh mặc định; `cancel` = icon `X`), `Dialog` (`<dialog>` gốc, `m-auto w-[min(28rem,92vw)]`, không `showModal`), `cn`, `formatMoney` (`Intl.NumberFormat("en-US")` + " ₫"), `formatCountdown`; `theme.css` (token màu, font `Nunito Sans`).

## packages/db, packages/core khác
Drizzle SQLite, migration 0000-0007; các bounded context core khác không đọc ở lần này.

## scripts, spikes
Công cụ vận hành (`demo.ts`, `db-migrate.ts`, seed, `reset-password.ts`, scan-secrets...) và bốn spike S1-S4 (ngoài runtime).
