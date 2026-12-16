# Code Generation Plan — Quản lý người dùng, phân quyền, Profile

## Summary

- Builds: bảng `user` chung + ma trận role–permission, màn Quản lý người dùng thay Kitchen access, màn Profile (đổi mật khẩu, avatar), avatar trên menu trên cùng
- Touches: packages/db (schema + migration 0007), packages/contracts (roles, schemas), packages/core (staff-access, kitchen-workflow, uploads), apps/server (routes, pipeline, uploads), apps/web (_staff layout, accounts/permissions views, profile route)
- Tests: khoảng 15 test `bun test` (một test cho mỗi yêu cầu chính, mỗi lớp một test happy-path), giữ bộ test hiện có xanh
- Adds: 3 phần tử dữ liệu không do yêu cầu nêu tên; see Assumptions

## Assumptions

- Bảng `role_permission` (cột `role`, `permission`, `granted`, `updated_at`, khoá chính `(role, permission)`): yêu cầu FR1.3 cần nơi lưu ma trận; khoá ghép và `updated_at` là cột kỹ thuật đi kèm. Thêm ở Step 3.
- Giữ nguyên tên cột khoá chính `staff_account_id` và các cột khoá ngoại trỏ tới nó: chỉ đổi tên bảng thành `user` để tránh dựng lại `staff_session`, `table_session`. Là lựa chọn của người làm mã (FR6.1 chỉ yêu cầu bảng `user` dùng chung). Thêm ở Step 3.
- Bảng `kitchen_board_access` bị bỏ sau khi dữ liệu được chuyển thành permission `kitchen.operate` trong `role_permission` (FR2.3). Thêm ở Step 3.

## Steps

### Layer 0: Cấu hình

- [x] Step 1: Xác nhận bộ chạy test và lệnh kiểm tra cục bộ. Đọc `package.json` (`bun test <path>`, `bunx biome check`, `bun run typecheck`). Ghi lệnh cụ thể cho từng test file vào `unit-test-instructions.md`. (NFR5)

### Layer 1: Mô hình dữ liệu (FR6.1–FR6.4, FR1.3, FR2.3, FR4.3)

- [x] Step 2: `packages/db/src/schema/staff-access.ts`: đổi bảng `staff_account` thành `user` (xuất `user` và giữ alias `staffAccount`); `username` và `password_hash` cho phép rỗng; thêm cột `email` (text, unique khi có), `avatar_source` (`uploaded` | `provider`, rỗng được), `avatar_url` (text, rỗng được), `updated_at`; enum `role` thêm `Customer` (FR6.1). Thêm bảng `user_identity` (`user_identity_id` PK, `user_id` FK, `provider`, `subject`, `created_at`; unique `(provider, subject)`) (FR6.2). Thêm bảng `role_permission` (xem Assumptions). Thêm cột `user_id` rỗng được vào `guest_device` trong `table-sessions.ts` (FR6.3).
- [x] Step 3: Sinh migration 0007 bằng `bun run db:generate`, rồi chỉnh tay cho an toàn: đổi tên bảng giữ id/mật khẩu băm/trạng thái/`is_owner`, dựng lại bảng cho cột nullable, seed `role_permission` từ mặc định theo `X_ROLES` hiện tại cộng giá trị `kitchen_board_access` thành `kitchen.operate`, rồi bỏ `kitchen_board_access` (FR2.3, FR6.4, NFR4).
- [x] Step 4: Test lớp dữ liệu (`packages/db/test/user-migration.test.ts`): áp migration lên DB tạm có dữ liệu cũ (tài khoản + phiên + hàng `kitchen_board_access` tắt cho Waiter): không mất hàng, đăng nhập hash cũ còn xác minh được, `kitchen.operate` của Waiter = tắt. Chạy test này. (NFR4, FR6.4, FR2.3)

### Layer 2: Contracts và truy cập dữ liệu (FR1.1, FR1.2, FR4.1)

