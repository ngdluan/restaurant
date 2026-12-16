# Build Instructions

## Cài đặt phụ thuộc

```bash
bun install
```

## Môi trường

Đọc khoá và bí mật từ `.env` (chỉ `.env.example` được commit). Test dùng giá trị giả từ `test/setup.ts`.

## Build và kiểm tra

```bash
bun run lint
bun run typecheck
bun run build:web
bun scripts/scan-secrets.ts
```

Không chạy `bun run build` khi chưa sao lưu: lệnh đó gọi `scripts/db-migrate.ts` và áp migration 0007 lên file SQLite thật.

## Migration 0007 trên máy demo

1. Sao lưu `data/app.db` (theo thực hành của team).
2. Chạy `bun run db:migrate`.
3. Quay lui: khôi phục bản sao lưu và checkout commit trước của nhánh `claude`.

## Xử lý sự cố

- `db:generate` cần terminal tương tác khi đổi tên bảng; migration 0007 đã được viết tay, không sinh lại.
- Lỗi route `/profile` thiếu trong `routeTree.gen.ts`: chạy `bun run build:web` để sinh lại.
