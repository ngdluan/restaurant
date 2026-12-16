# Truy vết yêu cầu — Build and Test

**Kết quả: ĐẠT.** Không có mã yêu cầu nào chưa được phủ (`uncovered: []`, `handed_off` trống).

Nguồn: `aidlc engine sensor-traceability --stage build-and-test`. Công việc không chia Unit (express), nên mọi dòng thuộc Code Generation cấp stage.

| ID | Trạng thái | Đích (tệp xây hoặc kiểm chứng) |
|---|---|---|
| FR1.1 | Phủ | `apps/web/src/components/profile-view.tsx` |
| FR1.2 | Phủ | `apps/server/test/profile-routes.test.ts` |
| FR1.3 | Phủ | `apps/web/src/components/profile-view.tsx` |
| FR1.4 | Phủ | `apps/web/src/components/profile-view.tsx` |
| FR1.5 | Phủ | `apps/web/test/profile-view.test.tsx` |
| FR1.6 | Phủ | `apps/server/test/profile-routes.test.ts` |
| FR2.1 | Phủ | `apps/web/src/components/accounts-view.tsx` |
| FR2.2 | Phủ | `packages/core/src/staff-access/email.ts` |
| FR2.3 | Phủ | `packages/core/src/staff-access/admin.ts` |
| FR3.1 | Phủ | `apps/web/test/a1.test.tsx` |
| FR3.2 | Phủ | `apps/web/src/components/accounts-screen.tsx` |
| FR3.3 | Phủ | `apps/web/src/components/accounts-view.tsx` |
| FR4.1 | Phủ | `apps/web/test/a1.test.tsx` |
| FR4.2 | Phủ | `apps/server/test/admin-routes.test.ts` |
| FR4.3 | Phủ | `packages/core/src/staff-access/index.ts` |
| FR4.4 | Phủ | `scripts/reset-password.ts` |
| FR5.1 | Phủ | `packages/core/test/staff-access-admin.test.ts` |
| FR5.2 | Phủ | `packages/core/test/staff-access-admin.test.ts` |
| FR5.3 | Phủ | `apps/server/test/admin-log.test.ts` |
| FR6.1 | Phủ | `packages/contracts/test/contracts.test.ts` |
| FR6.2 | Phủ | `packages/contracts/src/schemas.ts` |
| FR6.3 | Phủ | `packages/core/test/staff-access-admin.test.ts` |
| NFR1 | Phủ | `apps/server/test/profile-routes.test.ts` |
| NFR2 | Phủ | `packages/contracts/test/contracts.test.ts` |
| NFR3 | Phủ | `apps/server/test/admin-log.test.ts` |
| NFR4 | Phủ | `apps/web/src/components/profile-view.tsx` |
| NFR5 | Phủ | `apps/web/src/components/accounts-view.tsx` (xem T6: chưa kiểm bằng trình duyệt thật) |
| NFR6 | N/A | Cột `user.email` đã có từ migration 0007; không thêm cột nên không có migration |
| NFR7 | Phủ | `apps/server/test/e2e/admin.test.ts` |

Ghi chú: các test giao diện chạy trong Node bằng markup tĩnh (không phải trình duyệt thật), nên là bằng chứng ở mức tích hợp, không phải bằng chứng đầu-cuối.
