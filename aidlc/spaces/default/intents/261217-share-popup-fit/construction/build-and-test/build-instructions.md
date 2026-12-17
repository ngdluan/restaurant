# Build Instructions — share-popup-fit

## Cài đặt và môi trường

- `bun install` (đã cài sẵn trên máy làm việc).
- Biến môi trường đọc từ `.env`; thay đổi này không cần khoá nào thêm.

## Lệnh build

- Build web: `bun run build:web`.
- Kiểm tra cục bộ theo quy ước nhóm: `bun run lint`, `bun run typecheck`, `bun run test`, `bun scripts/scan-secrets.ts`. Chạy riêng từng lệnh vì `bun run verify` còn chạy migration DB.

## Kiểm tra build

- `bun run build:web` kết thúc thành công.
- `bun run typecheck` báo 6 package đều qua.

## Sự cố thường gặp

- Class `supports-[height:100dvh]:...` không có trong CSS sau build: chạy lại `bun run build:web`; Tailwind 4 quét `packages/ui/src` qua cấu hình nguồn của web.
- Cảnh báo Biome về `recommended`/`preset` trong `biome.json` là thông báo có sẵn, không phải lỗi.