- [x] Step 5: `packages/contracts/src/roles.ts`: thêm danh mục `PERMISSIONS` (ví dụ `kitchen.operate`, `orders.manage`, `menu.manage`, `tables.manage`, `shop.manage`, `users.manage`, `permissions.manage`, `checkout.process`, `availability.toggle`), `DEFAULT_ROLE_PERMISSIONS` suy ra từ `X_ROLES` hiện tại, `OPERATION_PERMISSION` (operation → permission cho các route quản trị/vận hành), role `Customer` và mã `C`. Thêm route mới vào `X_ROLES`: `PUT /me/password`, `PUT /me/avatar`, `DELETE /me/avatar`, `GET /admin/permissions`, `PUT /admin/permissions`; bỏ `GET|PUT /admin/kitchen-access`. `packages/contracts/src/schemas.ts`: `Me` thêm `avatarUrl`, `avatarSource`, `permissions[]`; schema `PermissionMatrix`, `ChangePasswordBody`. Thêm prefix upload `avatar-` vào `UPLOAD_PREFIXES`/`UPLOAD_EXTENSIONS`. (FR1.1, FR1.2, FR4.1, FR5.2)
- [x] Step 6: `packages/core/src/staff-access`: lớp `PermissionStore` (đọc ma trận từ `role_permission`, `allows(role, permission)`, `setMatrix` với ràng buộc SuperAdmin luôn giữ `users.manage` và `permissions.manage`) (FR1.3, FR1.5). Kiểm tra bằng test sau Step 7.

### Layer 3: Nghiệp vụ (FR1, FR3, FR4)

- [x] Step 7: Core `StaffAccess`: `authenticate` đọc từ bảng `user`, xử lý tài khoản không có `password_hash` (không đăng nhập bằng mật khẩu); `me()` trả avatar và permissions; `changePassword(actor, current, next)` kiểm tra mật khẩu hiện tại (thông báo chung khi sai), băm argon2id, thu hồi mọi phiên khác trừ phiên hiện tại, có `LoginLimiter` cho lần thử sai (FR3.2–FR3.4, NFR1); `setAvatar` / `clearAvatar` (đặt `avatar_source=uploaded`, xoá file cũ) (FR4.3, FR4.4). Thay `kitchen-workflow.getBoardAccess/assertCanOperate/setBoardAccess` bằng `PermissionStore.allows(role, "kitchen.operate")`. Hàm `avatarInitials(displayName)` và màu nền ổn định (đặt trong `packages/contracts` để web dùng chung) (FR4.2).
- [x] Step 8: Test nghiệp vụ (`packages/core/test/user-permissions.test.ts`): (a) bật/tắt permission có hiệu lực ngay (FR1.3, NFR2); (b) SuperAdmin không thể tự gỡ `users.manage` (FR1.5); (c) đổi mật khẩu đúng thu hồi phiên khác, giữ phiên hiện tại (FR3.3); (d) sai mật khẩu hiện tại bị từ chối (FR3.2); (e) tài khoản không có mật khẩu không đăng nhập được (FR3.4); (f) `avatarInitials` ổn định. Chạy test.

### Layer 4: API (FR1.4, FR2, FR3, FR4, FR5.2)

- [x] Step 9: `apps/server/src/api/pipeline.ts`: `authorize` dùng `OPERATION_PERMISSION` + `PermissionStore` cho route đã ánh xạ, các route còn lại dùng `X_ROLES` như cũ (FR1.4). `apps/server/src/api/routes.ts`: thêm `PUT /me/password` (băm ở `prepare` trước giao dịch, `idempotency: false`), `PUT /me/avatar`, `DELETE /me/avatar`, `GET|PUT /admin/permissions`; `GET /auth/me` trả avatar và permissions; `GET /kitchen/access` đọc từ permission; bỏ `/admin/kitchen-access`. `uploads.ts`: nhận prefix `avatar-` và dọn mồ côi theo `user.avatar_url` (FR4.1).
- [x] Step 10: Test API (`apps/server/test/user-management-routes.test.ts`): ma trận phân quyền đổi → route phản hồi 403/200 ngay; đổi mật khẩu qua HTTP; upload avatar đúng prefix và `GET /auth/me` thấy `avatarUrl`; route cũ `/admin/kitchen-access` không còn. Cập nhật `kitchen-access.test.ts`, `admin-routes.test.ts`, `realtime-revoke.test.ts` theo permission. Chạy test.

