## Developer Code Scan Results

Intent `customer-ui-polish`, quét tập trung (focused), depth Minimal. Mọi tệp đọc từ cây làm việc (nền d201fe6b65e10aaefed4a502f37df659bee380fa, có thay đổi chưa commit ở các màn admin; các tệp khách không bị đổi so với HEAD).

### Scan Coverage
- **Analyzed deeply**:
  - apps/web/src/routes/_guest.tsx (layout khách: header, nav dưới, banner)
  - apps/web/src/routes/_guest.c1.tsx, _guest.c3.tsx, _guest.c4.tsx, c6.tsx, __root.tsx
  - apps/web/src/components/cart-view.tsx, cart-panel.tsx, orders-view.tsx, orders-panel.tsx
  - apps/web/src/components/connection-banner.tsx, closed-view.tsx (đọc đầu tệp), menu-screen.tsx (nhánh `wide` và nút "View cart")
  - apps/web/src/lib/shop.tsx, guest.ts, flash.ts, join-store.ts (đầu tệp)
  - apps/web/src/styles.css
  - apps/web/test/u4-ui.test.tsx, u7-ui.test.tsx (phần C3/C4), theme.test.tsx (danh sách test)
  - Ngoài tập snapshot, chỉ ĐỌC để trả lời câu hỏi (không khai là phân tích sâu): packages/ui/src/{utils,components,field,icon-button,action-icons,theme.css}, packages/contracts/src/schemas.ts (`ShopProfileSchema`), apps/server/src/api/routes.ts (`GET /shop`)
- **Skimmed only**: apps/web/src/components/{dish-card,dish-carousel,suggestions,orders-panel phần phụ}.tsx, apps/web/src/lib/{api,hooks,recommendations,menu-view}.ts, apps/web/test/ (còn lại), apps/web/src/components/{checkout,kitchen,waiter,assistant}/, apps/web/src/routes/_staff.*, apps/server/, packages/core, packages/db
- **Left out**: apps/web/dist/, node_modules/ (build output, dependency); `.claude/`, `aidlc/` và các thư mục harness (không phải mã dự án)

### Packages Found
- apps/web — app — TypeScript/React 19 (TanStack Start) — giao diện khách (route `_guest.*`, `c6`, `join.$code`) và nhân viên (`_staff.*`)
- packages/ui (`@app/ui`) — lib — TypeScript/React — primitive viết tay kiểu shadcn: `Button`, `Card`, `Badge`, `StatusBadge`, `Input`, `Textarea`, `Label`, `Banner`, `Dialog`, `IconButton`, `ACTION_ICONS`, `formatMoney`, `cn`, `theme.css`
- packages/contracts (`@app/contracts`) — lib — TypeBox — `ShopProfile`, `Cart`, `CartLine`, `OrderItemView`, `SessionChannelState`

### Build System
- **Type**: Bun workspaces + Turborepo; web build bằng `bun --bun vite build`; Tailwind 4.3.5 qua `@tailwindcss/vite`
- **Config Files**: package.json, apps/web/vite.config.ts, apps/web/src/styles.css (`@import "tailwindcss"; @import "@app/ui/theme.css"; @source ../../../packages/ui/src`), packages/ui/src/theme.css
- **Build Dependencies**: apps/web -> @app/ui, @app/contracts

### APIs Discovered
- REST công khai `GET /shop` -> `ShopProfile {name, logoUrl|null, phone|null, address|null, primaryColor}` (apps/server/src/api/routes.ts, `auth: "public"`) — 1 endpoint dùng cho tên/logo quán
- Guest: `PATCH|DELETE /sessions/{id}/cart/lines/{lineId}`, `POST /sessions/{id}/cart/lines`, `POST /sessions/{id}/orders {cartVersion}`, `POST /items/{id}/cancel`, `POST /items/{id}/cancel-requests`, `POST /cancel-requests/{id}/withdraw` (gọi từ `CartPanel`, `OrdersPanel`)
- SSE kênh `session:<id>` qua `useRealtime` (state giỏ + danh sách món)

### Frameworks & Libraries
- React 19.3.1, TanStack Router 1.171.0 / Start 1.170.1 — routing, SSR
- Tailwind 4.3.5 — style; token qua `@theme` trong packages/ui/src/theme.css (`primary`, `muted`, `card`, `border`, `danger`...)
- class-variance-authority 0.7.1, clsx, tailwind-merge — biến thể UI
- lucide-react 1.89.0 — icon (`X` cho nút Cancel của món)

