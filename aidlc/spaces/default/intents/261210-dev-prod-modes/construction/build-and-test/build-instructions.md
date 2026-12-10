# Hướng dẫn build

## Cài thư viện

```bash
bun install
```

## Môi trường

- Sao chép `.env.example` thành `.env` và điền giá trị (không commit `.env`).
- SQLite nằm ở `DATABASE_PATH` (mặc định `data/app.db`).

## Lệnh build

- Chế độ production: `bun run build`. Lệnh này chạy `bun scripts/db-migrate.ts` (sao lưu SQLite khi có migration chờ áp), rồi `turbo run build` để tạo `apps/web/dist`. Phải dừng server trước, vì `db:migrate` từ chối chạy khi server đang chạy.
- Chỉ build web, không đụng DB (dùng khi kiểm tra và trong `verify`): `bun run build:web`.

## Kiểm tra build

- `apps/web/dist/server/server.js` và `apps/web/dist/client/` tồn tại.
- `bun run start` lên được và `/health` trả 200.

## Xử lý sự cố

- "the server is still running on PORT": dừng server (Ctrl+C) rồi chạy lại `bun run build`.
- Migration lỗi: build dừng với mã thoát 1 và không build web; đọc thông báo, sửa, chạy lại. Bản sao lưu nằm ở `backups/`.
- Cổng 5173 bận khi `bun run dev`: dev dùng `--strictPort`, hãy giải phóng cổng 5173.
