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

### Mở phiên, QR bàn, đăng nhập và vào phiên (intent `table-qr-popup-login-tab`; đọc từ cây làm việc, nền b64e3fa)
Màn "Tables" của quản lý là M1 (`routes/_staff.m1.tsx`, nhãn nav "Tables"), KHÁC M7 "Table setup" (`_staff.m7`, cài đặt bàn). Hiện trạng: QR nằm ở MỘT TRANG RIÊNG, còn popup đã có sẵn nhưng chỉ W1 dùng.

```mermaid
flowchart TD
  L["/ : LoginScreen (index.tsx), form username+password"] -->|POST /auth/login| H["navigate HOME_PATH[me.home]"]
  H --> M1["_staff.m1 TablesScreen: luoi ban + openSessions"]
  M1 -->|"nut Open session (SA, M)"| OS["POST /sessions {tableId}"]
  OS -->|"saveJoin(sessionId, {joinUrl, expiresAt}) roi navigate"| M2["_staff.m2.$sessionId QrScreen (trang rieng)"]
  M1 -->|"Link QR m1-qr-*"| M2
  M2 -->|"New QR"| JC["POST /sessions/id/join-codes"]
  W1["waiter ServiceScreen (W1)"] -->|onInvite| IQ["InviteQrDialog (Dialog fixed) + InviteView"]
  IQ -->|"loadJoin het han thi create"| JC
  Guest["dien thoai khach quet QR"] --> J["/join/$code JoinScreen"]
  J -->|"GET /join/code (khong dung ma)"| Info["JoinInfo codeState"]
  J -->|"POST /join/code {leaveCurrent?}"| Ck["cookie guest_device + saveGuestSession"] --> C1["/c1 menu khach"]
```
Text fallback: đăng nhập ở `/` rồi vào M1. Ở M1, "Open session" gọi `POST /sessions`, lưu `{joinUrl, expiresAt}` vào `sessionStorage` (`join:<sessionId>`) và điều hướng sang trang M2; nút "QR" của mỗi phiên cũng dẫn sang M2. M2 vẽ QR bằng `qrcode` ở trình duyệt, đếm ngược 15 phút, nút "New QR" gọi `POST /sessions/{id}/join-codes`. `InviteQrDialog` (popup) đã có cho W1 và dùng cùng API; khách quét QR vào `/join/$code`.

Điểm kiến trúc đã kiểm:
- **Hai nơi cùng vẽ QR**: `QrScreen` (M2, 288 px, tự dựng `<img m2-qr>`) và `InviteView` (256 px, dùng bởi `InviteQrDialog` ở W1 và `InviteScreen` C7 của khách). Cùng khóa `sessionStorage` `join:<sessionId>` (`lib/join-store.ts`) và cùng đếm ngược tới `expiresAt` của server (`useNow`, `formatCountdown`).
- **`Dialog`** (`packages/ui/src/field.tsx`) nay là `fixed inset-0 z-50 m-auto h-fit max-h-[90vh]`, nền mờ bằng bóng lan, cuộn trang phía sau bị khóa (`body:has(dialog[open])`), Escape gọi `onDismiss`; vẫn là `<dialog open>` không `showModal()`. Cập nhật so với ghi chép cũ (không modal, nằm trong luồng).
- **Mã mời**: 128-bit (`newToken(16)`), chỉ lưu SHA-256 (`join_code.token_hash`), TTL `JOIN_CODE_TTL_MS` = 15 phút, dùng một lần (`used_at`), mã cũ chưa dùng vẫn hợp lệ khi tạo mã mới; đóng phiên thì `invalidated_at`. Không có "mã ngắn" gõ tay; mọi lối vào của khách là URL `/join/<code>` (QR).
- **Đăng nhập** (`StaffAccess.login`): username đã `trim().toLowerCase()`, `LoginLimiter`, mọi lỗi `WRONG_CREDENTIALS`, phiên 12 giờ, cookie `staff_session`. Trang `/` là một form; chưa có tab hay lối vào cho khách.
- **Quyền**: `POST /sessions` chỉ SA, M (cũng được kiểm ở `TableSessions.openSession`); `GET /tables` SA, M, W; `POST /sessions/{id}/join-codes` SA, M, W, G.
- **Web**: `*Screen` giữ state và gọi `api`; nút "Open session" và "QR" ở M1 nằm trong `Card` của từng bàn.

