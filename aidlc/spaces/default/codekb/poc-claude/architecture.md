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

### Kích thước và xếp lớp của `Dialog` (intent `share-popup-fit`; đọc từ cây làm việc, nền 5300d89)
Lỗi: popup chia sẻ phiên của khách (GuestHeader -> InviteQrDialog -> `Dialog`) cao hơn vùng nhìn thấy trên điện thoại, bị cắt trên/dưới, nút Close ở đáy không bấm được. Nguyên nhân gốc (xác nhận bằng mã nguồn, chưa đo trên thiết bị):

```mermaid
flowchart TD
  ROOT["trang khach (_guest GuestLayout)"] --> HDR["header sticky top-0 z-10 = stacking context z-10"]
  HDR --> DLG["InviteQrDialog -> dialog fixed inset-0 z-50 (chi co tac dung TRONG ngu canh z-10)"]
  ROOT --> NAV["nav fixed bottom-0 z-10 (sau header trong DOM, ve de len)"]
  ROOT --> CART["nut gio fixed bottom-16 z-10"]
  ROOT --> FAB["AssistantFab fixed bottom-32 z-20 / AssistantPanel z-30"]
  DLG -. "day dialog (nut Close) bi che" .-> NAV
  DLG -. bi che .-> CART
  DLG -. bi che .-> FAB
```
Text fallback: dialog nằm trong header z-10 nên các phần tử `fixed` ngoài header (nav đáy z-10 vẽ sau, nút giỏ z-10, FAB z-20, panel z-30) vẽ đè lên đáy dialog, chỗ nút Close.

1. **Kích thước**: `Dialog` có `h-fit max-h-[90vh] overflow-auto` trong khung `fixed inset-0` (field.tsx:111). `vh` trên di động là viewport lớn (thanh địa chỉ ẩn); vùng nhìn thấy thật nhỏ hơn. Nội dung popup mời ~700 px (padding 40 + tiêu đề 40 + `Card` {padding 32, dòng tiêu đề 28, QR 256, mã ngắn ~60, liên kết ~68, đếm ngược 28, "New code" ~40, khoảng cách ~60} + hàng Close ~52): lớn hơn vùng nhìn thấy (550-700 px) nhưng nhỏ hơn 90vh, nên `overflow-auto` KHÔNG bật; hộp tràn khỏi khung `fixed inset-0` nên bị cắt, và margin `auto` không còn căn giữa khi tràn.
2. **Không cuộn được**: `body:has(dialog[open]) { overflow: hidden }` (theme.css:23) khóa cuộn trang; `fixed` không cuộn theo trang; dialog không tự cuộn (xem mục 1).
3. **Xếp lớp**: `GuestHeader` dựng `InviteQrDialog` bên trong `<header className="sticky top-0 z-10">` (guest-header.tsx:42, 70-72). `sticky` + `z-10` tạo stacking context nên `z-50` của dialog (và bóng nền mờ `shadow-[0_0_0_100vmax]`) chỉ xếp trong ngữ cảnh z-10; nav đáy z-10 (`_guest.tsx:66`, sau header trong DOM) và nút giỏ z-10 vẽ chồng lên, `AssistantFab` z-20 và `AssistantPanel` z-30 còn cao hơn. Header KHÔNG có `transform`/`filter` nên không đổi containing block của `fixed` (giả thuyết containing block bị bác).
4. **Cách đóng**: `<dialog open>` không modal: không `::backdrop`, không handler bấm nền; Escape cần phím vật lý (và dialog phải giữ focus). Trên cảm ứng chỉ có nút Close; vì nút bị che hay tràn nên không đóng được.
5. **Cùng lớp lỗi, chưa lộ**: các `Dialog` khác (xác nhận gửi đơn, hủy món, checkout, sold out, bếp, session-expired...) ngắn hơn và nằm ngoài ngữ cảnh z-10, `SoldOutDialog` rộng `32rem` là ứng viên cao nhất; `Drawer` (drawer.tsx:42) `max-h-[90vh]` cùng lỗi đơn vị (nhưng qua Portal nên không bị nhốt z); `AssistantPanel` `max-h-[80vh]` không có `overflow`.