### Test Coverage
- **Test Directories**: apps/web/test (markup tĩnh), packages/ui/test (`button-variants`, `contrast`, `field`, `icon-button`)
- **Test Frameworks**: `bun test` + `renderToStaticMarkup`; không có test tương tác/trình duyệt
- **Coverage Config**: absent (chủ ý của team)

### Code Quality Indicators
- **Linting**: Biome (biome.json, lineWidth 110, double quote); `noDangerouslySetInnerHtml` = error; `tsc --noEmit` strict
- **CI/CD**: không có; cổng cục bộ `bun run verify`
- **Documentation**: comment đầu tệp gắn mã BR/AC/FR

### Technical Debt Signals
- Không có i18n: toàn bộ chuỗi tiếng Anh cứng trong TSX (ví dụ "Send order", "Remove", "Order sent", "Table Ordering") — quy ước team: UI tiếng Anh.
- Tiêu đề "Table Ordering" cứng ở hai nơi (`routes/_guest.tsx` dòng 57 và `<title>` trong `routes/__root.tsx` dòng 13) trong khi dữ liệu tên quán đã có sẵn (`useShop`).
- Hộp thoại dùng thẻ `<dialog open>` KHÔNG modal (xem Handoff): vị trí phụ thuộc luồng văn bản, không cố định theo viewport.
- Nhiều id test `data-testid` khoá bố cục (`c3-*`, `c4-*`, `guest-label`, `nav-*`); đổi markup phải giữ nguyên.

