## Developer Code Scan Results

### Scan Coverage
- **Analyzed deeply**:
  - apps/web/src/components/data-table.tsx, data-table-search.tsx, data-table-filters.tsx, pagination.tsx (4 tệp mới, chưa commit)
  - apps/web/src/lib/api.ts, hooks.ts (đầu tệp), admin.ts (đầu tệp), paging.ts, search.ts
  - apps/web/src/router.tsx, styles.css, vite.config.ts, package.json, tsconfig.json
  - apps/web/src/routes/ (liệt kê và `createFileRoute` của từng route)
  - Phần markup danh sách của: components/accounts-view.tsx, ingredients-view.tsx, tables-admin-view.tsx, menu-admin-view.tsx, kitchen-access-view.tsx, orders-view.tsx, cart-view.tsx, waiter/SessionList.tsx, waiter/ReadyList.tsx, checkout/CheckoutItemsTable.tsx
  - apps/web/test/no-raw-html.test.ts
- **Skimmed only**: apps/web/test/ (tên tệp, `describe`), apps/web/src/components/ (các tệp còn lại: dish-*, shop-form-view, assistant/, kitchen/ đã quét ở intent trước), apps/web/src/realtime/, apps/web/src/lib/ (tệp còn lại). Ngoài `apps/web`: packages/ui/src/components.tsx, index.ts, package.json; biome.json (đọc để lấy luật lint).
- **Left out**: apps/web/node_modules, apps/web/dist (build output), apps/web/.turbo, routeTree.gen.ts (sinh tự động), cây AI-DLC (.claude/, aidlc/, ...).

### Packages Found
- @app/web — app — TypeScript/React 19 — giao diện TanStack Start (khách, phục vụ, bếp, quản lý)
- @app/ui — lib — TypeScript — `Button`, `Card`, `Badge`, `Input`, `Textarea`, `Label`, `Banner`, `Field`, `cn()` (shadcn-style: cva + tailwind-merge)

### Build System
- **Type**: Bun workspaces + Turborepo; Vite 8 (`bun --bun vite build`) với plugin tailwindcss, tanstackStart, react
- **Config Files**: apps/web/package.json, tsconfig.json (extends tsconfig.base.json), vite.config.ts, src/styles.css, biome.json (gốc)
- **Build Dependencies**: apps/web -> @app/ui, @app/contracts (workspace)

### APIs Discovered
- Client `api<T>(method, path, opts)` trong lib/api.ts — gọi `/api` cùng origin, Idempotency-Key cho ghi, retry một lần khi lỗi mạng, `ApiError`, `onSessionExpired`.
- `adminApi` (lib/admin.ts): các lời gọi admin (accounts, shop, tables, categories, dishes, ingredients). Danh sách luôn lấy MỘT LẦN toàn bộ (không có tham số trang, tìm kiếm, sắp xếp phía server trong client).
- Hook `useAsync(load, key)` (lib/hooks.ts) là mẫu lấy dữ liệu; không có react-query.

### Frameworks & Libraries
- React 19.3.1, TanStack Router 1.171.0 / Start 1.170.1 (file-based routes) — định tuyến, SSR
- Tailwind 4.3.5 (`@import "tailwindcss"`, `@source` quét packages/ui) — kiểu
- @app/ui — Button min-h-11 (cảm ứng 44 px), `size: icon` w-11; KHÔNG có `size` `sm`, `icon-xs`, biến thể `ghost` đã có
- lucide-react 1.89.0 — icon (đã khai báo ở apps/web)
- @dnd-kit/core 6.3.1 — kéo thả bếp
- qrcode 1.5.4
- KHÔNG có: @tanstack/react-table, Radix/Popover, thư viện i18n

