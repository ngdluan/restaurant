## Architecture Analysis

### System Overview
Monorepo Bun workspaces. Một tiến trình Bun/Elysia phục vụ API `/api`, SSE, ảnh upload và cả web build (TanStack Start) trên cùng một cổng (mặc định 3000, chỉ bind 127.0.0.1). SQLite (Drizzle) lưu dữ liệu. Ra Internet qua Cloudflare tunnel do `scripts/demo.ts` khởi động.

### Architectural Style
Modular monolith: `apps/server` (vỏ HTTP) gọi `packages/core` (logic miền theo bounded context) trên `packages/db` (schema/migration), chung `packages/contracts` (schema TypeBox) với `apps/web`. Bằng chứng: apps/server/src/api/services.ts, packages/core/src/*/index.ts.

### Component Relationships
```mermaid
flowchart LR
  Phone[Dien thoai khach] -->|HTTPS| Tunnel[Cloudflare tunnel]
  Staff[Trinh duyet nhan vien] --> Server
  Tunnel -->|http 127.0.0.1:PORT| Server[apps/server Elysia]
  Server --> Core[packages/core]
  Core --> DB[(SQLite via packages/db)]
  Core --> Files[(UPLOADS_DIR data/uploads)]
  Server --> Web[apps/web build SSR + static]
  Server --> AI[DeepSeek / Google AI]
  Web --> Contracts[packages/contracts]
  Server --> Contracts
  Env[.env / PUBLIC_BASE_URL] --> Config[apps/server/src/config.ts]
  Config --> Server
```
Text fallback: khách và nhân viên -> (tunnel) -> apps/server -> core -> SQLite và thư mục uploads; server phục vụ web build và gọi AI; config.ts đọc `.env`.

### Màn khách (trọng tâm intent `customer-ui-polish`; đọc từ cây làm việc, nền d201fe6)
Cấu trúc: `routes/__root.tsx` bọc `ShopProvider` (một `GET /shop` mỗi lần tải trang) -> `routes/_guest.tsx` (`GuestLayout`: đọc phiên khách từ `loadGuestSession`, mở SSE `session:<id>` qua `useRealtime`, cấp `GuestContext`, vẽ header, `ConnectionBanner`, `Outlet`, nav dưới) -> route con `_guest.c1` (menu), `_guest.c3` (giỏ), `_guest.c4` (món đã đặt) -> `*Panel` (hành vi, gọi `api`) -> `*View` thuần nhận props.

```mermaid
flowchart TD
  Root["__root: ShopProvider (GET /shop mot lan)"] --> GL["_guest: GuestLayout"]
  GL --> HDR["header sticky top-0: chu cung Table Ordering + guest-label"]
  GL --> CB["ConnectionBanner (Reconnecting...)"]
  GL --> OUT["Outlet"]
  GL --> NAV["nav fixed bottom-0: Menu, Cart (n), Orders"]
  OUT --> C3["_guest.c3 CartScreen"] --> CP["CartPanel (state, api, flash)"] --> CV["CartView: Card moi dong gio + Card tong + Dialog"]
  OUT --> C4["_guest.c4 OrdersScreen"] --> OP["OrdersPanel (huy, yeu cau huy, withdraw)"] --> OV["OrdersView: Banner c4-flash + Card moi mon + Dialog"]
  OUT --> C1["_guest.c1 MenuScreen: C1w dung CartPanel + OrdersPanel o cot phai"]
  Root -. "useShop(): name, logoUrl chua dung o header khach" .-> HDR
```
Text fallback: `GuestLayout` vẽ header dính trên cùng (chuỗi cứng "Table Ordering" và nhãn bàn), banner kết nối, nội dung route và thanh nav cố định dưới cùng. `CartScreen` -> `CartPanel` -> `CartView`; `OrdersScreen` -> `OrdersPanel` -> `OrdersView`. C1w (màn rộng) dùng lại `CartPanel` và `OrdersPanel` ở cột phải. `useShop()` có tên và logo quán nhưng header khách chưa dùng (header nhân viên `_staff.tsx` đã dùng `ShopMark` + `shop.name`).

Điểm kiến trúc đã kiểm:
- **Thông báo/hộp xác nhận không cố định theo viewport.** `Dialog` (`packages/ui/src/field.tsx`) là thẻ `<dialog>` gốc được đặt `open` mà không `showModal()`: dạng không modal, `position: absolute` theo CSS mặc định của trình duyệt, nằm tại vị trí tĩnh trong luồng (cuối `section#cart-view`), không backdrop, cuộn cùng trang. "Order sent" là `Banner tone="info" c4-flash` ở đầu `OrdersView`, cũng trong luồng, sinh bởi `setFlash` ở C3 rồi `takeFlash` ở C4 qua `sessionStorage` (`lib/flash.ts`). Không có thành phần toast cố định. Kết luận từ mã, chưa kiểm chứng trên trình duyệt.
- **Header khách**: `sticky top-0 z-10` trong `GuestLayout`; nav dưới `fixed inset-x-0 bottom-0 z-10`; nội dung có `pb-20` chừa chỗ; nút "View cart" ở C1 là `fixed ... bottom-16 z-10`.
- **Dữ liệu quán**: `ShopProfile {name, logoUrl, phone, address, primaryColor}`; `DEFAULT_SHOP.name = "My Restaurant"` trước khi tải xong; `applyTheme` ghi `primaryColor` vào `--color-primary`. Xem api-documentation.md.
- **Giá**: `formatMoney` (`packages/ui/src/utils.ts`), số nguyên VND, dạng "65,000 ₫".
- **Dòng giỏ**: một hàng flex chứa `-`, số lượng, `+`, ô ghi chú và nút Remove (`cart-view.tsx` 94-139); `CartPanel` và `OrdersPanel` dùng chung cho C3/C4, cột C1w và (CartPanel) màn nhân viên `waiter/StaffOrdering.tsx`.
- **Không i18n**: chuỗi tiếng Anh cứng; `<html lang="en">`.

### Bố cục thanh công cụ các màn admin (intent `admin-page-layout`, quét trước; nay shallow)
Cấu trúc chung của cả bốn màn: route `_staff.*` giữ state và gọi `adminApi` -> `*View` thuần nhận props -> `QueryTable` (`useTableQuery` + `applyTableQuery`, state query nằm TRONG `QueryTable`) -> `DataTable`. Ba thành phần của "thanh công cụ" do ba nơi dựng, nên chồng thành ba dòng:

```mermaid
flowchart TD
  Page["main.mx-auto.flex-col.gap-4 + h1"] --> T["Tabs (tabs.tsx): tablist inline-flex w-fit trong div flex-col gap-3"]
  T --> P["TabPanel (hidden khi khong chon)"]
  P --> A["Hang nut Add rieng: div flex items-center gap-3 > Button ml-auto"]
  P --> F["Card > form (formOpen) thay cho nut Add"]
  P --> Q["QueryTable (query-table.tsx)"]
  Q --> TB["Toolbar trong QueryTable: flex flex-wrap items-center gap-2 = DataTableSearch + DataTableFilters + toolbarExtra"]
  Q --> DT["DataTable + pagination"]
```
Text fallback: tablist là một dòng, nút Add là dòng thứ hai (view tự dựng, `ml-auto`), search + filter là dòng thứ ba (thanh công cụ bên trong `QueryTable`), rồi tới bảng. Khi form mở, nút Add biến mất và `Card > form` chiếm chỗ.

| Màn | Tệp | Tab | Search / filter | Nút Add | Form mở theo yêu cầu |
|---|---|---|---|---|---|
| Menu M4 | `components/menu-admin-view.tsx` (`MenuAdminView`, `max-w-6xl`) | `Tabs idPrefix="m4"` Categories, Dishes (`m4-tab-*`); mặc định Dishes | Categories: không; Dishes: `searchText`, `dishFilters` | Categories: `m4-add-category`; Dishes: `m4-add-dish` (điều hướng /m5) | Có, `categoryFormOpen` |
| Ingredients M6 | `components/ingredients-view.tsx` (`IngredientsView`, `max-w-4xl`) | không | `searchText`, không filter | `m6-add`, ẩn khi `formOpen` | Có |
| Table setup M7 | `components/tables-admin-view.tsx` (`TablesAdminView`, `max-w-4xl`) | không | `searchText`, filter `area` | KHÔNG có | KHÔNG: `Card > form m7-form` luôn hiện (đọc lần trước; có thể đã đổi trên cây làm việc) |
| Users M9 / A1 | `routes/_staff.m9.tsx` (`Tabs idPrefix="m9"`) bọc `AccountsScreen embedded` -> `AccountsView` | M9 có tab; A1 không | `searchText`, filter Role + Status | `a1-add`, ẩn khi `formOpen` | Có |

Phát hiện: `QueryTable` có `toolbarExtra` (sau search và filter, cùng hàng) nhưng không view nào dùng; `Tabs` là component điều khiển, panel luôn trong DOM, không có slot cùng dòng với tablist; vỏ trang `max-w-4xl/5xl/6xl` khác nhau; test khoá bố cục bằng `data-testid`.

### Form "Add" nội tuyến (kiểm lần trước)
Form là NỘI TUYẾN trong trang (`Card > form`), không phải Drawer. Cờ `formOpen` nằm ở route/screen; `*View` thuần nhận `formOpen`, `onAdd`/`onOpenForm`, `onCancel`. Drawer (`components/drawer.tsx`, vaul, Portal) chỉ dùng cho ảnh (`ImageDrawer`). Form hai cột kiểu `grid gap-4 lg:grid-cols-2` (`DishFormView`, `ImageFormLayout`). M7 là ngoại lệ lúc đó (`TableForm`, `BLANK_TABLE`, `tableBody`, `parseSeats`, `deleteMessage`; lỗi trường qua `fieldErrors`, `TABLE_NAME_TAKEN`, `CONFLICT_IN_USE` -> banner `IN_USE_TEXT`).

### Danh tính, hồ sơ và tài khoản (intent `profile-account-redesign`; phần phía server và Profile chưa quét lại, giữ nguyên)
```mermaid
flowchart TD
  Menu["_staff layout: UserMenu avatar -> Profile"] --> PR["routes/_staff.profile: ProfileScreen (state form mat khau, avatar)"]
  PR --> PV["ProfileView: the Your account + the Change password"]
  PR -->|PUT /me/password| CP["StaffAccess.prepareChangePassword -> applyChangePassword"]
  PR -->|PUT/DELETE /me/avatar| AV["setAvatar / clearAvatar"]
  M9["routes/_staff.m9: tab Users"] --> AS["AccountsScreen embedded (cung dung o A1)"]
  AS --> AVw["AccountsView: nut Add account mo form + QueryTable + sua ten/email noi tuyen"]
  AS -->|POST /admin/accounts| CA["staffAdmin.createAccount"]
  AS -->|PATCH role / status| PA["staffAdmin.patchAccount -> canManage"]
  CP --> U[("user: email UNIQUE NULL, username NULL, password_hash NULL, avatar_*")]
  CA --> U
  PA --> U
  U --> UI[("user_identity provider+subject: chua co route")]
```
Text fallback: menu avatar mở `/profile`; Profile đổi mật khẩu qua `PUT /me/password` và avatar qua `PUT|DELETE /me/avatar`. Tab Users của M9 (và A1) dùng cùng `AccountsScreen`. Phần server (`/admin/accounts`, `canManage`, `PatchAccountBodySchema`) chưa quét lại.

Hiện trạng phía server đã kiểm ở lần quét trước (shallow):
- Mô hình dữ liệu (packages/db/src/schema/staff-access.ts, migration 0007): `user {staff_account_id PK, username UNIQUE NULL, display_name NOT NULL, password_hash NULL, email UNIQUE NULL, role ∈ SuperAdmin|Manager|Waiter|Kitchen|Customer, status ∈ active|locked, is_owner, avatar_source, avatar_url, created_at, updated_at NULL}`; `user_identity`, `role_permission`, `staff_session`. `staffAccount` là bí danh cũ của `user`.
- Đăng nhập: `username` + mật khẩu; mọi lỗi `WRONG_CREDENTIALS`; `LoginLimiter`.
- Đổi mật khẩu của chính mình: `PUT /me/password` -> `prepareChangePassword` (ngoài giao dịch) -> `applyChangePassword`; thu hồi phiên khác; 204.
- Phân quyền: `X_ROLES` (SA/M/W/K) + ma trận `role_permission`; `/admin/accounts` theo `users.manage`, `/admin/permissions` theo `permissions.manage`; web ẩn/hiện điều hướng theo `Me.permissions`; server là hàng rào thật.
- Phiên: token 32 byte, chỉ lưu SHA-256; 12 giờ; cookie `Secure` cần HTTPS.
- Uploads: server tự sinh tên, `UPLOAD_PREFIXES`/`UPLOAD_EXTENSIONS`; avatar đường riêng (`core/staff-access/avatar.ts`).

### Form danh mục, form nguyên liệu và ảnh (intent `ingredient-category-form`; e2df308)
Form hai cột, placeholder ảnh bấm được và form danh mục có tiêu đề. `ImageField` mở `ImageDrawer`; mọi thao tác Drawer chỉ đổi `ImageDraft` (lib/image-draft.ts); lưu form mới gọi API ảnh (JSON trước, ảnh sau; ảnh lỗi thì bản ghi đã lưu, form giữ `editing = savedId`). `submitPixabaySearch` (image-drawer.tsx) chặn nổi bọt submit từ Drawer (Portal) lên form; giữ ràng buộc này hoặc đặt Drawer ngoài `<form>`. Danh mục: `category {categoryId, name, nameKey, sortOrder, archived, description, imagePath}`; không i18n (nhãn tiếng Anh cứng).

### Màn sửa món M5 và đường ảnh (intent `dish-edit-redesign`)
```mermaid
flowchart TD
  Route["routes/_staff.m5 va m5_.$dishId"] --> Screen[DishFormScreen: useAsync + adminApi]
  Screen --> View["DishFormView: carousel anh + form co ban + luoi nguyen lieu"]
  View --> Drw[ImageDrawer ngoai form]
  Screen -->|PATCH/POST JSON| DishAPI["/admin/dishes"]
  Screen -->|PUT raw bytes| ImgAPI["/admin/dishes/id/image"]
  ImgAPI --> Prep["core.prepareDishImage: sniffImage + Bun.Image WebP 400/800/1200"]
  Prep --> Disk[writeUploadFiles: dish-hex.webp + -w400/-w800]
  Disk --> Serve["GET /uploads/:file (parseUploadName)"]
```
Text fallback: DishFormScreen lưu món bằng JSON trước, rồi gửi ảnh; server nhận diện loại ảnh từ nội dung, resize bằng `Bun.Image` ra WebP (quality 80) nhiều độ rộng, ghi `dish-<32hex>.webp` cùng `-w400`/`-w800`, phục vụ qua `/uploads/:file`.

Kiến trúc giao diện web chung: route `_staff.*` -> Screen (`useAsync` + `adminApi`) -> `*View` thuần nhận props -> `QueryTable`/`DataTable` (@tanstack/react-table); bộ UI `@app/ui` viết tay (cva + `cn`), nút icon là `IconButton`/`ACTION_ICONS`. Không shadcn CLI, không Radix, không thư viện form. Có `vaul` và `embla-carousel-react`. Màn khách theo cùng mẫu `*Panel` -> `*View`.

### Chế độ chạy (dev / build / start / migrate)
Trạng thái lúc quét `dev-prod-modes` (commit 91becea; chưa kiểm lại):
| Lệnh | Thực chất chạy gì | Ghi chú |
|---|---|---|
| `bun run dev` | dev hot reload | Ghi cần Origin trong `ALLOWED_ORIGINS`. |
| `bun run build` | `turbo run build` -> apps/web `bun --bun vite build` | Ghi apps/web/dist; áp migration. |
| `bun run db:migrate` | scripts/db-migrate.ts | Thủ công; từ chối nếu server đang chạy; backup `VACUUM INTO backups/`; luôn chạy `ensureNameKeys`. |
| `bun run demo` | scripts/demo.ts | migrate, build nếu thiếu dist, cloudflared nếu có `TUNNEL_NAME`, spawn server, kiểm `/health`. |
| `bun run start` | server production | |

Server nạp web build một lần (`loadWeb`); `startServer` từ chối khởi động khi còn migration chờ. DB: SQLite `DATABASE_PATH`; ảnh `UPLOADS_DIR` (mặc định `data/uploads`); backup giữ 10 bản.

### Data Flow
Request vào Elysia pipeline (origin check, rate limit, idempotency, auth, `authorize` theo `X_ROLES`/quyền) -> route -> `core.*` trong transaction -> SQLite -> sự kiện SSE (`/realtime/stream`). Upload ảnh dùng ba pha `prepare` / `write` / `cleanup`; `purgeOrphans` dọn tệp mồ côi lúc khởi động. Danh sách quản trị: `GET` một lần, mảng trong `useAsync`, ghi rồi `reload()`; tìm, lọc, sắp xếp, phân trang chạy phía client. Bảng bếp: snapshot + SSE, `reduceKitchen`. Màn khách: trạng thái giỏ và món đến từ snapshot + SSE kênh `session:<id>` (`GuestContext.state`); thay đổi giỏ/đơn gọi REST, kết quả quay về qua SSE.

### Key Design Decisions
- Một cổng cho API + web (spike S1); chỉ nghe loopback.
- Cấu hình đọc một lần trong config.ts; khoá API đọc riêng ở `apps/server/src/ai/index.ts`, không vào AppConfig, không log.
- Tên tệp upload do server sinh: `<prefix><32hex>[-wN].<ext>`.
- Idempotency-Key cho ghi (trừ PUT ảnh và mọi route có mật khẩu trong thân); gửi đơn dùng khoá giữ lại sau lỗi mạng để không tạo đơn thứ hai (BR20.3).
- Web: `*View` thuần nhận props để test bằng `renderToStaticMarkup`; khoá test bằng `data-testid` (`c3-*`, `c4-*`, `a1-*`, `profile-*`, `m4-*`, `m6-*`, `m7-*`, `m9-*`).
- Một thực thể `user` cho nhân viên và (sau này) khách.

### Improvement Opportunities
- Màn khách: header chưa dùng `useShop()`; chưa có toast cố định theo viewport; `Dialog` không modal; dòng giỏ dồn nhiều điều khiển một hàng.
- Thanh công cụ admin lặp và không thống nhất (`toolbarExtra` có sẵn nhưng chưa dùng); hai form (danh mục, nguyên liệu) lặp bố cục.
- Quyền bếp lặp nhiều nơi; `joinBaseUrl` rơi về localhost âm thầm; chưa có CI (cổng cục bộ `bun run verify`).

## Interaction Diagrams
Khách gửi đơn ("Send order") và thấy thông báo:
```mermaid
sequenceDiagram
  participant G as Khach
  participant CV as CartView (c3)
  participant CP as CartPanel
  participant S as Server /api
  participant OP as OrdersPanel (c4)
  G->>CV: bam Send order (c3-send)
  CV->>CP: onAskSend -> confirming {count, version}
  CP-->>CV: hien Dialog open c3-confirm (khong modal, trong luong trang)
  G->>CV: bam Send (c3-confirm-send)
  CV->>CP: onConfirmSend
  CP->>S: POST /sessions/id/orders {cartVersion} + Idempotency-Key
  S-->>CP: 201 hoac loi CART_CHANGED / DISH_UNAVAILABLE / SESSION_CLOSED
  CP->>CP: setFlash("Order sent") vao sessionStorage, navigate /c4
  CP->>OP: OrdersPanel mount: takeFlash()
  OP-->>G: Banner info c4-flash o dau OrdersView (khong sticky)
```
Text fallback: bấm Send order mở hộp xác nhận (đóng băng số món và phiên bản giỏ); xác nhận thì `CartPanel` gọi `POST /sessions/{id}/orders`; thành công thì lưu "Order sent" vào `sessionStorage`, chuyển sang C4, `OrdersPanel` đọc thông báo một lần và `OrdersView` vẽ `Banner` ở đầu nội dung. Lỗi `CART_CHANGED` đóng hộp và hiện cảnh báo trên nút Send; `DISH_UNAVAILABLE` đánh dấu dòng; `SESSION_CLOSED` chuyển sang `/c6`.

Khách hủy một món: món `New` -> icon `X` (`c4-cancel-*`) -> `Dialog c4-cancel-dialog` -> `POST /items/{id}/cancel {expectedStatus: "New", version}`; món `Cooking`/`Ready` -> "Request cancel" kèm ghi chú -> `POST /items/{id}/cancel-requests`; người yêu cầu có thể `POST /cancel-requests/{id}/withdraw`. Lệch trạng thái (409 `STATUS_CONFLICT`) thì vẽ lại món từ `details.item` và hiện thông báo trên món.

Thêm bàn ở Table setup (intent `admin-page-layout`, đích: form mở theo yêu cầu):
```mermaid
sequenceDiagram
  participant U as Quan ly
  participant S as TablesAdminScreen (_staff.m7)
  participant V as TablesAdminView
  participant A as adminApi
  U->>V: bam Add table (can them; chua co nut o lan quet truoc)
  V->>S: onAdd -> formOpen = true
  U->>V: dien name, seats, area, Save
  V->>S: onSubmit -> tableBody(form)
  S->>A: createTable / patchTable
  A-->>S: ok hoac ApiError (TABLE_NAME_TAKEN -> loi o o name)
  S->>S: reload() danh sach; dong form khi ok
```
Text fallback: bấm nút Add mở form (cờ `formOpen` ở screen), điền và lưu gửi `createTable` hoặc `patchTable`; lỗi tên trùng hiện dưới ô name; thành công tải lại danh sách và đóng form.

Đổi mật khẩu của chính mình (kiểm trước): web kiểm hai ô mật khẩu mới khớp; `PUT /me/password`; server kiểm mật khẩu hiện tại (giới hạn 5 lần/phút), băm mật khẩu mới, ghi trong giao dịch, thu hồi các phiên khác; 204.

Admin quản lý tài khoản: `AccountsScreen` -> `POST /admin/accounts` hoặc `PATCH /admin/accounts/{id}` (role/status, sửa tên/email) -> `staffAdmin` (`canManage`) -> SQLite; danh sách tải lại sau mỗi ghi.

Thêm/sửa danh mục kèm ảnh: mở form (`formOpen`), mở Drawer ảnh (chỉ đổi draft), Save gửi JSON danh mục rồi áp ảnh (`applySingleImage`), thành công thì tải lại danh sách và đóng form. Lưu món kèm ảnh: JSON trước, rồi PUT ảnh thô; ảnh lỗi thì món vẫn đã lưu.

"Fill with AI": web `requestFill(name)` -> `POST /admin/dishes/ai-fill` hoặc `/admin/categories/ai-fill` -> `core.aiAssistant` (DeepSeek trước, Google dự phòng) -> `applyFill` chỉ đổi form khi thành công.

Bếp đổi trạng thái món: `POST /items/{id}/advance {expectedStatus, version}`; kiểm quyền, ghi trong transaction, phát `item.changed` qua SSE; lệch `version` -> 409 `STATUS_CONFLICT`. Mở phiên và QR: `POST /api/sessions {tableId}` -> `openSession` -> `joinBaseUrl(config)` + `/join/<code>` -> 201. Đăng nhập nhân viên: `POST /auth/login` -> `StaffAccess.login` -> `staff_session` -> 200 `Me` + cookie; web `_staff` đọc `GET /auth/me`, 401 thì về `/`.