## Handoff Summary
- **Intent-relevant finding**: màn khách gồm các điểm sau (đường dẫn và tên chính xác):

  1. **Thanh đầu (header)**: `GuestLayout` trong `apps/web/src/routes/_guest.tsx` dòng 55-62: `<header className="sticky top-0 z-10 border-b border-border bg-card px-4 py-2">` chứa `<span className="text-lg font-bold text-primary">Table Ordering</span>` (chuỗi cứng, dòng 57) và `<span data-testid="guest-label">{info.label}</span>` (nhãn bàn). Tên quán/logo KHÔNG được dùng ở đây. `<title>` cứng `"Table Ordering"` ở `routes/__root.tsx` dòng 13. Nav dưới (`fixed inset-x-0 bottom-0 z-10`, dòng 70-83) có `nav-menu`, `nav-cart` ("Cart ({lineCount})"), `nav-orders`; nội dung chừa `pb-20`.

  2. **Giỏ hàng**: route `routes/_guest.c3.tsx` (`CartScreen`, h1 "Cart") -> `CartPanel` (`components/cart-panel.tsx`, hành vi/state/API) -> `CartView` (`components/cart-view.tsx`, thuần trình bày). Trong `CartView`, mỗi dòng là `<li><Card data-testid="c3-line-{id}">`: tên món + giá dòng `formatMoney(unitPrice * quantity)` (dòng 73-76), "Added by..." (`addedByText`), nút `-` (`c3-minus-*`, `variant="outline" size="icon"`, `aria-label "Fewer ..."`) / số lượng `c3-qty-*` / nút `+` (`c3-plus-*`, tắt khi >= 20) / `Input` ghi chú (`c3-note-*`, `maxLength 200`, placeholder "Note", lưu khi `onBlur`) / nút "Remove" (`c3-remove-*`, `variant="ghost"`) — tất cả CÙNG MỘT hàng `flex items-center gap-2` (dòng 94-139), đây là nguyên nhân bố cục chật trên điện thoại. Tổng tiền + nút "Send order" (`c3-send`, `size="lg"`) trong một `Card` cuối (dòng 146-168). Khối gợi ý "Often ordered together" (`TogetherBlock` trong `suggestions.tsx`) vẽ trên tổng tiền qua prop `suggestions`. Cùng `CartPanel` còn được dùng ở cột phải của C1w (`menu-screen.tsx` dòng 232) và màn nhân viên (`waiter/StaffOrdering.tsx`), nên đổi `CartView` ảnh hưởng cả hai.

  3. **Danh sách món đã đặt**: route `routes/_guest.c4.tsx` (`OrdersScreen`, h1 "Your orders") -> `OrdersPanel` (`components/orders-panel.tsx`) -> `OrdersView` (`components/orders-view.tsx`). Mỗi món là `Card data-testid="c4-item-{id}"` (dòng 87-156): `"{quantity} × {dishName}"`, ghi chú "Note: ...", giá `formatMoney(...)`, `StatusBadge`, và với `status === "New"` nút hủy `IconButton` icon-only `ACTION_ICONS.cancel` (icon `X`, nhãn "Cancel {dishName}", `c4-cancel-*`, dòng 102-111); Cooking/Ready có nút chữ "Request cancel" (`c4-request-*`); yêu cầu hủy đang chờ có "Withdraw cancel request" cho người yêu cầu. Cuối: Card "Subtotal" (`c4-subtotal`). Hộp thoại hủy/yêu cầu hủy: `Dialog` (`c4-cancel-dialog`, `c4-request-dialog`). Cũng được dùng ở cột "History" của C1w (`menu-screen.tsx` dòng 236).

  4. **Popup/toast "Send order" và vì sao ở đầu trang, không thấy khi cuộn**: có HAI cơ chế, đều KHÔNG cố định theo viewport:
     - (a) Hộp xác nhận gửi: `CartView` dòng 169-180 render `<Dialog open title="Send N items to the kitchen?" data-testid="c3-confirm">` với `Dialog` ở `packages/ui/src/field.tsx` dòng 94-114 = thẻ `<dialog>` gốc, được gắn thuộc tính `open` (KHÔNG gọi `showModal()`), lớp `m-auto w-[min(28rem,92vw)] ...`. Một `<dialog open>` không modal dùng `position: absolute` theo stylesheet mặc định của trình duyệt và nằm ở vị trí tĩnh trong luồng (cuối `section#cart-view`, ngay sau thẻ Total), không có backdrop, không có `top`/`fixed`; nó cuộn cùng trang nên khi danh sách giỏ dài hoặc đã cuộn, hộp có thể nằm ngoài tầm nhìn (cần kiểm chứng trên trình duyệt). Cùng cơ chế cho hộp xóa dòng `c3-remove-confirm` và các hộp của C4. Chưa kiểm chứng trên trình duyệt; kết luận từ mã và CSS mặc định của `<dialog>`.
     - (b) Thông báo sau khi gửi "Order sent": `CartPanel.confirmSend` (dòng 146-167) gọi `setFlash("Order sent")` (`lib/flash.ts`, lưu `sessionStorage` khóa `guest.flash`) rồi `navigate({ to: "/c4" })`. `OrdersPanel` đọc `takeFlash()` một lần (dòng 26) và `OrdersView` vẽ `<Banner tone="info" data-testid="c4-flash">` (dòng 62-66) là phần tử đầu tiên của `section`, nằm trong luồng bình thường (không `sticky`/`fixed`), nên ở đầu nội dung trang C4 và trôi đi khi cuộn; không có tự ẩn (hết khi rời màn vì đã `takeFlash`). Header `sticky top-0 z-10` không chứa nó.
     - Thông báo khác trong giỏ: `Banner` lỗi `c3-error` và cảnh báo `c3-warning` (cạnh nút Send), `c3-added-note` (sau khi thêm gợi ý) đều trong luồng.

  5. **Hàm định dạng tiền**: `formatMoney(vnd: number): string` ở `packages/ui/src/utils.ts` dòng 10-13 (export qua `@app/ui`): ném `RangeError` nếu không phải số nguyên an toàn; dùng `Intl.NumberFormat("en-US")` + hậu tố " ₫", ví dụ "65,000 ₫". Dùng ở `cart-view.tsx` (giá dòng dòng 75, tổng dòng 151), `orders-view.tsx` (dòng 99, 165), `menu-admin-view.tsx`, thẻ món. Giá là số nguyên VND (`MoneySchema` Integer >= 0).

  6. **Tên và logo quán (nguồn dữ liệu sẵn có)**: `GET /shop` (công khai) trả `ShopProfile {name, logoUrl, phone, address, primaryColor}` (`packages/contracts/src/schemas.ts` dòng 36-43; server `apps/server/src/api/routes.ts` dòng 100-107; bảng một dòng `shop_settings`). Phía web: `ShopProvider` đã bọc toàn bộ cây ở `routes/__root.tsx` (một lần `GET /shop` mỗi lần tải trang qua `loadShopOnce`, NFR2.8), `useShop()` trả `{shop, reload}` (`lib/shop.tsx`), `DEFAULT_SHOP.name = "My Restaurant"` khi chưa tải/lỗi, và `ShopMark` vẽ logo bằng `<img>` hoặc chữ cái đầu của tên (`data-testid` `shop-logo` / `shop-initial`). Màn nhân viên đã làm đúng mẫu này: `routes/_staff.tsx` dòng 59-62 dùng `<ShopMark shop={shop} />` + `<span data-testid="shop-name">{shop.name}</span>`; C6 dùng `useShop` cho `phone`. Vì vậy header khách chỉ cần gọi `useShop()` trong `GuestLayout` (nằm trong `ShopProvider`) thay chuỗi cứng; không cần API mới. Màu chủ đạo `primaryColor` đã được áp vào biến `--color-primary` (`applyTheme`).

  7. **Style và theme**: Tailwind 4 qua `apps/web/src/styles.css` (không có CSS tuỳ chỉnh khác ngoài `body`), token ở `packages/ui/src/theme.css` (`--color-primary #b4532a` mặc định, font `Nunito Sans`). Primitive: `Card` (`rounded-xl border p-4 shadow-sm`), `Button` (variant default/outline/ghost/danger; size default/sm/lg/icon/icon-xs; `min-h-11` = mục tiêu chạm 44 px, NFR9.1), `Input`, `Banner` (info/warning/error, `role` alert/status), `StatusBadge`, `IconButton` (`label` bắt buộc -> `aria-label` + `title`). Đổi primitive trong `packages/ui` ảnh hưởng toàn app (có `packages/ui/test`, gồm `contrast.test.ts`).

  8. **i18n**: không có. Chuỗi UI tiếng Anh cứng trong TSX và một số bảng chữ trong `closed-view.tsx` (`TEXT`), `ACTION_ICONS` (nhãn mặc định tiếng Anh, `packages/ui/src/action-icons.ts`); `<html lang="en">` ở `__root.tsx`. Quy ước team: chuỗi giao diện bằng tiếng Anh.

  9. **Test liên quan** (markup tĩnh, `renderToStaticMarkup`, khoá bằng `data-testid`): `apps/web/test/u4-ui.test.tsx` (`describe "U4 C3 cart (BR22.3)"`: nút xóa/người thêm/"You", hộp xác nhận số lượng đóng băng, cảnh báo trên Send, món hết hàng chặn Send, thông báo dòng; `"U4 C4 cancel (BR22.4)"`: New hiện Cancel icon-only với `aria-label`, Cooking hiện "Request cancel", yêu cầu hủy/withdraw, quyết định, ghi chú 200 ký tự; C6, C7, C1w), `apps/web/test/u7-ui.test.tsx` ("CartView draws the suggestions above the total only when the cart has lines"), `apps/web/test/theme.test.tsx` (`useShop`/`loadShopOnce`, `ShopMark` logo vs chữ cái đầu, biến `--color-primary`), `apps/web/test/c1-realtime.test.tsx` (availability), `apps/web/test/no-raw-html.test.ts` (cấm `dangerouslySetInnerHTML`), `packages/ui/test/{button-variants,contrast,field,icon-button}.test.*`. Không có test nào kiểm "Table Ordering"/header khách, `guest-label`, hay chuỗi "Order sent"; e2e `apps/server/test/e2e/web.test.ts` không chứa các id này (đã grep, không có kết quả).