### Màn khách (intent `customer-ui-polish`; đã hiện thực ở f28231d, phần dưới là ghi chép lần quét trước)
Cấu trúc: `routes/__root.tsx` bọc `ShopProvider` (một `GET /shop` mỗi lần tải trang) -> `routes/_guest.tsx` (`GuestLayout`: đọc phiên khách từ `loadGuestSession`, mở SSE `session:<id>` qua `useRealtime`, cấp `GuestContext`, vẽ header, `ConnectionBanner`, `Outlet`, nav dưới) -> route con `_guest.c1` (menu), `_guest.c3` (giỏ), `_guest.c4` (món đã đặt) -> `*Panel` (hành vi, gọi `api`) -> `*View` thuần nhận props.

```mermaid
flowchart TD
  Root["__root: ShopProvider (GET /shop mot lan)"] --> GL["_guest: GuestLayout"]
  GL --> HDR["GuestHeader sticky top-0: ShopMark + ten quan + guest-label"]
  GL --> CB["ConnectionBanner (Reconnecting...)"]
  GL --> OUT["Outlet"]
  GL --> NAV["nav fixed bottom-0: Menu, Cart (n), Orders"]
  OUT --> C3["_guest.c3 CartScreen"] --> CP["CartPanel (state, api, flash)"] --> CV["CartView: Card moi dong gio + Card tong + Dialog"]
  OUT --> C4["_guest.c4 OrdersScreen"] --> OP["OrdersPanel (huy, yeu cau huy, withdraw)"] --> OV["OrdersView: Banner c4-flash + Card moi mon + Dialog"]
  OUT --> C1["_guest.c1 MenuScreen: C1w dung CartPanel + OrdersPanel o cot phai"]
```
Text fallback: `GuestLayout` vẽ `GuestHeader` (tên quán, logo, nhãn bàn; đã dùng `useShop()`), banner kết nối, nội dung route và thanh nav cố định dưới cùng. `CartScreen` -> `CartPanel` -> `CartView`; `OrdersScreen` -> `OrdersPanel` -> `OrdersView`; C1w dùng lại hai panel ở cột phải.

Điểm đã kiểm lần trước (chi tiết cũ, phần header và Dialog đã đổi như nêu trên):
- "Order sent" là `Banner tone="info" c4-flash` ở đầu `OrdersView`, sinh bởi `setFlash` ở C3 rồi `takeFlash` ở C4 qua `sessionStorage` (`lib/flash.ts`).
- Nav dưới `fixed inset-x-0 bottom-0 z-10`; nội dung `pb-20`; nút "View cart" ở C1 `fixed ... bottom-16 z-10`.
- Dữ liệu quán: `ShopProfile {name, logoUrl, phone, address, primaryColor}`; `DEFAULT_SHOP.name = "My Restaurant"`; `applyTheme` ghi `--color-primary`.
- Giá: `formatMoney` (VND nguyên, "65,000 ₫"). Không i18n: chuỗi tiếng Anh cứng; `<html lang="en">`.

### Bố cục thanh công cụ các màn admin (intent `admin-page-layout`, quét trước; nay shallow)
Cấu trúc chung: route `_staff.*` giữ state và gọi `adminApi` -> `*View` thuần nhận props -> `QueryTable` (`useTableQuery` + `applyTableQuery`, state query nằm TRONG `QueryTable`) -> `DataTable`. Ba thành phần "thanh công cụ" do ba nơi dựng (tablist của `Tabs`, hàng nút Add của view, search/filter trong `QueryTable`).

