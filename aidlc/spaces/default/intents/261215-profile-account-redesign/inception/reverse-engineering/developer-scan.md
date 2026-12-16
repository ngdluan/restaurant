## Developer Code Scan Results

### Scan Coverage
- **Analyzed deeply**:
  - apps/web/src/components/profile-view.tsx
  - apps/web/src/components/accounts-view.tsx
  - apps/web/src/components/accounts-screen.tsx
  - apps/web/src/components/user-menu.tsx
  - apps/web/src/components/drawer.tsx
  - apps/web/src/components/ingredients-view.tsx (mẫu nút "Add" + form mở theo yêu cầu)
  - apps/web/src/routes/_staff.profile.tsx
  - apps/web/src/routes/_staff.tsx
  - apps/web/src/routes/_staff.a1.tsx
  - apps/web/src/routes/_staff.m9.tsx
  - apps/web/src/lib/account-rules.ts
  - apps/web/src/lib/staff.ts
  - apps/web/src/lib/admin.ts
  - apps/server/src/api/routes.ts (nhóm auth, /admin/accounts, /me/*)
  - packages/core/src/staff-access/index.ts
  - packages/core/src/staff-access/admin.ts
  - packages/db/src/schema/staff-access.ts
  - packages/db/drizzle/0007_user_permissions.sql
  - packages/contracts/src/schemas.ts (Me, StaffAccountView, CreateAccountBody, PatchAccountBody, ChangePasswordBody)
  - packages/contracts/src/roles.ts (X_ROLES, ánh xạ permission)
- **Skimmed only**:
  - apps/web/src/components/menu-admin-view.tsx, tables-admin-view.tsx (mẫu nút Add)
  - apps/web/src/components/avatar.tsx, permissions-matrix-view.tsx
  - apps/server/src/api/pipeline.ts, menu-routes.ts, admin-log.ts, rate-limit.ts
  - packages/core/src/staff-access/avatar.ts, login-limiter.ts, permissions.ts, sessions.ts
  - packages/ui/src (ngoài tập `paths` của snapshot: Field, Card, Button, Input, Banner)
  - Test: apps/server/test/{user-management-routes,admin-routes}.test.ts, apps/web/test/{a1,user-management}.test.tsx, packages/core/test/staff-access-admin.test.ts, packages/contracts/test (chỉ grep các điểm chạm mật khẩu/đặt lại)
- **Left out**: node_modules, apps/web/dist, data/, backups/, logs/, `.claude/`, `aidlc/` (ngoài codekb và đầu ra); các bounded context không liên quan (checkout, ordering, kitchen-workflow, recommendations, ai-assistant, floor-plan).

### Packages Found
- apps/server — app — TypeScript (Bun, Elysia) — vỏ HTTP, pipeline, SSE
- apps/web — app — TypeScript (React 19, TanStack Start) — giao diện khách và nhân viên
- packages/contracts — lib — TypeScript (TypeBox) — schema, `X_ROLES`, hằng số
- packages/core — lib — TypeScript — logic miền (staff-access, menu-catalog...)
- packages/db — lib — TypeScript (Drizzle, SQLite) — schema và migration 0000-0007
- packages/ui — lib — TypeScript — Button, Card, Field, Input, Banner (ngoài tập paths)

### Build System
- **Type**: Bun workspaces + Turborepo; Vite cho web; drizzle-kit cho migration
- **Config Files**: package.json, turbo.json, biome.json, tsconfig.base.json, packages/db/drizzle.config.ts
- **Build Dependencies**: web -> contracts, ui; server -> core, db, contracts; core -> contracts, db

### APIs Discovered
- REST `/api` — apps/server/src/api/routes.ts — nhóm liên quan: `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`, `GET|POST /admin/accounts`, `PATCH /admin/accounts/{id}`, `PUT /me/password`, `PUT|DELETE /me/avatar`, `GET|PUT /admin/permissions`

### Frameworks & Libraries
- Elysia 1.4.32, drizzle-orm 0.45.4, @sinclair/typebox 0.34.52 — server/schema
- React 19.3.1, TanStack Router 1.171.0, @tanstack/react-table 8.21.3, vaul ^1.1.2, lucide-react 1.89.0 — web
- `Bun.password` argon2id — băm mật khẩu

### Test Coverage
- **Test Directories**: apps/server/test (+ e2e), apps/web/test, packages/{contracts,core,db}/test
- **Test Frameworks**: `bun test`; web dùng `renderToStaticMarkup` + `data-testid`
- **Coverage Config**: absent (chủ ý của team)

### Code Quality Indicators
- **Linting**: Biome (biome.json), `tsc --noEmit` strict; cổng cục bộ `bun run verify`
- **CI/CD**: không có
- **Documentation**: comment đầu tệp gắn mã BR/AC/FR; docs/ ở gốc repo

### Technical Debt Signals
- Cột `user.email` (unique, nullable) đã có từ migration 0007 nhưng không tầng nào đọc/ghi: `createAccount` đặt `email: null` (packages/core/src/staff-access/admin.ts), `Me` và `StaffAccountView` không có email.
- Quy tắc `canManage` cho `{kind:"password"}` vẫn cho SA/M đặt lại mật khẩu người khác (admin.ts); web phản chiếu bằng `rowActions.resetPassword: true` (account-rules.ts) và cột icon "reset password" + hàng mở rộng (accounts-view.tsx).
- Form "Add account" luôn hiện đầu trang (accounts-view.tsx), khác M4/M6 (nút "Add ..." mở form theo yêu cầu).
- Chuỗi giao diện tiếng Anh cứng, không i18n.
- Cây làm việc có thay đổi chưa commit (50 tệp) đã hiện thực user-management (bảng `user`, permissions, profile): codekb cũ ở commit d201fe6 lạc hậu so với mã trên đĩa.

## Handoff Summary
- **Intent-relevant finding**:
  - Bảng `user` ĐÃ CÓ `email text UNIQUE` nullable (packages/db/src/schema/staff-access.ts, migration 0007, chỉ mục `user_email_unique`), cùng `user_identity (provider, subject)` cho SSO; KHÔNG cần migration để có cột email, nhưng chưa có `email_verified`, `phone`... (migration kế tiếp là 0008 nếu thêm cột).
  - Đổi mật khẩu của chính mình ĐÃ CÓ: `PUT /me/password` (routes.ts ~648), `ChangePasswordBodySchema {currentPassword, newPassword>=8}`, `StaffAccess.prepareChangePassword/applyChangePassword` (kiểm mật khẩu hiện tại, limiter 5 lần/phút, thu hồi các phiên khác). Web: `profile-view.tsx` + `_staff.profile.tsx` (`adminApi.changePassword`).
  - Admin đặt lại mật khẩu người khác nằm ở `PATCH /admin/accounts/{id}` với thân `{newPassword}` (`PatchAccountBodySchema` union), `canManage` change `kind: "password"`, `patchAccount` ghi hash + `revokeSessions` + `AccountAccessChanged`; log `account.password-reset`. Web: `AccountsView` (cột Actions icon reset + `renderExpandedRow` "New password"/"Save password"), `AccountsScreen` (`resetting`, `resetValue`, `onReset`), `rowActions.resetPassword`. Test chạm: admin-routes.test.ts:166-179, staff-access-admin.test.ts:237-246 và 349-354, contracts.test.ts:56-64, a1.test.tsx:61-125. Script CLI `scripts/reset-password.ts` (BR2.3, `bun run reset-password`) là đường khôi phục ngoài băng tần, nên cân nhắc giữ.
  - Trang Profile hiện tại (`profile-view.tsx`, 128 dòng): `main.max-w-xl` một cột; thẻ "Your account" (Avatar 72 px, tên, vai trò, input file avatar, nút Remove picture) và thẻ "Change password" (3 ô mật khẩu). Không email, không username, không trạng thái, không chỉnh display name. Dữ liệu từ `Me {staffAccountId, displayName, role, home, avatarSource, avatarUrl, permissions}` (không có username/email). Không có route sửa hồ sơ (`PUT /me/profile`) và `X_ROLES` không có hàng cho nó.
  - Màn Accounts nằm ở hai chỗ: A1 (`_staff.a1.tsx`, 4 dòng, `AccountsScreen`) và tab "Users" của M9 (`AccountsScreen embedded`); form thêm tài khoản (username, display name, role, password) luôn hiển thị trong `Card` trước bảng (accounts-view.tsx).
  - Mẫu nút Add ở màn admin khác: `ingredients-view.tsx` (cờ `formOpen`; chưa mở thì chỉ hiện `Button className="ml-auto" data-testid="m6-add"` "Add ingredient"; mở thì `Card > form` với h2 "Add ingredient"/"Edit ingredient" và Save/Cancel, đóng sau lưu/Cancel); `menu-admin-view.tsx` (`categoryFormOpen`, `m4-add-category`, `m4-add-dish`). Đều là form nội tuyến trong trang, KHÔNG phải Drawer (Drawer `vaul` ở components/drawer.tsx chỉ dùng cho ảnh, kéo từ dưới lên).
  - Tạo tài khoản: `CreateAccountBodySchema {username, displayName, role, password>=8}`; core kiểm `USERNAME_PATTERN`; `StaffAccountView` không có email nên bảng không hiện được email. Với SSO, `username` và `passwordHash` đã nullable ở DB nhưng contract tạo vẫn bắt buộc mật khẩu.
- **Risks / follow-up**:
  - Bỏ "admin đổi mật khẩu người khác" đụng: contracts (`PatchAccountBodySchema` nhánh `newPassword`), core (`Change.kind "password"`, nhánh trong `patchAccount`, bảng test `staff-access-admin.test.ts` dòng 237-246), route PATCH (`prepare: hashPrepared`), web (`rowActions`, `AccountsView`, `AccountsScreen`, `a1.test.tsx`, `admin-routes.test.ts`, `contracts.test.ts`, e2e `admin.test.ts`). Nếu admin tạo tài khoản mới mà không đặt mật khẩu thì cần quyết định cách người dùng đặt mật khẩu đầu tiên (email + token là backlog): các lựa chọn là giữ mật khẩu tạm khi tạo, hoặc SSO-only không mật khẩu.
  - Email unique, nullable: chuẩn hoá (trim, lower-case) và kiểm trùng trong giao dịch giống `USERNAME_TAKEN`; ánh xạ lỗi mới vào `fieldErrors`. Khớp tài khoản SSO theo email đòi email đã xác minh (backlog), nên không tự liên kết trước khi có xác minh.
  - `Me` không có email/username: thêm trường vào `MeSchema` đụng test hợp đồng và `meOf` (core/staff-access/index.ts).
  - Không i18n, chuỗi tiếng Anh cứng; khoá test bằng `data-testid`; web chỉ test markup tĩnh; Drawer/Portal có tiền lệ lỗi nổi bọt submit (xem codekb).
  - Cây làm việc hiện có thay đổi chưa commit ở nhiều tệp trong phạm vi (git status): mọi kết quả trên đọc từ đĩa, không từ commit d201fe6.