- **Risks / follow-up**:
  - Đổi `CartView`/`OrdersView` phải giữ nguyên mọi `data-testid` và chuỗi mà `u4-ui.test.tsx`/`u7-ui.test.tsx` đang so khớp ("Send order" không bị grep trực tiếp nhưng `c3-send`, `c3-confirm`, `Cancel {dishName}` aria-label, "Request cancel" có); đồng thời `CartPanel`/`OrdersPanel` còn dùng ở C1w và ở nhân viên (`staff` mode), nên thay đổi bố cục dòng giỏ phải kiểm cả cột phải hẹp của C1w.
  - Thông báo kiểu toast cố định theo viewport chưa có thành phần dùng chung; hiện `Banner` chỉ là khối trong luồng. Dựng toast mới cần chỗ render ổn định (ví dụ trong `GuestLayout`, `fixed`, `role=status`) và chuyển `setFlash`/`takeFlash` hoặc trạng thái nâng lên layout vì C3 điều hướng sang C4 ngay sau khi gửi.
  - `<dialog open>` không modal: muốn hộp xác nhận nằm giữa màn hình/không cuộn đi cần `showModal()` (qua ref/effect, mà `Dialog` ở `packages/ui` chưa làm) hoặc lớp `fixed`/`inset-0`; thay đổi `Dialog` ảnh hưởng mọi nơi dùng (admin M4, checkout, hộp hết phiên).
  - `useShop()` trả `DEFAULT_SHOP` ("My Restaurant") trong lần render đầu trước khi `GET /shop` xong, có thể nháy tên mặc định; `<title>` tĩnh ở root head không đọc được shop mà không đổi `head()`.
  - Phần đọc từ cây làm việc chưa commit; các tệp khách trong phạm vi không nằm trong danh sách thay đổi chưa commit.