Hướng sửa (ghi nhận cho stage sau, không áp dụng ở đây): dùng `dvh` hoặc `calc(100dvh - 2rem)` cho `max-h` và bảo đảm khối nội dung cuộn trong dialog (nút Close luôn tới được, vd. đưa Close lên đầu hay sticky đáy); dựng dialog ngoài header (portal hoặc cạnh `GuestHeader` trong `GuestLayout`); thêm bấm nền để đóng. Phải giữ `data-testid` (`w1-invite-dialog`, `w1-invite-close`, `c7-*`, `guest-label`, `guest-menu-share`), Escape -> `onDismiss`, `id="dialog-title"`, và test `field.test.tsx` (lớp có `fixed`, `inset-0`).

### Khu khách: header, chia sẻ phiên (intent `guest-table-menu`; lần quét trước, đã hiện thực ở 8a750cf)
Cấu trúc: `routes/__root.tsx` (`ShopProvider`) -> `routes/_guest.tsx` (`GuestLayout`: `loadGuestSession` từ localStorage `guest.session`, `useRealtime(["session:<id>"])`, cấp `GuestContext {sessionId, label, deviceLabel, state, status, availability, loads}`) -> `GuestHeader tableLabel sessionId?` + `ConnectionBanner` + `Outlet` + nav dưới (Menu `/c1`, Cart `/c3`, Orders `/c4`).

`GuestHeader({tableLabel, sessionId?})`: có `sessionId` thì tên bàn là nút `guest-label` (có caret) mở `Popover` -> `GuestHeaderMenu` (`role="menu"`, một mục "Share this session" `guest-menu-share`); chọn mục thì đóng menu và đặt `inviteOpen`, dựng `InviteQrDialog` bên cạnh `Popover` (không trong nó, vì `Popover` đóng khi `mousedown` ngoài) nhưng vẫn trong `<header>`. Không có `sessionId` thì tên bàn là `span`. Khách tạo mã mời qua `POST /sessions/{id}/join-codes` (auth `any`, G cho phép; `createJoinCode` từ chối thiết bị khác phiên với `FORBIDDEN`); popup dùng mã còn hạn trong `sessionStorage` (`loadJoin`) hoặc xin mã mới.

Điểm kiến trúc còn đúng: không đổi server/contracts/DB; `JOIN_CODES_PER_MINUTE` giới hạn tốc độ; `InviteQrDialog` props `{sessionId, label, onClose}`, `Dialog open title="Invite to <label>" className="w-[min(26rem,94vw)]" onDismiss=onClose data-testid="w1-invite-dialog"`, nút Close `w1-invite-close`; `InviteView` hiện QR 256 px, mã ngắn, liên kết, đếm ngược, "New code"; `Popover` `PopoverContent` `absolute top-full z-50`; `guest-header.test.tsx` render `GuestHeader` tĩnh (không router/`GuestContext`); `loadJoin/saveJoin` (sessionStorage `join:<sessionId>`) dùng chung staff và khách. (Ghi chú: các mô tả cũ về trang `/c7` và `InviteScreen` đã lỗi thời; test D của `guest-header.test.tsx` khẳng định `routes/_guest.c7.tsx` đã bị gỡ.)

### Mở phiên, QR bàn, đăng nhập và vào phiên (intent `table-qr-popup-login-tab`; đã hiện thực ở 11fbb9a; quét trước, shallow)
Màn "Tables" của quản lý là M1 (`_staff.m1.tsx`), KHÁC M7 "Table setup". Sau intent đó M1 mở popup `InviteQrDialog`; trang `/` có tab (đăng nhập / nhập mã ngắn); `GET /join/{code}` nhận cả mã ngắn (`findCode`, giới hạn `SHORT_CODE_LOOKUPS_PER_MINUTE`).

```mermaid
flowchart TD
  L["/ : LoginScreen"] -->|POST /auth/login| H["navigate HOME_PATH"]
  H --> M1["_staff.m1 TablesScreen"]
  M1 -->|"Open session / QR"| OS["POST /sessions hoac join-codes"]
  W1["waiter ServiceScreen"] -->|onInvite| IQ["InviteQrDialog + InviteView"]
  Guest["dien thoai khach quet QR hoac go ma ngan"] --> J["/join/$code JoinScreen"]
  J -->|"GET /join/code (khong dung ma)"| Info["JoinInfo codeState"]
  J -->|"POST /join/code"| Ck["cookie guest_device + saveGuestSession"] --> C1["/c1 menu khach"]
```
Text fallback: đăng nhập rồi vào M1; mở phiên và QR dùng cùng API `join-codes`; khách vào bằng `/join/$code` (QR hoặc mã ngắn), `POST` dùng mã một lần và cấp cookie `guest_device`.

