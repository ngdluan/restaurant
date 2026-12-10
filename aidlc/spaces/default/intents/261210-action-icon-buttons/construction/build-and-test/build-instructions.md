# Build Instructions

## Dependencies

- `bun install` ở thư mục gốc. Thay đổi lần này: `packages/ui/package.json` thêm `lucide-react` 1.89.0 (cùng phiên bản với `apps/web`); `bun.lock` đã cập nhật.

## Môi trường

- Không cần biến môi trường mới. File `.env` có sẵn của người làm giữ nguyên.
- Không chạy migration cho thay đổi này, nên `bun run build` (có `db-migrate`) không cần thiết; dùng `bun run build:web`.

## Lệnh build và kiểm tra (từ thư mục gốc)

```
bun run lint
bun run typecheck
bun run test
bun run build:web
```

(`bun run verify` chạy cả bốn lệnh trên cộng thêm `bun scripts/scan-secrets.ts`.)

## Kiểm chứng build

- `bun run build:web` kết thúc bằng `✓ built` và tạo `apps/web/dist`.
- Không có lỗi import `lucide-react` trong `packages/ui`.

## Xử lý sự cố thường gặp

- Lỗi không tìm thấy `lucide-react` trong `packages/ui`: chạy lại `bun install` ở thư mục gốc.
- Biome in thông báo về trường `recommended` trong `biome.json`: đây là cảnh báo cũ, không phải lỗi.
