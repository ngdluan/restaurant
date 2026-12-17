# Build Instructions — guest-table-menu

## Cài đặt và môi trường

- Cài thư viện: `bun install` (đã cài sẵn trên máy làm việc).
- Biến môi trường: đọc từ `.env` (chỉ `.env.example` được commit; không có khoá nào cần thêm cho thay đổi này).

## Lệnh build

- Build web: `bun run build:web` (turbo build `@app/web`).
- Kiểm tra cục bộ đầy đủ theo quy ước nhóm: `bun run lint`, `bun run typecheck`, `bun run test`, `bun scripts/scan-secrets.ts`. Script `bun run verify` gộp tất cả và cả migration DB (`build`), nên chạy riêng từng lệnh khi chỉ đổi giao diện.

## Kiểm tra build

- `bun run build:web` kết thúc thành công, tạo `apps/web/dist`.
- `bun run typecheck` báo 6 package đều qua.

## Sự cố thường gặp

- `routeTree.gen.ts` lệch với thư mục `routes/`: chạy lại `bun run dev` hoặc build để trình sinh route cập nhật; thay đổi này đã sửa tay file cho khớp.
- Cảnh báo Biome về `recommended`/`preset` trong `biome.json` là thông báo có sẵn (info), không phải lỗi; xử lý bằng `biome migrate` khi nhóm muốn.