| Màn | Tệp | Tab | Search / filter | Nút Add | Form mở theo yêu cầu |
|---|---|---|---|---|---|
| Menu M4 | `components/menu-admin-view.tsx` (`max-w-6xl`) | `Tabs idPrefix="m4"` Categories, Dishes | Dishes: search + filter | `m4-add-category`, `m4-add-dish` | Có (`categoryFormOpen`) |
| Ingredients M6 | `components/ingredients-view.tsx` | không | search | `m6-add` | Có |
| Table setup M7 | `components/tables-admin-view.tsx` (`max-w-6xl`) | không | search + filter `area` | `m7-add` qua `QueryTable toolbarExtra` (đọc lần này) | Có (`formOpen`, `Card > form m7-form`) |
| Users M9 / A1 | `routes/_staff.m9.tsx` bọc `AccountsScreen embedded` | M9 có tab | search + Role/Status | `a1-add` | Có |

Phát hiện cũ vẫn đúng: `Tabs` là component điều khiển, panel luôn trong DOM; test khóa bố cục bằng `data-testid`. M7 nay dùng `toolbarExtra` (trước đó không view nào dùng).

### Danh tính, hồ sơ và tài khoản (intent `profile-account-redesign`; phần phía server và Profile chưa quét lại, giữ nguyên)
```mermaid
flowchart TD
  Menu["_staff layout: UserMenu avatar -> Profile"] --> PR["routes/_staff.profile: ProfileScreen"]
  PR --> PV["ProfileView: the Your account + the Change password"]
  PR -->|PUT /me/password| CP["StaffAccess.prepareChangePassword -> applyChangePassword"]
  PR -->|PUT/DELETE /me/avatar| AV["setAvatar / clearAvatar"]
  M9["routes/_staff.m9: tab Users"] --> AS["AccountsScreen embedded (cung dung o A1)"]
  AS -->|POST /admin/accounts| CA["staffAdmin.createAccount"]
  AS -->|PATCH role / status| PA["staffAdmin.patchAccount -> canManage"]
  CP --> U[("user: email UNIQUE NULL, username NULL, password_hash NULL, avatar_*")]
  CA --> U
  PA --> U
  U --> UI[("user_identity provider+subject: chua co route")]
```
Text fallback: menu avatar mở `/profile`; Profile đổi mật khẩu qua `PUT /me/password` và avatar qua `PUT|DELETE /me/avatar`. Tab Users của M9 (và A1) dùng cùng `AccountsScreen`.

Phía server (kiểm lần trước, shallow; `login` đã đọc lại ở lần này):
- Mô hình dữ liệu (packages/db/src/schema/staff-access.ts, migration 0007): `user {staff_account_id PK, username UNIQUE NULL, display_name NOT NULL, password_hash NULL, email UNIQUE NULL, role ∈ SuperAdmin|Manager|Waiter|Kitchen|Customer, status ∈ active|locked, is_owner, avatar_source, avatar_url, created_at, updated_at NULL}`; `user_identity`, `role_permission`, `staff_session`.
- Đổi mật khẩu của chính mình: `PUT /me/password` -> `prepareChangePassword` (ngoài giao dịch) -> `applyChangePassword`; thu hồi phiên khác; 204.
- Phân quyền: `X_ROLES` (SA/M/W/K/G) + ma trận `role_permission`; web ẩn/hiện điều hướng theo `Me.permissions`; server là hàng rào thật.
- Phiên: token 32 byte, chỉ lưu SHA-256; 12 giờ; cookie `Secure` cần HTTPS.
- Uploads: server tự sinh tên, `UPLOAD_PREFIXES`/`UPLOAD_EXTENSIONS`; avatar đường riêng.

### Form danh mục, form nguyên liệu và ảnh (intent `ingredient-category-form`; e2df308)
Form hai cột, placeholder ảnh bấm được. `ImageField` mở `ImageDrawer`; mọi thao tác Drawer chỉ đổi `ImageDraft` (lib/image-draft.ts); lưu form mới gọi API ảnh (JSON trước, ảnh sau; ảnh lỗi thì bản ghi đã lưu). `submitPixabaySearch` (image-drawer.tsx) chặn nổi bọt submit từ Drawer (Portal) lên form; giữ ràng buộc này hoặc đặt Drawer ngoài `<form>`. Không i18n.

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
Text fallback: DishFormScreen lưu món bằng JSON trước, rồi gửi ảnh; server nhận diện loại ảnh từ nội dung, resize bằng `Bun.Image` ra WebP nhiều độ rộng, ghi `dish-<32hex>.webp` cùng `-w400`/`-w800`, phục vụ qua `/uploads/:file`.

