# Unit Test Instructions

## Framework

`bun test` (đã cấu hình; `bunfig.toml` preload `test/setup.ts`). Test web dùng `renderToStaticMarkup`; test server dựng app thật với DB tạm.

## Chạy test của công việc này (chạy từ thư mục gốc workspace)

```bash
bun test packages/db/test/user-migration.test.ts
bun test packages/core/test/user-permissions.test.ts
bun test apps/server/test/user-management-routes.test.ts apps/server/test/kitchen-access.test.ts apps/server/test/admin-routes.test.ts apps/server/test/realtime-revoke.test.ts
bun test apps/web/test/user-management.test.tsx apps/web/test/a1.test.tsx apps/web/test/kitchen-access-view.test.tsx
```

Kiểm tra trước commit (lệnh local của team): `bun run lint && bun run typecheck && bun test packages/contracts/test packages/core/test packages/db/test packages/ui/test apps/server/test apps/web/test scripts/test`.

## Chiến lược (Minimal)

Một test cho mỗi yêu cầu chính, ít nhất một test happy-path cho mỗi thành phần, khoảng 15 test mới; bộ test hiện có phải xanh.

## Mức phủ

Không đặt sàn phủ (quyết định của team, `team.md`).

## Mock và dữ liệu

Không mock DB: dùng SQLite tạm từ `apps/server/test/helpers.ts`. Mật khẩu và người dùng chỉ là dữ liệu thử. Không có khoá API thật; `test/setup.ts` đã xoá khoá AI/Pixabay.
