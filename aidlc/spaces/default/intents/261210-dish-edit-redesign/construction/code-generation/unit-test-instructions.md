# Unit Test Instructions: Dish edit redesign

## Khung test

- Runner: `bun test` (đã có; script gốc `test` liệt kê các thư mục). Web dùng happy-dom và Testing Library như các test `apps/web/test/*.test.tsx` hiện có. Không thêm cấu hình mới.
- Chiến lược Minimal, test-after: mỗi lớp cài đặt xong rồi viết và chạy test của lớp đó. Khoảng 20 test.

## Lệnh chạy (chạy từ gốc workspace)

```bash
bun test packages/db/test/dish-edit-migration.test.ts
bun test packages/core/test/dish-images.test.ts packages/core/test/dish-ingredients.test.ts
bun test apps/server/test/dish-edit-routes.test.ts apps/server/test/pixabay.test.ts apps/server/test/category-ai-fill.test.ts
bun test apps/web/test/dish-edit.test.tsx apps/web/test/image-drawer.test.tsx apps/web/test/menu-admin-tabs.test.tsx
```

Kiểm tra hồi quy các test hiện có bị ảnh hưởng:

```bash
bun test apps/web/test/m4.test.tsx apps/web/test/m5.test.tsx apps/web/test/m6.test.tsx apps/web/test/m7.test.tsx apps/web/test/u8-fill.test.tsx
```

## Test dự kiến (mỗi yêu cầu ít nhất một)

- db: migration backfill `dish_image` từ `image_path` và `dish_ingredient` (quantity 1) từ `ingredient_ids`; ràng buộc khoá ghép (FR4.3, NFR2).
- core: tối đa 8 ảnh/món; set cover và sắp xếp đồng bộ `dish.image_path`; xoá ảnh; lượng dùng phải > 0; tồn kho >= 0; `purgeOrphans` giữ tệp `dish_image`, `cat-`, `ing-` (FR2, FR4, FR5, NFR2).
- server: tải ảnh hợp lệ trả biến thể resize; ảnh sai nội dung/quá 5 MB bị từ chối; tìm Pixabay (mock `fetch`) và lỗi khi thiếu `PIXABAY_API_KEY`; import từ host không phải Pixabay bị từ chối; AI fill danh mục (provider mock) (FR3, FR6.2, NFR1, NFR5).
- web: trang sửa món có carousel + tile Upload + lưới nguyên liệu; drawer upload nhiều, Pixabay, Set as cover, đạt 8 ảnh thì ẩn tile; tabs Categories/Dishes; overflow "..." (FR1-FR7).

## Mục tiêu coverage

Team không đặt mức phủ tối thiểu; không có ngưỡng coverage để kiểm tra ở bước này và không được thêm hay hạ ngưỡng nào.

## Mock và dữ liệu test

- Pixabay và nhà cung cấp AI: mock `fetch`, không gọi mạng thật, không dùng khoá thật.
- Ảnh test: tạo buffer PNG/WebP nhỏ tại chỗ; DB: SQLite trong bộ nhớ hoặc tệp tạm theo mẫu test hiện có; dữ liệu thử, không dữ liệu khách thật.
