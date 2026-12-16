## Developer Code Scan Results

### Scan Coverage
- **Analyzed deeply**:
  - apps/server/src/api/uploads.ts
  - apps/server/src/api/pipeline.ts (bước authenticate/authorize, cookie, bối cảnh route)
  - apps/server/src/api/routes.ts (các route auth, accounts, kitchen-access, shop logo)
  - apps/web/src/routes/_staff.tsx
  - apps/web/src/routes/_staff.a1.tsx
  - apps/web/src/routes/_staff.m9.tsx
  - apps/web/src/components/kitchen-access-view.tsx
  - apps/web/src/components/accounts-view.tsx (đọc lướt phần chính: cột, form thêm, đặt lại mật khẩu)
  - apps/web/src/lib/staff.ts, apps/web/src/lib/kitchen-access.ts, apps/web/src/lib/account-rules.ts, apps/web/src/lib/admin.ts (phần accounts, import)
  - packages/core/src/staff-access/ (index.ts, admin.ts; login-limiter chỉ đếm dòng)
  - packages/core/src/kitchen-workflow/index.ts (chỉ `getBoardAccess`, `assertCanOperate`, `setBoardAccess`)
  - packages/db/src/schema/staff-access.ts, kitchen-workflow.ts (bảng `kitchen_board_access`), table-sessions.ts (`guest_device`), columns.ts
  - packages/contracts/src/roles.ts, actor.ts, index.ts (cookie, UPLOAD_PREFIXES), schemas.ts (Role, Me, StaffAccountView, Login/CreateAccount/PatchAccount, BoardAccess)
