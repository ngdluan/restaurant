# Hướng dẫn build

- Cài thư viện: `bun install`
- Biến môi trường: đọc từ `.env` (chỉ `.env.example` được commit); thay đổi này không cần biến mới.
- Build web: `bun run build:web`
- Kiểm tra tổng hợp trước commit (theo team.md): `bun run verify` = Biome lint + `tsc` typecheck + `bun test` + build web + quét bí mật.
- Không có migration (không đổi DB), nên không cần sao lưu SQLite cho thay đổi này.
- Sự cố thường gặp: Biome báo format → chạy `bun run format`; lỗi type → chạy `bun run typecheck` để xem chi tiết.