### Test Coverage
- **Test Directories**: apps/web/test (29 tệp: a1, c1-realtime, k1, kitchen-*, m3..m9, u4/u5/u7/u8, w1, dish-card*, no-raw-html, theme, session-expired, ...)
- **Test Frameworks**: `bun test` (react test bằng render phía server/pure function; `no-raw-html.test.ts` quét toàn bộ src bằng regex)
- **Coverage Config**: absent (chủ ý của team)

### Code Quality Indicators
- **Linting**: Biome 2.6.10 (biome.json gốc: format 2 space, lineWidth 110, double quote, semicolons, `organizeImports`; `noNonNullAssertion` lỗi; `noDangerouslySetInnerHtml` lỗi; apps/web không được import @app/server/db/core). TypeScript strict `tsc --noEmit`.
- **CI/CD**: không có; cổng cục bộ `bun run verify`.
- **Documentation**: comment đầu tệp kèm mã BR/AC ở lib; 4 tệp bảng mới không có comment.

### Technical Debt Signals
- **4 tệp bảng mới không biên dịch được trong bố cục hiện tại** (kiểu shadcn sao chép nguyên, chưa tích hợp): `data-table.tsx` import `./button`, `./table` (Table, TableBody, TableCell, TableHead, TableHeader, TableRow), `../lib/utils`; `data-table-search.tsx` import `./button`, `./input`, `../lib/utils`; `data-table-filters.tsx` import `./button`, `./input`, `./popover` (Popover, PopoverContent, PopoverTrigger với `asChild`), `../lib/data-table-search` (`DataTableFilter`, `DataTableFilterOperator`); `pagination.tsx` import `../lib/utils`, `./button` (`buttonVariants`, kiểu `Button`). Trong apps/web/src chưa có `button.tsx`, `table.tsx`, `input.tsx`, `popover.tsx`, `lib/utils.ts`, `lib/data-table-search.ts`.
- `@tanstack/react-table` được `data-table.tsx` dùng nhưng chưa khai báo trong apps/web/package.json và chưa cài (không có trong node_modules).
- `@app/ui` `Button` không có `size="sm"`, `"icon-xs"`, và `buttonVariants` không được export từ `@app/ui` (chỉ `Button`); `Input` của `@app/ui` có `min-h-11`; không có Table/Popover trong `@app/ui`.
- Chuỗi nhãn tiếng Anh cố định trong `pagination.tsx` ("Go to previous page", "Previous", "Next", "More pages"); `data-table.tsx` và các tệp còn lại nhận nhãn qua props (`labels`).
- Các tệp mới dùng dấu `–` (en dash) và định dạng một dòng dài hơn 110 ký tự: Biome sẽ định dạng lại.
- Không có phân trang/tìm kiếm/sắp xếp ở các danh sách hiện nay; `lib/paging.ts` (`pageCount`, `clampPage`, `pageSlice`, `pageSize` theo cột carousel) và `lib/search.ts` (`normalizeSearch`, `matchesQuery`, bỏ dấu tiếng Việt) là tiện ích thuần có thể tái sử dụng.
- `no-raw-html.test.ts` quét mọi tệp trong src: tệp mới không được dùng `dangerouslySetInnerHTML`.