Kiến trúc giao diện web chung: route `_staff.*` -> Screen (`useAsync` + `adminApi`) -> `*View` thuần nhận props -> `QueryTable`/`DataTable`; bộ UI `@app/ui` viết tay (cva + `cn`), nút icon là `IconButton`/`ACTION_ICONS`. Không shadcn CLI, không Radix, không thư viện form. Có `vaul` và `embla-carousel-react`.

### Chế độ chạy (dev / build / start / migrate)
Trạng thái lúc quét `dev-prod-modes` (commit 91becea; chưa kiểm lại):
| Lệnh | Thực chất chạy gì | Ghi chú |
|---|---|---|
| `bun run dev` | dev hot reload | Ghi cần Origin trong `ALLOWED_ORIGINS`. |
| `bun run build` | `turbo run build` -> apps/web `bun --bun vite build` | Ghi apps/web/dist; áp migration. |
| `bun run db:migrate` | scripts/db-migrate.ts | Thủ công; từ chối nếu server đang chạy; backup `VACUUM INTO backups/`. |
| `bun run demo` | scripts/demo.ts | migrate, build nếu thiếu dist, cloudflared nếu có `TUNNEL_NAME`, spawn server, kiểm `/health`. |
| `bun run start` | server production | |

### Data Flow
Request vào Elysia pipeline (origin check, rate limit, idempotency, auth, `authorize` theo `X_ROLES`/quyền) -> route -> `core.*` trong transaction -> SQLite -> sự kiện SSE (`/realtime/stream`). Danh sách quản trị: `GET` một lần, mảng trong `useAsync`, ghi rồi `reload()`; tìm, lọc, sắp xếp, phân trang chạy phía client. Bảng bếp: snapshot + SSE. Màn khách: giỏ và món đến từ snapshot + SSE kênh `session:<id>`; thay đổi gọi REST, kết quả quay về qua SSE. M1 đọc `GET /tables` lại mỗi khi `seq` của kênh `staff` đổi (`useRealtime(["staff"])`); `openSession` phát `session.opened` tới kênh `staff`.

### Key Design Decisions
- Một cổng cho API + web (spike S1); chỉ nghe loopback.
- Cấu hình đọc một lần trong config.ts; khoá API đọc riêng, không log.
- Tên tệp upload do server sinh: `<prefix><32hex>[-wN].<ext>`.
- Idempotency-Key cho ghi (trừ PUT ảnh và route có mật khẩu); `POST /sessions` và `join-codes` phát lại bằng mã MỚI khi replay (mã thô không lưu).
- Web: `*View` thuần nhận props để test bằng `renderToStaticMarkup`; khoá test bằng `data-testid` (`m1-*`, `m2-*`, `c3-*`, `c4-*`, `login-*`, `a1-*`, `m4-*`, `m6-*`, `m7-*`, `m9-*`, `w1-*`).
- Một thực thể `user` cho nhân viên và (sau này) khách.

### Improvement Opportunities
- QR bàn: hợp nhất `QrScreen` và `InviteQrDialog`/`InviteView` (hai nơi vẽ QR); `InviteQrDialog` chưa nhận `joinUrl` có sẵn nên mở ngay sau "Open session" sẽ tạo thêm mã.
- Màn đăng nhập chưa có tab; "mã ngắn" cho khách cần đổi backend.
- Thanh công cụ admin còn lặp; quyền bếp lặp nhiều nơi; `joinBaseUrl` rơi về localhost âm thầm; chưa có CI (cổng cục bộ `bun run verify`).

