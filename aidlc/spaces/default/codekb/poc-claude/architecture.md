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

### Khu khách: header, chia sẻ phiên (intent `guest-table-menu`; đọc từ cây làm việc, nền ee1333a)
Cấu trúc: `routes/__root.tsx` (`ShopProvider`) -> `routes/_guest.tsx` (`GuestLayout`: `loadGuestSession` từ localStorage `guest.session`, `useRealtime(["session:<id>"])`, cấp `GuestContext {sessionId, label, deviceLabel, state, status, availability, loads}`) -> `GuestHeader tableLabel` + `ConnectionBanner` + `Outlet` + nav dưới (Menu `/c1`, Cart `/c3`, Orders `/c4`).

```mermaid
flowchart TD
  GL["_guest GuestLayout (info.sessionId, info.label)"] --> GH["GuestHeader tableLabel: ShopMark + ten quan + span guest-label (khong bam duoc)"]
  GL --> CTX["GuestContext value: sessionId, label"]
  GL --> NAV["nav: Menu, Cart, Orders (khong co lien ket toi /c7)"]
  C7["_guest.c7 InviteScreen: trang /c7"] -->|"POST /sessions/guest.sessionId/join-codes"| API["routes.ts join-codes auth any, X_ROLES co G"]
  IQ["waiter InviteQrDialog sessionId,label,onClose"] -->|"cung lenh goi + loadJoin/saveJoin"| API
  API --> TS["TableSessions.createJoinCode: thiet bi chi cho phien cua minh"]
  IQ --> IV["InviteView: QR, short code, link, countdown, New code"]
  C7 --> IV
  POP["components/popover.tsx Popover, PopoverTrigger, PopoverContent"] -.co san.-> OM["OverflowMenu: nut ... icon"]
```
Text fallback: `GuestHeader` chỉ nhận `tableLabel` và vẽ tên bàn là `span`. Khách đã có đường tạo mã mời cho phiên của mình: `POST /sessions/{id}/join-codes` (auth `any`, vai trò G cho phép; `createJoinCode` từ chối thiết bị khách khác phiên với `FORBIDDEN`). `InviteScreen` (`/c7`) và `InviteQrDialog` đều gọi nó và dựng bằng `InviteView`. `Popover` và `OverflowMenu` là các khối dropdown hiện có.

Điểm kiến trúc đã kiểm (cho thiết kế dropdown + popup):
- **Không cần đổi server/contracts/DB**: `JoinCodeResult {joinUrl, shortCode, expiresAt}`; đã có `short_code` unique (`join_code.short_code`); giới hạn tốc độ `JOIN_CODES_PER_MINUTE` (pipeline.ts, theo `jc:<kind>:<id>`), mỗi lần mở popup tạo một mã thật nếu `sessionStorage` không có mã còn hạn (`loadJoin`).
- **`InviteQrDialog`** (waiter/InviteQrDialog.tsx): props `{sessionId, label, onClose}`; `Dialog open title="Invite to <label>" className="w-[min(26rem,94vw)]" onDismiss=onClose data-testid="w1-invite-dialog"`; nút Close `w1-invite-close`. Tên thư mục `waiter/` nhưng không phụ thuộc vào vai trò nhân viên; dùng lại ở khu khách cần chấp nhận, hoặc tách ra chỗ chung.
- **`InviteView`** hiện QR 256 px, khối mã ngắn (`c7-short-code` dạng "ABC 234", `c7-copy-code`), liên kết (`c7-link`, `c7-copy-link`), đếm ngược, nút "New code"; tiêu đề thông tin bàn chỉ nằm ở tiêu đề `Dialog` ("Invite to <label>") chứ `InviteView` không hiện nhãn bàn riêng.
- **`GuestHeader`** (28 dòng): `sticky top-0 z-10`; nhãn bàn là `span.rounded-full.bg-muted` `guest-label`; không biết `sessionId` (chỉ `tableLabel`); `guest-header.test.tsx` dựng `<GuestHeader tableLabel="Table 5" />` bằng `renderToStaticMarkup` không có router hay `GuestContext`, nên thêm prop bắt buộc hay `useGuest()` bên trong sẽ làm gãy test này (dùng prop tùy chọn hoặc component con).
- **`Popover`**: đóng khi `mousedown` ngoài vùng của nó và khi Escape; `PopoverTrigger` bọc đúng một nút con (`cloneElement`, `aria-haspopup="dialog"`); `PopoverContent` `absolute top-full z-50`. Dialog phải được dựng NGOÀI cây DOM của `Popover` (mousedown trong dialog sẽ làm popover đóng) và cần đóng menu khi chọn mục (như `OverflowMenu` gọi `setOpen(false)` rồi `onSelect`).
- **`Dialog`** (packages/ui/src/field.tsx): `<dialog open>` cố định `fixed inset-0 z-50`, Escape -> `onDismiss`, `id="dialog-title"` cố định (hai dialog cùng lúc trùng id).
- **Lưu trữ**: `loadJoin/saveJoin` (sessionStorage `join:<sessionId>`) dùng chung staff và khách; khách thêm `guest.session` ở localStorage.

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

