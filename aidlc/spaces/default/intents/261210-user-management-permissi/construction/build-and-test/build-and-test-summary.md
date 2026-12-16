# Build and Test Summary

## Trạng thái

- Build: thành công (`build:web`). Test: 1219 pass, 0 fail. Lint, typecheck, scan bí mật: xanh.
- Chiến lược Minimal: không sinh tệp hướng dẫn integration, performance hay security.

## Test type inventory

Unit và integration (server dựng app thật với DB tạm) cho DB, contracts, core, API, giao diện.

## Coverage expectations

Không đặt sàn phủ (team.md).

## Target Verification Matrix

| Target ID | Source | Expected | Actual | Evidence | Owning Stage | Verdict |
|---|---|---|---|---|---|---|
| NFR1 | requirements.md NFR1 | Đổi mật khẩu dùng argon2id, thông báo chung, có giới hạn thử | Có test sai mật khẩu hiện tại bị từ chối | `packages/core/test/user-permissions.test.ts`, bộ test xanh | build-and-test | Met |
| NFR2 | requirements.md NFR2 | Thay đổi permission có hiệu lực ở request kế tiếp | Test route đổi ma trận rồi 403/200 ngay | `apps/server/test/user-management-routes.test.ts` | build-and-test | Met |
| NFR3 | requirements.md NFR3 | Upload avatar đúng đuôi, tên do server sinh | Prefix `avatar-` được nhận, test upload hiện có xanh | `packages/core/src/uploads/files.ts`, `apps/server/test/uploads.test.ts` | build-and-test | Met |
| NFR4 | requirements.md NFR4 | Migration 0007 không mất dữ liệu, đăng nhập cũ còn dùng được | 3 test migration xanh trên DB tạm có dữ liệu cũ | `packages/db/test/user-migration.test.ts` | build-and-test | Met |
| NFR5 | requirements.md NFR5 | Lệnh kiểm tra local xanh | lint + typecheck + test xanh | Mục kết quả trong `test-results.md` | build-and-test | Met |
| NFR6 | requirements.md NFR6 | Định danh và chuỗi giao diện bằng tiếng Anh | Chuỗi mới (Profile, Users, Log out) bằng tiếng Anh | `apps/web/src/components/user-menu.tsx`, `profile-view.tsx` | build-and-test | Met |
| CI | Testing Contract | CI trước khi merge | N/A: kế hoạch không chạy CI Pipeline, team không có CI | `team.md` | build-and-test | N/A |

## Readiness

- Build-ready: có. Test-ready: có.
- Deployment-ready: cần sao lưu `data/app.db` rồi chạy `bun run db:migrate` thủ công.

## Tồn đọng

- Giao diện chưa kiểm trong trình duyệt thật.
- `assertAdmin` và `canManage` ở core chưa theo permission (xem `code-summary.md`).
- Nguyên nhân `data/app.db` có thời điểm sửa trùng giờ chạy test chưa xác định.
