# Cross-Unit Traceability

Kết quả: **PASS**. 28 mã yêu cầu (22 FR con và 6 NFR) đều có phần cài đặt hoặc test; không có mã nào chưa được phủ và không có mã nào bàn giao cho Unit khác.

| ID | Nơi xây dựng |
|---|---|
| FR1.1, FR1.2 | `packages/contracts/src/roles.ts` |
| FR1.3 | `packages/core/src/staff-access/permissions.ts` |
| FR1.4 | `apps/server/src/api/pipeline.ts` |
| FR1.5, FR3.3, FR3.4, NFR5 | `packages/core/test/user-permissions.test.ts` |
| FR2.1 | `apps/web/src/components/accounts-screen.tsx` |
| FR2.2 | `apps/web/src/components/permissions-matrix-view.tsx` |
| FR2.3, NFR4 | `packages/db/test/user-migration.test.ts` |
| FR3.1 | `apps/web/src/components/profile-view.tsx` |
| FR3.2, FR4.4, NFR2 | `apps/server/test/user-management-routes.test.ts` |
| FR4.1, NFR3 | `packages/core/src/uploads/files.ts` |
| FR4.2 | `packages/contracts/src/avatar.ts` |
| FR4.3 | `packages/core/src/staff-access/avatar.ts` |
| FR5.1, NFR6 | `apps/web/src/components/user-menu.tsx` |
| FR5.2, NFR1 | `packages/core/src/staff-access/index.ts` |
| FR6.1, FR6.2 | `packages/db/src/schema/staff-access.ts` |
| FR6.3 | `packages/db/src/schema/table-sessions.ts` |
| FR6.4 | `packages/db/drizzle/0007_user_permissions.sql` |

Các kiểm tra giao diện chạy bằng `renderToStaticMarkup` trong Node, không phải trình duyệt thật.
