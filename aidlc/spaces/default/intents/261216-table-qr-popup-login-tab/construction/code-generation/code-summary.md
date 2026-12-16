# Code Summary

## Thay đổi chính

| Lớp | Tệp | Nội dung |
|-----|-----|----------|
| DB | `packages/db/src/schema/table-sessions.ts`, `drizzle/0008_*.sql` | Cột `short_code` + chỉ mục duy nhất |
| Core | `packages/core/src/ids.ts`, `table-sessions/index.ts` | Sinh mã ngắn 6 ký tự, tra cứu theo mã ngắn hoặc mã dài |
| API | `apps/server/src/api/routes.ts`, `rate-limit.ts`, `packages/contracts/src/schemas.ts` | Trả `shortCode`; giới hạn 30 lần tra mã ngắn/phút |
| Web | `invite-view.tsx`, `InviteQrDialog.tsx`, `join-store.ts`, `_staff.m1.tsx`, `_guest.c7.tsx` | Popup QR + link + mã ngắn trên màn Tables; bỏ trang M2 |
| Web | `routes/index.tsx` | Trang chủ hai tab "Enter code" / "Staff login" |
| Test | `apps/server/test/short-code.test.ts`, `apps/web/test/home-invite.test.tsx`, 6 test migration | Test mới; sửa giả định "0007 là migration cuối" |

## Kết quả kiểm tra

`bun run lint`, `bun run typecheck`, `bun run test` (1270 test) và quét bí mật đều xanh.
