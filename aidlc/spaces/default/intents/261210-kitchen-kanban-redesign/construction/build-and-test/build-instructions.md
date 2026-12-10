# Build Instructions — Kitchen Kanban redesign

## Prerequisites
- Bun 1.4.4 (`packageManager` trong `package.json`).
- File `.env` của người làm (không commit giá trị thật); mẫu ở `.env.example`.

## Cài đặt thư viện
```
bun install
```

## Cơ sở dữ liệu
- Migration mới: `packages/db/drizzle/0004_friendly_vermin.sql` (bảng `kitchen_board_access`).
- Trước khi chạy migration trên DB dev: sao lưu file SQLite (`data/app.db`), rồi `bun run db:migrate`.
- Quay lui: khôi phục bản sao SQLite và checkout commit trước của nhánh `claude`.

## Kiểm tra và build
```
bun run lint
bun run typecheck
bun run build
```

## Chạy test
Toàn bộ suite, bỏ qua `.env` của máy để môi trường test đúng như preload (`test/setup.ts`) mong đợi:
```
bun test --no-env-file packages/contracts/test packages/core/test packages/db/test packages/ui/test apps/server/test apps/web/test scripts/test
```
Lệnh `bun run test` chạy cùng bộ test nhưng để Bun nạp `.env`; trên máy có `SEED_STAFF_PASSWORD` trong `.env` thì `packages/core/test/smoke.test.ts` fail (xem `test-results.md`).

## Xác minh build
`bun run build` kết thúc "built", không lỗi; `dist/` đã bị gitignore.

## Sự cố thường gặp
- `routeTree.gen.ts` lỗi thời sau khi thêm route: chạy lại `bun --bun vite build` trong `apps/web`.
- Biome báo `biome.json:19 DEPRECATED`: thông báo có từ trước, không ảnh hưởng.
