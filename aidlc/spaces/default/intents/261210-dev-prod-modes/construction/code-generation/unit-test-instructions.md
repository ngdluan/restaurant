# Hướng dẫn test: chế độ dev và production

## Khung test

- Công cụ: `bun test` (đã dùng trong dự án; không thêm công cụ mới). Không cần file cấu hình riêng.
- Chiến lược Minimal: 1 test cho mỗi yêu cầu có thể kiểm thử, chạy ở mức đơn vị. Khoảng 8 test.

## Lệnh chạy cho thay đổi này

```bash
bun test scripts/test/dev.test.ts scripts/test/package-scripts.test.ts
```

Lệnh chạy từ thư mục gốc dự án và chỉ gồm hai file test của thay đổi này. Lệnh kiểm tra đầy đủ trước commit vào `claude` là `bun run lint && bun run typecheck && bun run test`.

## Mức phủ

Nhóm không đặt mức phủ tối thiểu (xem Testing Posture của team). Không có ngưỡng phủ nào để đặt hay hạ.

## Giả lập và dữ liệu

- `scripts/dev.ts` chỉ chạy tiến trình khi là điểm vào (`import.meta.main`); test chỉ import hàm thuần `devOrigins`, không khởi động server hay vite.
- Test script đọc `package.json` ở gốc repo bằng `Bun.file`; không ghi file, không chạm DB thật và không chạy `db:migrate`.

## Không chạy tự động ở đây

- Hot reload thật (HMR của vite, server restart khi sửa file) và chuỗi `build` rồi `start` cần chạy tay vì cần cổng, tiến trình dài và DB thật.