### Danh sách màn hình (route -> thành phần -> cách hiển thị)
| Route | Thành phần | Hiển thị hiện tại | Ghi chú |
|---|---|---|---|
| `/a1` | `AccountsView` | `<ul data-testid="a1-accounts">` mỗi tài khoản một `Card` | form thêm ở `Card` đầu |
| `/m1` | `TablesScreen` (_staff.m1.tsx) | lưới thẻ bàn `<ul data-testid="m1-tables">`, mỗi thẻ có `<ul>` phiên đang mở (`m1-session-*`, `m1-qr-*`) | lưới 1/2/3 cột |
| `/m4` | `MenuAdminView` | hai `<ul>`: `m4-categories` (có nút lên/xuống), `m4-dishes` | thẻ `Card` flex |
| `/m6` | `IngredientsView` | `<ul data-testid="m6-ingredients">` | |
| `/m7` | `TablesAdminView` | `<ul data-testid="m7-tables">` | |
| `/m9` | `KitchenAccessView` | `<ul>` theo `ROLE_ORDER` với công tắc | không phải danh sách dữ liệu lớn |
| `/w1` | `ServiceScreen` -> `SessionList`, `ReadyList` | `<ul>` thẻ phiên (`w1-sessions`), thẻ món sẵn sàng (`w1-ready`) | cập nhật realtime, menu `..` |
| `/c1` | `GuestMenu` -> `menu-screen` | lưới/carousel thẻ món, phân trang kiểu swipe (`lib/paging.ts`) | màn hình khách, di động |
| `/c3` | `CartView` | `<ul data-testid="c3-lines">` | khách |
| `/c4` | `OrdersView` | `<ul data-testid="c4-items" aria-live>` | khách |
| `/m3/$sessionId` | `CheckoutView` -> `CheckoutItemsTable` | `<ul data-testid="m3-items">` (tên "Table" nhưng không phải `<table>`) | |
| `/k1` | `KitchenBoard` | Kanban phẳng | LOẠI TRỪ khỏi intent |
| khác | m2 (QR), m5 (form món), m8 (hồ sơ quán), c2, c6, c7, join, index (login) | không phải danh sách | |

Không có thẻ `<table>` thật nào trong apps/web/src ngoài các tệp mới (grep `<table|<thead`).

## Handoff Summary
- **Intent-relevant finding**: Bốn tệp bảng mới (apps/web/src/components/data-table*.tsx, pagination.tsx) là mã kiểu shadcn + `@tanstack/react-table` nhưng phụ thuộc vào các tệp chưa tồn tại trong apps/web (`./button`, `./table`, `./input`, `./popover`, `../lib/utils`, `../lib/data-table-search`) và thư viện chưa cài (`@tanstack/react-table`). Dự án đã có sẵn bộ UI riêng `@app/ui` (Button/Card/Input/cn, không có `sm`/`icon-xs`, không có Table/Popover). Tất cả danh sách hiện nay là `<ul>` + `Card`, chưa có `<table>`, tìm kiếm, sắp xếp, lọc hay phân trang; dữ liệu lấy một lần bằng `useAsync` + `adminApi`/`api`. Ứng viên dùng bảng chung: /a1, /m4 (món, danh mục), /m6, /m7, /w1 (phiên, món sẵn sàng), /m3 (mục checkout), /c3, /c4, /c1 (menu khách) tuỳ phạm vi; loại trừ /k1.
- **Risks / follow-up**: (1) Phải quyết định cách giải quyết import thiếu: thêm `table.tsx`/`popover.tsx`/... vào `@app/ui` hay vào apps/web, và thêm `@tanstack/react-table` (phiên bản ghim, không `^`, theo mẫu package.json) vào apps/web; (2) `DataTableFilter`/`DataTableFilterOperator` (exact, like, gte, lte, between) chưa có định nghĩa: cần `lib/data-table-search.ts` và tận dụng `normalizeSearch` (bỏ dấu tiếng Việt, BR22.1); (3) nhiều test khoá `data-testid` (`a1-account-*`, `m4-dish-*`, `m6-*`, `m7-table-*`, `w1-session-*`, `m3-item-*`, `c3-*`, `c4-*`) và nhãn: đổi markup phải giữ chúng hoặc cập nhật test; (4) `Button` của `@app/ui` có chiều cao tối thiểu 44 px (NFR9.1) trong khi bảng mới dùng `size="sm"`/`icon-xs`; (5) giao diện khách (c1, c3, c4) và /w1 chạy trên điện thoại và realtime (`aria-live`), cần cân nhắc trước khi chuyển sang bảng; (6) `no-raw-html.test.ts` và Biome (`bun run verify`) phải xanh; (7) nhãn nên truyền qua props (không i18n lib), tiếng Anh trong giao diện theo `team.md`.
