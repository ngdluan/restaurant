# Build Instructions — common-data-table

## Cài đặt
`bun install` từ thư mục gốc (đã thêm `@tanstack/react-table` 8.21.3 vào `apps/web/package.json`; không thêm thư viện nào khác).

## Môi trường
Không cần biến môi trường mới. Khoá API đọc từ `.env` như trước (không commit giá trị thật).

## Build và kiểm tra (từ thư mục gốc)
- Toàn bộ cổng kiểm tra local: `bun run verify` (lint, typecheck, test, build web, quét bí mật).
- Từng bước: `bun run lint`, `bun run typecheck`, `bun run test`, `bun run build:web`, `bun scripts/scan-secrets.ts`.

## Xác minh build
`bun run build:web` kết thúc `✓ built`; `dist/server/assets/query-table-*.js` xuất hiện.

## Sự cố thường gặp
- `bun add @tanstack/react-table` không ghim phiên bản sẽ ra 9.x, khác API với `data-table.tsx`: giữ ghim 8.21.3.
- Biome in một dòng info "recommended deprecated" trong `biome.json`: đã có từ trước, không phải lỗi.