### Improvement Opportunities
- `InviteScreen` (C7) lặp lại logic tạo mã + QR + đếm ngược của `InviteQrDialog`; nên cho cả hai dùng một thành phần; không có liên kết nào dẫn tới `/c7`.
- `joinBaseUrl` rơi về localhost âm thầm; chưa có CI (cổng cục bộ `bun run verify`); thanh công cụ admin còn lặp; quyền bếp lặp nhiều nơi.

## Interaction Diagrams
Khách chia sẻ phiên từ header (thiết kế dự kiến theo kết quả quét):
```mermaid
sequenceDiagram
  participant G as Khach
  participant H as GuestHeader (ten ban)
  participant D as InviteQrDialog
  participant S as Server /api
  G->>H: bam ten ban (mo dropdown)
  G->>H: chon share ordering session
  H->>D: mo popup {sessionId, label}
  D->>D: loadJoin(sessionId) con han thi dung lai
  D->>S: POST /sessions/sessionId/join-codes (cookie guest_device)
  S-->>D: 201 {joinUrl, shortCode, expiresAt}
  D->>D: QRCode.toDataURL(joinUrl) + dem nguoc
```
Text fallback: bấm tên bàn mở dropdown, chọn mục thì mở popup; popup dùng mã còn hạn trong `sessionStorage` hoặc xin mã mới bằng `join-codes` (thiết bị khách chỉ được cho phiên của mình), vẽ QR ở trình duyệt.

Khách vào phiên bằng QR: mở `/join/code` -> `GET /join/{code}` (không dùng mã) -> `POST /join/{code} {leaveCurrent?}` -> cookie `guest_device` + `saveGuestSession` -> `/c1`; đang ở phiên khác thì hỏi chuyển (`SESSION_SWITCH_REQUIRED`); mã dùng/hết hạn/phiên đóng chuyển `/c6`.

Quản lý mở phiên và QR: `POST /sessions {tableId}` -> `openSession` (nhãn, giỏ, mã mời đầu, `emit session.opened`) -> popup `InviteQrDialog`; "New code" gọi `POST /sessions/{id}/join-codes`.

Đăng nhập nhân viên: `POST /auth/login` -> `StaffAccess.login` -> 200 `Me` + cookie -> `navigate(HOME_PATH[me.home])`; `_staff` đọc `GET /auth/me`, 401 về `/`.

Khách gửi đơn: `Dialog` xác nhận -> `POST /sessions/{id}/orders {cartVersion}` + Idempotency-Key -> `setFlash("Order sent")` -> C4; lỗi `CART_CHANGED`, `DISH_UNAVAILABLE`, `SESSION_CLOSED` (-> `/c6`). Hủy món `New` -> `POST /items/{id}/cancel`; `Cooking`/`Ready` -> `cancel-requests`. Bếp đổi trạng thái: `POST /items/{id}/advance {expectedStatus, version}`; lệch `version` -> 409; phát `item.changed` qua SSE.
