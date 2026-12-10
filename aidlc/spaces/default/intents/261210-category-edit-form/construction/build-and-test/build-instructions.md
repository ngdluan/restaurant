# Build Instructions

## Cài đặt thư viện

Chạy từ thư mục gốc workspace (Bun workspaces, `packageManager: bun@1.4.4`):

```
bun install
```

## Môi trường

- Biến môi trường đọc từ `.env` (không commit giá trị thật; chỉ `.env.example` được commit). Khoá API (Pixabay, DeepSeek, Google AI Studio) lấy từ `.env`, không ghi cứng vào mã.
- Không cần dịch vụ cục bộ nào khác để build giao diện web hoặc chạy test.

## Lệnh build

Build giao diện web (không đụng tới cơ sở dữ liệu):

```
bun run build:web
```

Lưu ý: `bun run build` chạy thêm `bun scripts/db-migrate.ts`. Theo thực hành của nhóm, phải sao lưu file SQLite trước khi chạy migration, nên stage này chỉ dùng `build:web` vì thay đổi không đụng tới schema.

## Kiểm tra build

- Cổng kiểm tra local (nhóm): `bun run lint`, `bun run typecheck`, `bun run test`, và `bun run build:web` đều phải thành công.
- Quét bí mật: `bun scripts/scan-secrets.ts` in `scan-secrets: ok`.

## Xử lý sự cố thường gặp

- Biome in một ghi chú `DEPRECATED` về trường `recommended` trong `biome.json`: đây là thông báo thông tin có từ trước, không làm lint thất bại.
- Typecheck dùng bộ nhớ đệm của turbo (`cache hit`): chạy lại với `--force` nếu nghi ngờ kết quả cũ.