Mã mời: 128-bit (`newToken(16)`), lưu SHA-256, mã ngắn `newShortCode` (unique index, thử lại tối đa 10 lần khi trùng), TTL `JOIN_CODE_TTL_MS` 15 phút, dùng một lần, mã cũ chưa dùng vẫn hợp lệ khi tạo mã mới; đóng phiên thì `invalidated_at`. Đăng nhập: `StaffAccess.login` (username trim + chữ thường, `LoginLimiter`, phiên 12 giờ, cookie `staff_session`). Quyền: `POST /sessions` SA, M; `GET /tables` SA, M, W; `join-codes` SA, M, W, G.

### Màn khách khác (intent `customer-ui-polish`; f28231d; ghi chép lần quét trước)
`GuestLayout` -> route con `_guest.c1` (menu), `_guest.c3` (giỏ), `_guest.c4` (món đã đặt) -> `*Panel` (hành vi, gọi `api`) -> `*View` thuần nhận props. "Order sent" là `Banner c4-flash` qua `sessionStorage` (`lib/flash.ts`). Nav dưới `fixed inset-x-0 bottom-0 z-10`, nội dung `pb-20`, nút "View cart" ở C1 `fixed bottom-16 z-10`. Dữ liệu quán `ShopProfile`, `applyTheme` ghi `--color-primary`. Giá `formatMoney` VND. Không i18n.

### Bố cục thanh công cụ các màn admin (intent `admin-page-layout`; shallow)
Route `_staff.*` giữ state và gọi `adminApi` -> `*View` thuần -> `QueryTable` -> `DataTable`. Màn: M4 (`Tabs` Categories/Dishes, `m4-add-*`), M6 (`m6-add`), M7 (`m7-add` qua `toolbarExtra`, `formOpen`), M9/A1 (`a1-add`). `Tabs` là component điều khiển, panel luôn trong DOM; test khóa bố cục bằng `data-testid`.

### Danh tính, hồ sơ và tài khoản (intent `profile-account-redesign`; shallow)
`UserMenu` avatar -> `/profile` (`ProfileScreen`, `PUT /me/password`, `PUT|DELETE /me/avatar`); tab Users của M9 và A1 dùng `AccountsScreen`. Mô hình `user {staff_account_id PK, username UNIQUE NULL, display_name, password_hash NULL, email UNIQUE NULL, role, status, is_owner, avatar_*}`, `user_identity`, `role_permission`, `staff_session` (packages/db/src/schema/staff-access.ts, migration 0007). Phiên: token 32 byte, chỉ lưu SHA-256, 12 giờ, cookie `Secure` cần HTTPS. Server là hàng rào quyền thật (`X_ROLES` + ma trận quyền).

### Form danh mục, nguyên liệu, ảnh, màn sửa món M5 (shallow)
`ImageField` mở `ImageDrawer` (vaul, Portal); Drawer chỉ đổi `ImageDraft`; lưu JSON trước, ảnh sau; `submitPixabaySearch` chặn nổi bọt submit. Ảnh món: `core.prepareDishImage` (`sniffImage`, `Bun.Image` WebP 400/800/1200), ghi `dish-<32hex>.webp`, phục vụ `/uploads/:file`.

### Chế độ chạy (dev / build / start / migrate; shallow, chưa kiểm lại)
`bun run dev` (hot reload; ghi cần Origin trong `ALLOWED_ORIGINS`), `build` (turbo -> `vite build`, áp migration), `db:migrate` (scripts/db-migrate.ts, backup `VACUUM INTO backups/`), `demo` (scripts/demo.ts), `start`.

### Data Flow
Request vào Elysia pipeline (origin check, rate limit, idempotency, auth, `authorize` theo `X_ROLES`/quyền) -> route -> `core.*` trong transaction -> SQLite -> sự kiện SSE (`/realtime/stream`). Màn khách: giỏ và món đến từ snapshot + SSE kênh `session:<id>`; thay đổi gọi REST, kết quả quay về qua SSE. Danh sách quản trị: `GET` một lần, tìm/lọc/sắp xếp/phân trang phía client. M1 đọc `GET /tables` lại khi `seq` kênh `staff` đổi.

