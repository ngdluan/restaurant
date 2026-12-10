# Code Summary — Ảnh món ăn responsive và card cover

## Files tạo mới
- `packages/core/src/menu-catalog/dish-image-urls.ts`: `dishImageUrl`, `dishImageSrcSet`
- `packages/core/test/image-fixtures.ts`: dựng ảnh thử (PNG, JPEG, EXIF)
- `packages/core/test/dish-image-variants.test.ts` (11 test), `apps/server/test/dish-image-variants.test.ts` (5 test), `apps/web/test/dish-card-cover.test.tsx` (6 test)

## Files sửa
- `packages/contracts/src/{index,schemas}.ts`: hằng số ảnh (400/800/1200, WebP 80, tối đa 40 triệu điểm ảnh) và trường `imageSrcSet` cho `Dish` và `AdminDishView`
- `packages/core/src/uploads/files.ts`: tên bản `-wN`, ghi/xoá/dọn cả họ file
- `packages/core/src/menu-catalog/{dish-image,admin-dishes,index}.ts`: `prepareDishImage` async dùng `Bun.Image`, điền `imageSrcSet`
- `apps/server/src/api/{uploads,menu-routes}.ts`: phục vụ `-w400/-w800` (chỉ dish + webp), bản thiếu trả bản lớn nhất; route PUT gọi hàm async ngoài giao dịch
- `apps/web/src/components/{dish-card,menu-screen}.tsx`: `DishCover`, card dọc cover 4:3, lưới 2 cột, trang chi tiết dùng cover lớn
- `docs/RUNNING-AND-MANUAL-TESTING.md`: một dòng về upload ảnh món

## Quyết định chính
- Không đổi DB, không migration: `dish.image_path` là tên bản lớn nhất (`dish-<hex>.webp`); hai bản nhỏ là `dish-<hex>-w400.webp`, `-w800.webp`; ảnh gốc không giữ lại.
- Chỉ tạo các cỡ nhỏ hơn chiều rộng ảnh gốc (không phóng to). `imageSrcSet` của ảnh mới luôn liệt kê 3 cỡ; cỡ không có trên đĩa được server trả bằng bản lớn nhất.
- Bun Image tự áp EXIF khi decode/encode nên không gọi `rotate`. Ảnh hỏng hoặc quá nhiều điểm ảnh trả lỗi ở trường `image` và không để lại file.
- Ảnh cũ (png/jpg) có `imageSrcSet: null` và vẫn hiển thị bình thường.

## Test
- Mốc trước khi sửa: 40 pass. Test mới: 22. Bộ đầy đủ: 991 pass, 1 fail.
- Test fail: `packages/core/test/smoke.test.ts` ("test runner and preload are wired") mong `SEED_STAFF_PASSWORD` = "test-only-password" nhưng môi trường có giá trị từ `.env` của người làm; không liên quan thay đổi này.
- `bun run lint`, `bun run typecheck`, `bun run build`: xanh.
- Test cũ phải sửa vì hành vi đổi có chủ ý: upload giờ giải mã thật nên ảnh giả (chỉ có chữ ký) bị từ chối, đuôi `.png/.jpg` thành `.webp` (`dish-image.test.ts`, `menu-routes.test.ts`, `menu-admin-log.test.ts`, `e2e/menu.test.ts`); `menu-perf.test.ts` bỏ so sánh byte vì file được mã hoá lại; `dish-card.test.tsx` theo cấu trúc card mới; thêm `imageSrcSet: null` vào dữ liệu mẫu của 6 test.

## Chưa chạy
- Kiểm tay trên điện thoại hoặc trình duyệt thật (bố cục card, tab Network chỉ tải đúng bản); không có test render `MenuScreen` đầy đủ.
- `bun scripts/scan-secrets.ts`.

## Lệch so với plan
- Thêm export `dishGridClass` và hằng `DISH_IMAGE_PIXELS_MESSAGE`.
- Card hết hàng có nhãn "Sold out" đè ảnh và nút "Sold out" vô hiệu bên dưới, giữ `data-testid` cũ.