- **Skimmed only**: apps/web/src/components/image-field.tsx và image-drawer.tsx (đã có phân tích ở store cũ, không đọc lại), apps/server/src/api/* còn lại, apps/server/test (chỉ liệt kê tên tệp), apps/web/test (liệt kê), packages/core/src/uploads/ (chỉ chữ ký export), packages/core/src/table-sessions (`authenticateDevice`), packages/db/drizzle (chỉ liệt kê 0000-0006, đọc đầu 0006).
- **Left out**: node_modules, apps/web/dist, data/, backups/, logs/ (git-ignored); .claude/, aidlc/ và các thư mục cài đặt AI-DLC.

### Packages Found
- apps/server — app — TypeScript (Bun, Elysia) — vỏ HTTP, auth cookie, pipeline route, uploads
- apps/web — app — TypeScript (React 19, TanStack Start) — giao diện khách và nhân viên
- packages/contracts — lib — TypeScript — schema TypeBox, bảng `X_ROLES`, hằng số cookie/ảnh
- packages/core — lib — TypeScript — logic miền (staff-access, kitchen-workflow, uploads...)
- packages/db — lib — TypeScript — Drizzle schema SQLite, migration 0000-0006
- packages/ui — lib — TypeScript — primitive UI viết tay (chưa đọc trong lần này)

### Build System
- **Type**: Bun workspaces + Turborepo; Vite cho apps/web
- **Config Files**: package.json, turbo.json, bunfig.toml, biome.json, tsconfig.base.json, packages/db/drizzle.config.ts
- **Build Dependencies**: apps/server, apps/web -> contracts, core, db, ui (xem dependencies.md)

### APIs Discovered
- REST Elysia `/api` — apps/server/src/api/routes.ts, menu-routes.ts, ai-routes.ts — khoảng 59 route; bảng quyền `X_ROLES` (packages/contracts/src/roles.ts) mã hoá SA/M/W/K/G
- Auth: `POST /auth/login` (public), `POST /auth/logout`, `GET /auth/me`; cookie `staff_session` (HttpOnly, Secure, SameSite=Lax, Max-Age 12 giờ); cookie khách `guest_device`
- Tài khoản: `GET|POST /admin/accounts`, `PATCH /admin/accounts/{staffAccountId}` (một trong role, status, newPassword)
- Quyền bếp: `GET /kitchen/access` (tự đọc), `GET|PUT /admin/kitchen-access` (BoardAccess 4 công tắc theo vai trò)
- `GET /uploads/:file` công khai; `PUT|DELETE /admin/shop/logo` (multipart `logo`)
- Không có route nào cho đổi mật khẩu của chính mình, cập nhật hồ sơ, hay avatar.

### Frameworks & Libraries
- Elysia 1.4.32 — HTTP; drizzle-orm 0.45.4 — ORM SQLite; @sinclair/typebox 0.34.52 — schema; `Bun.password` (argon2id) — băm mật khẩu; `Bun.Image` — resize ảnh; React 19.3.1, TanStack Router/Start — web.

### Test Coverage
- **Test Directories**: apps/server/test (kể cả kitchen-access.test.ts, admin-routes.test.ts, realtime-revoke.test.ts, e2e/), apps/web/test (a1.test.tsx, kitchen-access-view.test.tsx, session-expired.test.tsx...), packages/{contracts,core,db,ui}/test, scripts/test
- **Test Frameworks**: `bun test` (bunfig.toml: timeout 10 s, preload test/setup.ts đặt env giả, xoá khoá API thật)
- **Coverage Config**: absent (chủ ý của team)

### Code Quality Indicators
- **Linting**: Biome (biome.json), `tsc --noEmit` strict, cổng cục bộ `bun run verify`
- **CI/CD**: không có
- **Documentation**: comment đầu tệp gắn mã BR/FR/NFR; docs/RUNNING-AND-MANUAL-TESTING.md

### Technical Debt Signals
- Quyền bếp lặp ba nơi (`X_ROLES`, `kitchen_board_access`, `NAV_BY_ROLE`/`creatableRoles` ở web) và `canManage`/`visibleRoles` ở core lại nhân đôi ở `account-rules.ts` (web) — apps/web/src/lib/account-rules.ts, packages/core/src/staff-access/admin.ts.
- Vai trò là enum cứng 4 giá trị ở ba nơi: `staff_account.role` (CHECK qua drizzle enum), `kitchen_board_access.role`, `ROLES` ở contracts.
- Không có quyền (permission) chi tiết: chỉ vai trò + bảng `X_ROLES` biên dịch sẵn; mọi thay đổi quyền cần sửa mã.

## Handoff Summary
- **Intent-relevant finding**:
  - Xác thực: đăng nhập `username` + mật khẩu băm argon2id (`Bun.password`), kiểm với băm giả để chống lộ thời gian, `LoginLimiter` theo username, mọi lỗi trả `WRONG_CREDENTIALS` (packages/core/src/staff-access/index.ts). Token ngẫu nhiên 32 byte, chỉ lưu SHA-256 trong `staff_session` (12 giờ, `revoked_at`); cookie `staff_session` HttpOnly/Secure/SameSite=Lax (apps/server/src/api/http.ts:59, routes.ts:96-110). Mỗi request đọc lại vai trò và `status` của tài khoản.
  - Mô hình người dùng: bảng `staff_account` {staff_account_id, username unique, display_name, password_hash NOT NULL, role enum SuperAdmin|Manager|Waiter|Kitchen, status active|locked, is_owner (unique một owner), created_at}; KHÔNG có email, avatar, cột provider/SSO, và khách không có tài khoản (packages/db/src/schema/staff-access.ts). Khách là `guest_device` {session_id, device_token_hash, joined_at, last_seen_at, left_at} gắn vào `table_session` qua mã QR `join_code` và cookie `guest_device`; Actor là union `staff | device(role Guest) | system` (packages/contracts/src/actor.ts). Hai thực thể tách biệt; ý định "mọi người là một `user`" cần hợp nhất.
  - Phân quyền: `X_ROLES` (SA/M/W/K/G) kiểm ở `authorize` của pipeline (pipeline.ts:158); thêm `canManage`/`visibleRoles` cho quản lý tài khoản (core/staff-access/admin.ts); `getBoardAccess`/`assertCanOperate` cho bếp (công tắc theo vai trò trong `kitchen_board_access`, thiếu hàng = cho phép). Web phản chiếu bằng `NAV_BY_ROLE`, `creatableRoles`, `useCanOperate`.
  - "Kitchen access" (M9): `KitchenAccessScreen` + `KitchenAccessView` — bốn checkbox theo vai trò, `GET/PUT /admin/kitchen-access` (SA, M), điều hướng ở `SETUP_NAV` của `_staff.tsx` (nav-m9). A1 `AccountsScreen`/`AccountsView` là màn tài khoản hiện có (tạo, đổi vai trò, khoá, đặt lại mật khẩu), chỉ SA và M.
  - Uploads: server tự sinh tên `<prefix><32hex>[-wN].<ext>`; `UPLOAD_PREFIXES` {logo, dish, cat, ing} và `UPLOAD_EXTENSIONS` theo prefix; `serveUpload` công khai, chặn mọi tên không khớp mẫu, cache immutable (apps/server/src/api/uploads.ts). Không có prefix cho avatar; thêm là sửa contracts + `parseUploadName` + dọn mồ côi (`purgeOrphans`).
  - Menu trên cùng: `StaffLayout` (apps/web/src/routes/_staff.tsx:56-90) hiển thị `ShopMark`, tên quán, nav theo vai trò, rồi `<span data-testid="staff-user">{displayName} · {role}</span>` và `Button` "Log out" (`data-testid="logout"`); `Me` chỉ có {staffAccountId, displayName, role, home}, không có ảnh.
  - Gác route: không có guard `beforeLoad`; layout gọi `GET /auth/me`, 401 thì `navigate({to:"/"})`; server mới là nơi ép quyền (403 cho vai trò sai); `SessionExpiredDialog` xử lý hết phiên.
  - Test: `bun test`, bunfig preload `test/setup.ts`; test web dùng `renderToStaticMarkup`; test server dùng `apps/server/test/helpers.ts`; DB test dùng `packages/db/test/u1-db.ts`.
- **Risks / follow-up**:
  - Thêm cột vào `staff_account`/gộp khách vào một `user` cần migration Drizzle (0007) có backup SQLite theo team.md; đổi tên bảng/cột phải giữ FK `table_session.opened_by -> staff_account`, `staff_session`, `cancel_request.requested_by_*`.
  - `staff_account.password_hash NOT NULL` và `username NOT NULL UNIQUE` không phù hợp cho người dùng SSO/khách tự đăng ký (không mật khẩu, có thể không username).
  - `Me`/`HOME_BY_ROLE`/`X_ROLES` coi vai trò là enum cứng; "vai trò/quyền hoàn chỉnh" cần mô hình dữ liệu (role/permission) hoặc ít nhất danh mục quyền.
  - `POST /admin/accounts` và PATCH tắt idempotency vì băm mật khẩu nằm trong thân; route đổi mật khẩu mới phải theo mẫu `prepare` (băm trước giao dịch) và `idempotency: false`.
  - Cookie là `Secure` nên dev HTTP không đặt cookie; tuân thủ khi thêm route auth mới (Google SSO cần callback HTTPS và kiểm `ALLOWED_ORIGINS`).
  - Đổi mật khẩu của chính mình phải thu hồi các phiên khác (`revokeSessions` hiện có trong admin.ts, không xuất ra ngoài).
  - Tên tệp upload công khai và immutable: ảnh avatar không có kiểm soát truy cập theo người; chấp nhận được vì tên 128 bit ngẫu nhiên.
