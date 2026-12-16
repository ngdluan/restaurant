# Build Instructions: admin-page-layout

## Cài đặt

- `bun install` (đã cài; không thêm thư viện mới cho thay đổi này).

## Môi trường

- Không cần biến môi trường mới. Khóa API và bí mật đọc từ `.env`, không commit giá trị thật.

## Lệnh build và kiểm tra (chạy từ gốc repo)

```
bun run lint
bun run typecheck
bun test apps/web/test
bun run build:web
```

## Kiểm tra build

- `bun run build:web` kết thúc bằng "built" cho `@app/web`, không lỗi.

## Xử lý sự cố

- Lỗi Biome về định dạng: `bun run format` rồi chạy lại lint. Thông báo "Migrate the configuration with `biome migrate`" chỉ là info có từ trước, không chặn.
- `tsc` báo thiếu prop `formOpen`/`onAdd` ở `TablesAdminView`: view mới yêu cầu hai prop này.
