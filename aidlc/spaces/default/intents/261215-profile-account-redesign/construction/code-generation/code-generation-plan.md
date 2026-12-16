# Kế hoạch Code Generation — profile-account-redesign

## Summary

- Builds: trang Profile hiện đại có sửa tên/email, form thêm tài khoản có email mở bằng nút "Add account", admin sửa tên/email người khác, và bỏ việc admin đặt lại mật khẩu người khác
- Touches: `packages/contracts` (schemas), `packages/core/src/staff-access`, `apps/server/src/api/routes.ts`, `apps/web` (profile-view, accounts-view, accounts-screen, account-rules, lib/admin, lib/staff) và các test liên quan
- Tests: khoảng 12 test (một test cho mỗi yêu cầu chính, ở mức unit/route), cộng sửa các test cũ kiểm tra việc admin đặt lại mật khẩu

Nguồn: `inception/requirements-analysis/requirements.md` và `codekb/poc-claude/` (bản quét tập trung). Không có Unit riêng (express, zero-Unit). Cột `user.email` đã có (unique, nullable, migration 0007) nên **không cần migration** và không thêm phần tử dữ liệu mới.

## Các bước (test-after, theo từng lớp)

### Bước 1. Xác nhận nền và lệnh test
- [x] 1.1 Chạy bộ test hiện có của các tệp sẽ chạm (baseline) để biết trạng thái trước khi sửa; ghi kết quả vào `code-summary.md`.
- [x] 1.2 Xác nhận lệnh test theo phạm vi, ghi trong `unit-test-instructions.md`. (NFR7)

### Bước 2. Hợp đồng (packages/contracts) — cài đặt
- [x] 2.1 `MeSchema`: thêm `username` và `email` (email có thể null). (FR6.1)
- [x] 2.2 `StaffAccountViewSchema`: thêm `email` (có thể null). (FR6.2, FR3.3)
- [x] 2.3 `CreateAccountBodySchema`: thêm `email` bắt buộc (chuỗi, tối đa 254, dạng email), giữ `additionalProperties:false`. (FR2.1, NFR2)
- [x] 2.4 `PatchAccountBodySchema`: bỏ nhánh `{newPassword}`; thêm nhánh sửa `displayName` và `email`. (FR4.2, FR5.1, FR5.2)
- [x] 2.5 Thêm `UpdateProfileBodySchema` `{displayName, email}` cho `PUT /me/profile`, và dòng tương ứng trong `X_ROLES`. (FR1.2, NFR1)
- [x] 2.6 Thêm mã lỗi `EMAIL_TAKEN` (409) và `INVALID_EMAIL` (400) cùng hằng chuẩn hoá email dùng chung. (FR1.6, FR2.2)
- [x] 2.7 Sửa `packages/contracts/test/contracts.test.ts` (dòng 56-64 liên quan nhánh mật khẩu) và thêm kiểm thử schema mới; chạy. (FR4.2, FR6.1)

### Bước 3. Logic miền (packages/core/src/staff-access) — cài đặt
- [x] 3.1 Hàm chuẩn hoá và kiểm tra email (trim, chữ thường, định dạng, độ dài); bắt lỗi trùng chỉ mục `user_email_unique` thành `EMAIL_TAKEN`. (FR2.2, FR1.6)
- [x] 3.2 `createAccount`: ghi `email` thay vì `null`. (FR2.1)
- [x] 3.3 `meOf` và `listAccounts`/view: trả `username` và `email`. (FR6.1, FR6.2)
- [x] 3.4 Thêm `updateOwnProfile` (tên hiển thị, email) cho chính người dùng; đưa vào cùng giao dịch và phát `AccountAccessChanged` khi cần làm tươi giao diện. (FR1.2)
- [x] 3.5 `patchAccount`: bỏ nhánh đổi mật khẩu và kiểu `Change.kind "password"` trong `canManage`; thêm nhánh sửa tên/email của người khác theo quyền quản lý hiện có, ghi nhật ký `account.profile-updated` không kèm giá trị mật khẩu. (FR4.2, FR5.1, FR5.3, NFR3)
- [x] 3.6 Giữ nguyên `prepareChangePassword`/`applyChangePassword`. (FR4.3)
- [x] 3.7 Sửa `packages/core/test/staff-access-admin.test.ts` (dòng 237-246 và 349-354) và thêm test cho `createAccount` có email, email trùng/sai, tự sửa hồ sơ, admin sửa hồ sơ người khác và admin không đổi được mật khẩu; chạy. (FR2.2, FR4.2, FR5, NFR1)

