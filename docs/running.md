# Chạy ứng dụng: chế độ dev và production

## Chế độ dev (hot reload)

```bash
bun run dev
```

- Chạy hai tiến trình: API server (`bun --watch`, tự khởi động lại khi sửa file server) và web (`vite dev`, HMR).
- Web: http://localhost:5173 (cổng cố định, bị từ chối nếu đã bận). API: http://localhost:3000 (hoặc `PORT` trong `.env`).
- Origin của vite được tự thêm vào `ALLOWED_ORIGINS` chỉ cho tiến trình server do lệnh này chạy.
- Ctrl+C dừng cả hai; nếu một tiến trình thoát thì tiến trình còn lại cũng bị dừng.
- Từ chối chạy nếu đã có server trên cổng API.

## Chế độ production

```bash
bun run build   # sao lưu + migrate SQLite, rồi build web
bun run start   # chạy server (đọc .env), phục vụ web đã build
```

- `build` chạy `scripts/db-migrate.ts` trước; migrate lỗi thì web không được build.
- Lưu ý: build lúc server đang chạy sẽ bị từ chối (migrate không chạy khi server còn chạy). Hãy dừng server trước.
- Chỉ muốn build web mà không đụng database: `bun run build:web` (lệnh `verify` dùng lệnh này).
- `bun run demo` vẫn là cách chạy demo đầy đủ (migrate, tunnel, health check).
