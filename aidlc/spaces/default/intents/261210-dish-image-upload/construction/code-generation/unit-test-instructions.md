# Unit Test Instructions — Ảnh món ăn responsive và card cover

## Framework

`bun test` (Bun 1.4.4), Biome và `tsc --noEmit` đã cấu hình sẵn ở gốc repo. Không cần cài thêm gì.

## Lệnh chạy (chạy từ gốc workspace, chỉ các test của công việc này)

- Core (tệp và xử lý ảnh): `bun test packages/core/test/dish-image-variants.test.ts`
- API (route và phục vụ file): `bun test apps/server/test/dish-image-variants.test.ts apps/server/test/uploads.test.ts apps/server/test/menu-routes.test.ts`
- Giao diện (card): `bun test apps/web/test/dish-card-cover.test.tsx apps/web/test/dish-card.test.tsx`

Cổng trước mỗi commit vào nhánh `claude` (Build and Test chạy cả bộ): `bun run lint`, `bun run typecheck`, `bun test packages/contracts/test packages/core/test packages/db/test packages/ui/test apps/server/test apps/web/test scripts/test`.

## Số test dự kiến (Minimal)

Khoảng 12 test mới: lớp tệp 3, xử lý ảnh 5, API 4, giao diện 4 (một số test gộp nhiều khẳng định), cộng các test hiện có phải còn xanh.

## Mức phủ

Nhóm không đặt mức phủ tối thiểu (xem Testing Posture của nhóm); không có ngưỡng nào để chỉnh.

## Mock và dữ liệu thử

- Ảnh thử được tạo ngay trong test bằng `Bun.Image` (ảnh tổng hợp 3000×2000, 600×400, ảnh có hướng xoay EXIF) và ghi vào thư mục tạm của test; không dùng ảnh hay dữ liệu khách thật.
- Test API dùng `createHarness()` trong `apps/server/test/helpers.ts` (có sẵn `uploadsDir` riêng mỗi test).
- Test giao diện dùng cùng cách dựng như `apps/web/test/dish-card.test.tsx`.