## Interaction Diagrams
Quản lý mở phiên bàn và hiện QR (hiện trạng, trang riêng):
```mermaid
sequenceDiagram
  participant U as Quan ly
  participant M1 as TablesScreen (M1)
  participant S as Server /api
  participant M2 as QrScreen (M2)
  U->>M1: bam Open session (m1-open-*)
  M1->>S: POST /sessions {tableId} + Idempotency-Key
  S->>S: openSession: nhan (ban-letter), cart, join code 15 phut; emit session.opened
  S-->>M1: 201 {session, joinUrl, expiresAt}
  M1->>M1: saveJoin(sessionId) vao sessionStorage
  M1->>M2: navigate /m2/sessionId
  M2->>M2: loadJoin -> QRCode.toDataURL(joinUrl) + dem nguoc
  U->>M2: bam New QR
  M2->>S: POST /sessions/id/join-codes
  S-->>M2: 201 {joinUrl, expiresAt} (ma cu chua dung van hop le)
```
Text fallback: "Open session" tạo phiên và mã đầu tiên, web lưu liên kết rồi chuyển sang M2; M2 vẽ QR tại trình duyệt và đếm ngược, "New QR" xin mã mới. Nút "QR" ở M1 mở lại M2 cho phiên đã có (đọc `sessionStorage`; trống thì hiện "No QR yet" cho tới khi bấm New QR).

Khách vào phiên bằng QR:
```mermaid
sequenceDiagram
  participant G as Khach
  participant J as JoinScreen (/join/code)
  participant S as Server /api
  G->>J: mo URL tu QR
  J->>S: GET /join/code (khong dung ma)
  S-->>J: JoinInfo {shopName, label, codeState, alreadyInSession, currentSessionLabel}
  G->>J: bam Start ordering
  J->>S: POST /join/code {leaveCurrent?} (Idempotency theo ma)
  S-->>J: 200 {sessionId, label, deviceLabel} + cookie guest_device
  J->>J: saveGuestSession, navigate /c1
```
Text fallback: mở liên kết chỉ đọc thông tin; bấm "Start ordering" mới dùng mã (một thiết bị thắng). Đang ở phiên khác thì hỏi chuyển (`SESSION_SWITCH_REQUIRED`); mã dùng/hết hạn/phiên đóng chuyển sang `/c6`.

Đăng nhập nhân viên: `POST /auth/login` -> `StaffAccess.login` (giới hạn thử sai, argon2 verify, `staff_session`) -> 200 `Me` + cookie -> web `navigate(HOME_PATH[me.home])`; `_staff` đọc `GET /auth/me`, 401 thì về `/`.

Khách gửi đơn ("Send order"): bấm Send order mở `Dialog` xác nhận (đóng băng số món và phiên bản giỏ); `CartPanel` gọi `POST /sessions/{id}/orders {cartVersion}` + Idempotency-Key; thành công thì `setFlash("Order sent")`, chuyển sang C4, `OrdersPanel` `takeFlash()` và `OrdersView` vẽ `Banner` ở đầu. Lỗi `CART_CHANGED` đóng hộp và cảnh báo; `DISH_UNAVAILABLE` đánh dấu dòng; `SESSION_CLOSED` -> `/c6`. Hủy món: `New` -> `POST /items/{id}/cancel`; `Cooking`/`Ready` -> `POST /items/{id}/cancel-requests`; có `POST /cancel-requests/{id}/withdraw`; 409 `STATUS_CONFLICT` vẽ lại từ `details.item`.

Thêm bàn ở Table setup (M7): nút `m7-add` (`toolbarExtra`) -> `formOpen = true` -> điền, Save -> `tableBody(form)` -> `createTable`/`patchTable`; lỗi `TABLE_NAME_TAKEN` hiện ở ô name; thành công thì `reload()` và đóng form.

Đổi mật khẩu của chính mình: web kiểm hai ô khớp; `PUT /me/password`; server kiểm mật khẩu hiện tại (5 lần/phút), băm, ghi trong giao dịch, thu hồi phiên khác; 204. Admin quản lý tài khoản: `AccountsScreen` -> `POST /admin/accounts` hoặc `PATCH /admin/accounts/{id}` -> `staffAdmin` (`canManage`).

Thêm/sửa danh mục kèm ảnh: mở form, Drawer ảnh chỉ đổi draft, Save gửi JSON rồi áp ảnh; ảnh lỗi thì bản ghi vẫn đã lưu. "Fill with AI": `POST /admin/dishes/ai-fill` hoặc `/admin/categories/ai-fill` -> `core.aiAssistant` (DeepSeek trước, Google dự phòng). Bếp đổi trạng thái món: `POST /items/{id}/advance {expectedStatus, version}`; lệch `version` -> 409; phát `item.changed` qua SSE.