### Layer 5: Giao diện (FR2, FR3, FR4.2, FR5)

- [x] Step 11: Web: component `Avatar` (ảnh hoặc chữ cái đầu) + `data-testid`; `_staff.tsx` thay "tên · vai trò" và nút Log out bằng menu avatar (tên + vai trò, liên kết Profile, Log out); bỏ mục "Kitchen access" khỏi `SETUP_NAV`, thêm "Users" (`/m9`) (FR5.1, FR2.2). `apps/web/src/components/kitchen-access-view.tsx` thành `permissions-matrix-view.tsx` và nhúng vào màn Quản lý người dùng cùng `accounts-view.tsx` (tab Users | Permissions) (FR2.1, FR2.2). Route mới `_staff.profile.tsx`: form đổi mật khẩu, tải/xoá avatar bằng upload hiện có (FR3.1, FR3.2, FR4.4). `lib/staff.ts` dùng `permissions` từ `/auth/me` để hiện điều hướng.
- [x] Step 12: Test giao diện (`apps/web/test/user-management.test.tsx`, `renderToStaticMarkup`): menu avatar có Profile và Log out, không còn `staff-user`/nút Log out cũ; avatar chữ cái đầu khi không có ảnh; ma trận quyền hiển thị; form Profile có ô mật khẩu hiện tại/mới. Cập nhật `a1.test.tsx`, `kitchen-access-view.test.tsx`. Chạy test.

### Layer 6: Hoàn thiện

- [x] Step 13: Chạy `bun run lint`, `bun run typecheck`, `bun test` toàn bộ; sửa lỗi. Cập nhật `README`/ghi chú trong `code-summary.md` về migration 0007 và sao lưu SQLite trước khi chạy (NFR4, NFR5, NFR6).

## Truy vết yêu cầu

| Yêu cầu | Steps |
|---|---|
| FR1.1–FR1.5 | 5, 6, 8, 9 |
| FR2.1–FR2.3 | 3, 4, 11 |
| FR3.1–FR3.4 | 7, 8, 11 |
| FR4.1–FR4.4 | 5, 7, 9, 11 |
| FR5.1–FR5.2 | 5, 9, 11 |
| FR6.1–FR6.4 | 2, 3, 4 |
| NFR1–NFR6 | 1, 3, 4, 7, 8, 13 |

## Testing Contract