### Bước 4. API (apps/server/src/api/routes.ts) — cài đặt
- [x] 4.1 `POST /admin/accounts`: nhận `email`; ánh xạ lỗi `EMAIL_TAKEN`/`INVALID_EMAIL` sang `fieldErrors`. (FR2)
- [x] 4.2 `PATCH /admin/accounts/{id}`: bỏ xử lý `newPassword` (không còn băm trước, không `revokeSessions`); thêm xử lý sửa tên/email; yêu cầu có `newPassword` bị từ chối 400 do schema. (FR4.2, FR5)
- [x] 4.3 Thêm `PUT /me/profile` (mọi vai trò trong `X_ROLES`, chỉ tác động lên chính người gọi); `GET /auth/me` trả thêm `username`, `email`. (FR1.2, FR6.1, NFR1)
- [x] 4.4 Sửa `apps/server/test/admin-routes.test.ts` (dòng 166-179) và e2e `apps/server/test/e2e/admin.test.ts` cho khớp; thêm test route cho `PUT /me/profile` (thành công, email trùng, người dùng thường không sửa được hồ sơ người khác) và `POST /admin/accounts` thiếu email; chạy. (FR2.1, FR4.2, FR1.6, NFR1)

### Bước 5. Giao diện (apps/web) — cài đặt
- [x] 5.1 `lib/admin.ts` và `lib/staff.ts`: kiểu và lời gọi API mới (`updateProfile`, thân tạo tài khoản có email, vá tên/email); bỏ lời gọi đặt lại mật khẩu. (FR1.2, FR2, FR4.1, FR5)
- [x] 5.2 `lib/account-rules.ts`: bỏ `rowActions.resetPassword`. (FR4.1)
- [x] 5.3 `accounts-view.tsx` và `accounts-screen.tsx`: chỉ hiện nút "Add account" (`data-testid` theo mẫu `m6-add`), form mở nội tuyến khi bấm, có Save/Cancel, tự đóng sau khi lưu hoặc huỷ; thêm trường email; thêm cột email; bỏ cột/nút đặt lại mật khẩu và hàng mở rộng; thêm sửa tên/email trên dòng theo mẫu của màn nguyên liệu. Áp dụng cho cả A1 và tab Users nhúng trong M9. (FR3, FR2.1, FR4.1, FR5.1)
- [x] 5.4 `profile-view.tsx` và `routes/_staff.profile.tsx`: thiết kế lại theo khối (hồ sơ, ảnh đại diện, bảo mật); hiện username/vai trò chỉ đọc; form sửa tên hiển thị và email có lỗi cạnh trường; giữ ảnh đại diện và đổi mật khẩu; cập nhật `Me` ở menu người dùng sau khi lưu. Dùng `Card`, `Field`, `Input`, `Banner`, `Button`, nhãn đầy đủ, `data-testid` theo quy ước. (FR1, NFR4, NFR5)
- [x] 5.5 Sửa `apps/web/test/a1.test.tsx` (dòng 61-125) cho màn mới; thêm test markup cho Profile mới (có trường email, tên hiển thị, username chỉ đọc) và cho trạng thái "chỉ có nút Add" so với "form mở"; chạy. (FR1.1, FR3.1, FR4.1)

### Bước 6. Cấu hình, tài liệu, kiểm tra
- [x] 6.1 Cập nhật chú thích đầu tệp (mã FR/BR) của các tệp đã sửa; cập nhật `scripts/reset-password.ts` chỉ khi nó dùng kiểu bị đổi (giữ nguyên hành vi). (FR4.4)
- [x] 6.2 Chạy `bun run verify` (Biome, `tsc --noEmit`, `bun test`) và sửa đến khi xanh. (NFR7)
- [x] 6.3 Viết `code-summary.md` và `traceability.json` cho từng FR/NFR. (NFR7)

## Truy vết yêu cầu sang bước

| Yêu cầu | Bước |
|---|---|
| FR1 (Profile) | 2.5, 2.6, 3.4, 4.3, 5.4, 5.5 |
| FR2 (thêm tài khoản có email) | 2.3, 3.1, 3.2, 4.1, 5.3 |
| FR3 (nút Add, form mở theo yêu cầu) | 5.3, 5.5 |
| FR4 (bỏ admin đặt lại mật khẩu) | 2.4, 3.5, 4.2, 5.1, 5.2, 5.3, 6.1 |
| FR5 (admin sửa tên/email) | 2.4, 3.5, 4.2, 5.3 |
| FR6 (email trong dữ liệu trả về) | 2.1, 2.2, 3.3, 4.3 |
| NFR1-NFR3 | 2.3, 2.6, 3.5, 4.4 |
| NFR4-NFR5 | 5.3, 5.4 |
| NFR6 | không cần migration (xem phần đầu) |
| NFR7 | 1.1, 6.2 |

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
