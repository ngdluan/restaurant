# Hướng dẫn build — profile-account-redesign

Chạy từ thư mục gốc dự án.

## Cài thư viện
`bun install` (đã cài; `bun.lock` giữ nguyên).

## Môi trường
Đọc khoá và cấu hình từ `.env` (không commit giá trị thật; chỉ `.env.example` nằm trong git). Thay đổi này không thêm biến môi trường mới và không có migration (cột `user.email` đã có từ migration 0007).

## Lệnh build và kiểm tra
Cổng kiểm tra cục bộ của nhóm (phải xanh trước mỗi commit vào `claude`):

```
bun run verify
```

Gồm theo thứ tự: `bun run lint` (Biome), `bun run typecheck` (`tsc --noEmit` mọi gói qua Turbo), `bun run test` (toàn bộ `bun test`), `bun run build:web` (build giao diện), `bun scripts/scan-secrets.ts`.

Không dùng `bun run build` để kiểm tra vì nó chạy `bun scripts/db-migrate.ts` trên cơ sở dữ liệu thật; theo thực hành triển khai của nhóm, phải sao lưu file SQLite trước khi chạy migration.

## Xác nhận build
Lệnh thoát với mã 0 và in `scan-secrets: ok`. Gói web build ra `apps/web/dist`.

## Sự cố thường gặp
- `Biome` in một thông báo rằng trường `recommended` trong `biome.json` đã lỗi thời: có từ trước, không làm lệnh thất bại.
- Test chạm tới `data/app.db`: chạy test hoặc build có thể làm thay đổi `data/app.db` (cùng `-shm`, `-wal`) và `apps/web/.turbo/turbo-build.log`. Đây là các tệp cục bộ không có bản commit; sao lưu `data/app.db` trước nếu cần giữ dữ liệu.