```json
{
  "version": 1,
  "methodology": "test-after",
  "source": "team",
  "ordering": "Với mỗi lớp có thể kiểm thử, chúng tôi viết phần cài đặt trước, sau đó viết và chạy test của lớp đó trước khi chuyển sang lớp tiếp theo.",
  "scope": "express",
  "test_strategy": "minimal",
  "project_type": "brownfield",
  "applicable_notes": [
    {
      "layer": "org",
      "text": "We treat tests as a first-class deliverable in every Bolt. The specific\nmethodology (TDD, BDD, ATDD, or classic test-after) is affirmed at\npractices-discovery and recorded in `team.md` under this heading with explicit\n`Methodology` and `Ordering` fields; Code Generation resolves those fields\nindependently from coverage, tooling, and scope notes.\n\nWhen no posture has been affirmed, our default per scope is:\n- **Methodology**: test-after\n- **Ordering**: implement each applicable testable layer, then write and run\n  that layer's tests.\n- `mvp`, `enterprise`, `feature`, `infra` add an 80% line-coverage\n  floor and CI execution before merge.\n- `bugfix`, `security-patch` add a targeted regression for the specific\n  bug/vulnerability and require the existing suite to remain green.\n- `express` uses the Minimal strategy: requirement-driven unit tests (one per\n  requirement, with a happy-path floor per component); existing tests remain\n  green.\n- `poc`, `refactor`, `workshop`, `classic` add no extra new-test floor and require the\n  existing suite to remain green.\n\nThe active `Test Strategy` still applies in every scope and determines test\nvolume/types. Scope floors are additive; they never reduce or replace the\nselected strategy.\n\nBuild and Test verifies defined coverage floors and affirmed quality targets;\nthey may not be weakened to make a step pass.\n\nAffirm a stricter posture in `team.md` if the team commits to one."
    },
    {
      "layer": "team",
      "text": "- **Methodology**: test-after\n- **Methodology evidence**: Người làm chọn viết test sau từng lớp (Q4). Phù hợp với bối cảnh một người, dưới 2 tuần, làm theo thứ tự rủi ro trước.\n- **Ordering**: Với mỗi lớp có thể kiểm thử, chúng tôi viết phần cài đặt trước, sau đó viết và chạy test của lớp đó trước khi chuyển sang lớp tiếp theo.\n- Công cụ: `bun test` cho unit và integration test.\n- Mức phủ: chúng tôi **không đặt mức phủ tối thiểu**. Đây là lựa chọn có chủ ý của nhóm, bỏ sàn 80% line coverage mặc định của phạm vi `mvp` (Q5), vì không có CI, chỉ một người làm và thời hạn dưới 2 tuần.\n- Cổng kiểm tra: một lệnh kiểm tra local (lint + type-check + test) phải xanh trước mỗi commit vào `claude`. Lệnh này thay cho \"chạy trên CI trước khi merge\".\n- Ưu tiên test cho quy tắc nghiệp vụ và các tiêu chí thành công: sau checkout, mọi lần đặt món của phiên bị từ chối 100%; SSE mất kết nối rồi nối lại không mất và không nhân đôi đơn.\n- Test Strategy của workflow vẫn áp dụng cho số lượng và loại test."
    }
  ],
  "obligations": {
    "strategy": "minimal",
    "strategy_volume": [
      "One verifiable test per requirement at the narrowest effective level.",
      "At least one happy-path unit test per component.",
      "Unit tests are the default; a bugfix/security scope floor may require an integration or E2E regression when that is the narrowest level that reproduces the defect."
    ],
    "scope_floor": [
      "Keep the existing test suite green.",
      "This scope adds no extra new-test floor beyond the selected test strategy."
    ],
    "combination_rule": "Apply every selected-strategy obligation and every scope-floor obligation; neither replaces the other, and a targeted scope regression may add the narrowest necessary test type beyond the strategy default."
  },
  "plan_profile": {
    "methodology": "test-after",
    "runner_step": "Verify the existing test runner/configuration and record the exact unit-scoped command.",
    "runner_ready_before_first_test": true,
    "testable_layers": [
      "Data model / database behavior",
      "Repository / data access",
      "Business logic",
      "API / endpoint",
      "Frontend behavior"
    ],
    "steps": [
      "Project structure and production configuration skeleton.",
      "Verify the existing test runner/configuration and record the exact unit-scoped command.",
      "Data model / database behavior - implement.",
      "Data model / database behavior - write and run its tests after implementation.",
      "Repository / data access - implement.",
      "Repository / data access - write and run its tests after implementation.",
      "Business logic - implement.",
      "Business logic - write and run its tests after implementation.",
      "API / endpoint - implement.",
      "API / endpoint - write and run its tests after implementation.",
      "Frontend behavior - implement.",
      "Frontend behavior - write and run its tests after implementation.",
      "Environment/build configuration.",
      "Documentation and traceability."
    ]
  },
  "input_sha256": "sha256:d70674a42d32fa2e45de32feb1028a81f95de993ff244f4cd8a0dc0417e56644",
  "contract_sha256": "sha256:8d9ac9c4e6c1052f4960867c6eed39c789c1f98c0920c5f455f337112d5d7b10"
}
```
