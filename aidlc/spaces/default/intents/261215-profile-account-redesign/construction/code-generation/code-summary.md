# Tóm tắt Code Generation — profile-account-redesign

## Tệp tạo mới
- `packages/core/src/staff-access/email.ts` (chuẩn hoá, kiểm tra email, kiểm tra trùng, kiểm tra tên hiển thị)
- `apps/server/test/profile-routes.test.ts`
- `apps/web/test/profile-view.test.tsx`

## Tệp sửa (mã nguồn)
`packages/contracts/src/{schemas,errors,roles}.ts`, `packages/core/src/staff-access/{admin,index}.ts`, `apps/server/src/api/routes.ts`, `apps/web/src/lib/{admin,account-rules}.ts`, `apps/web/src/components/{accounts-view,accounts-screen,profile-view}.tsx`, `apps/web/src/routes/_staff.profile.tsx`.

## Tệp sửa (test)
`packages/contracts/test/{contracts,user-permissions-contracts}.test.ts`, `packages/core/test/staff-access-admin.test.ts`, `apps/server/test/{admin-routes,admin-log,realtime-revoke}.test.ts`, `apps/server/test/e2e/admin.test.ts`, `apps/web/test/{a1,user-management}.test.tsx`.

## Quyết định chính
- `Me` thêm `username`, `email`; `StaffAccountView` thêm `email`; `CreateAccountBody` bắt buộc `email`. Định dạng và độ trùng được kiểm trong core, trả `INVALID_EMAIL` (400) và `EMAIL_TAKEN` (409) ở trường email.
- `PATCH /admin/accounts/{id}` không còn nhánh `newPassword` (gửi vào thì 400); thay bằng sửa tên hiển thị và email, ghi nhật ký `account.profile-updated` chỉ kèm tên trường.
- Thêm `PUT /me/profile` chỉ tác động lên chính người gọi (lấy từ phiên); body chứa id bị từ chối.
- Màn Accounts: chỉ có nút "Add account"; bấm mới mở form nội tuyến (Save/Cancel, đóng sau lưu); thêm cột Email; sửa nhanh tên/email trên dòng (không có trên dòng của chính mình); bỏ hẳn đặt lại mật khẩu. Dùng chung cho A1 và tab Users của M9.
- Trang Profile: thẻ đầu (ảnh, tên, vai trò, `@username`, email), thẻ "Profile details" và thẻ "Security" (đổi mật khẩu); lưu xong làm tươi menu người dùng.
- Không thêm migration; `scripts/reset-password.ts` giữ nguyên.

## Kiểm thử
- Baseline trước khi sửa: 43 pass, 0 fail (5 tệp chạm tới).
- Cuối: `bun test` 1236 pass, 0 fail (161 tệp). `bun run verify` xanh (Biome, `tsc --noEmit` cả 6 gói, test, build web, scan-secrets).
- Test cũ về đặt lại mật khẩu được đổi để khẳng định hành vi mới, không xoá test nào.
- Test mới: hợp đồng, miền (tự sửa, admin sửa, tạo có email), route (8 test), giao diện (5 test Profile, các ca Add/form/cột email/dòng sửa).

## Viết nhưng không chạy trong bước này
- Không chạy thử trên trình duyệt hay thao tác tay: test giao diện chỉ kiểm markup tĩnh như bộ test hiện có. Layout `/profile`, `/a1` và tab Users của M9 (kể cả màn hình điện thoại) chưa được xem bằng mắt.
- `scripts/reset-password.ts` không chạy (không bị sửa, hàm lõi không đổi).

## Sai khác so với kế hoạch
- Không có sai khác về phạm vi. Ghi chú: `lib/staff.ts` không cần sửa.

## Lưu ý
- Tài khoản cũ có `email = null` hiện "-" ở bảng và "No email yet" ở Profile; lần sửa tiếp theo phải nhập email hợp lệ.
- Giới hạn tên hiển thị không đồng nhất: schema cho 80 ký tự nhưng core cho 1-60 như trước (không đổi); ô nhập ở Profile giới hạn 60.
- Admin sửa được tên/email của chủ sở hữu (owner) trong phạm vi quyền hiện có.