### Key Design Decisions
- Một cổng cho API + web (spike S1); chỉ nghe loopback.
- Cấu hình đọc một lần trong config.ts; khoá API đọc riêng, không log.
- Idempotency-Key cho ghi; `POST /sessions` và `join-codes` phát lại bằng mã MỚI khi replay (mã thô không lưu).
- Web: `*View` thuần nhận props để test bằng `renderToStaticMarkup`; khoá test bằng `data-testid` (`m1-*`, `c3-*`, `c4-*`, `c7-*`, `w1-*`, `guest-*`, `login-*`...).
- Một thực thể `user` cho nhân viên và (sau này) khách.
- `Dialog` là `<dialog open>` không modal, ghim viewport bằng `fixed inset-0`; hệ quả: chịu ảnh hưởng của stacking context tổ tiên và không có `::backdrop`/bấm nền.

### Improvement Opportunities
- `Dialog`: dùng `dvh`, cuộn nội dung, và thoát khỏi stacking context của header (xem mục "Kích thước và xếp lớp của `Dialog`"); thêm đóng bằng bấm nền cho cảm ứng; cân nhắc `showModal()` (top layer) nếu chấp nhận đổi hành vi focus và test.
- `joinBaseUrl` rơi về localhost âm thầm; chưa có CI (cổng cục bộ `bun run verify`); thanh công cụ admin còn lặp; quyền bếp lặp nhiều nơi.

## Interaction Diagrams
Khách chia sẻ phiên từ header (đã hiện thực ở 8a750cf; lỗi ở bước vẽ popup):
```mermaid
sequenceDiagram
  participant G as Khach
  participant H as GuestHeader (ten ban)
  participant D as InviteQrDialog
  participant S as Server /api
  G->>H: bam ten ban (mo dropdown)
  G->>H: chon Share this session
  H->>D: mo popup {sessionId, label} (ben trong header z-10)
  D->>D: loadJoin(sessionId) con han thi dung lai
  D->>S: POST /sessions/sessionId/join-codes (cookie guest_device)
  S-->>D: 201 {joinUrl, shortCode, expiresAt}
  D->>D: QRCode.toDataURL(joinUrl) + dem nguoc
  G->>D: bam Close (khong toi duoc tren dien thoai: bi cat/bi che)
```
Text fallback: bấm tên bàn mở dropdown, chọn mục thì mở popup; popup dùng mã còn hạn trong `sessionStorage` hoặc xin mã mới bằng `join-codes`, vẽ QR ở trình duyệt; nút Close ở đáy popup bị cắt hoặc bị phần tử `fixed` khác che trên điện thoại.

Khách vào phiên bằng QR: mở `/join/code` -> `GET /join/{code}` (không dùng mã) -> `POST /join/{code} {leaveCurrent?}` -> cookie `guest_device` + `saveGuestSession` -> `/c1`; đang ở phiên khác thì hỏi chuyển (`SESSION_SWITCH_REQUIRED`); mã dùng/hết hạn/phiên đóng chuyển `/c6`.

Quản lý mở phiên và QR: `POST /sessions {tableId}` -> `openSession` (nhãn, giỏ, mã mời đầu, `emit session.opened`) -> popup `InviteQrDialog`; "New code" gọi `POST /sessions/{id}/join-codes`.

Đăng nhập nhân viên: `POST /auth/login` -> `StaffAccess.login` -> 200 `Me` + cookie -> `navigate(HOME_PATH[me.home])`; `_staff` đọc `GET /auth/me`, 401 về `/`.

Khách gửi đơn: `Dialog` xác nhận -> `POST /sessions/{id}/orders {cartVersion}` + Idempotency-Key -> `setFlash("Order sent")` -> C4; lỗi `CART_CHANGED`, `DISH_UNAVAILABLE`, `SESSION_CLOSED` (-> `/c6`). Hủy món `New` -> `POST /items/{id}/cancel`; `Cooking`/`Ready` -> `cancel-requests`. Bếp đổi trạng thái: `POST /items/{id}/advance {expectedStatus, version}`; lệch `version` -> 409; phát `item.changed` qua SSE.
