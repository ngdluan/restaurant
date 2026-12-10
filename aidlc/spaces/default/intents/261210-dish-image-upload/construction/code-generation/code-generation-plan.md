# Code Generation Plan — Ảnh món ăn responsive và card cover

## Summary

- Builds: upload ảnh món tạo 3 bản WebP bằng Bun Image, API trả `srcset`, card món dọc kiểu cover ở trang đặt món
- Touches: `packages/contracts`, `packages/core/src/uploads` + `menu-catalog/dish-image.ts`, `apps/server/src/api/{uploads,menu-routes}.ts`, `apps/web/src/components/{dish-card,menu-screen}.tsx`
- Tests: khoảng 12 test (unit và integration bằng `bun test`), cộng toàn bộ test hiện có phải xanh

## Design decisions (từ requirements.md)

- Không đổi lược đồ DB. `dish.image_path` vẫn là một tên file `dish-<32hex>.webp` và là bản lớn nhất (rộng tối đa 1200 px). Hai bản nhỏ có tên `dish-<32hex>-w400.webp` và `dish-<32hex>-w800.webp` (FR1.1, NFR6).
- Ảnh gốc nhỏ hơn một cỡ không bị phóng to và không ghi file trùng: bản đó không được tạo. Khi trình duyệt xin một bản `-wN` không có trên đĩa, server trả bản lớn nhất của cùng ảnh (cùng tên gốc), nên `srcset` luôn hợp lệ mà không cần cột mới hay đọc đĩa lúc dựng menu (FR1.1, FR2.1, FR2.3).
- `imageSrcSet` là chuỗi `srcset` dựng từ `image_path`; `null` khi món không có ảnh hoặc ảnh là loại cũ (đuôi png/jpg, chưa resize) (FR2.1, FR2.3).
- Không thêm thư viện: dùng `Bun.Image` có sẵn trong Bun 1.4.4 (Constraints).

## Steps

- [x] **Step 1: Cấu hình sản phẩm và hằng số.** Trong `packages/contracts/src/index.ts` thêm `DISH_IMAGE_WIDTHS = [400, 800, 1200]`, `DISH_IMAGE_WEBP_QUALITY = 80`, `DISH_IMAGE_MAX_PIXELS` (giới hạn chống ảnh khổng lồ). Thêm trường `imageSrcSet: Nullable(String)` vào `DishSchema` và `AdminDishViewSchema` trong `packages/contracts/src/schemas.ts` (FR2.1). Cập nhật `UPLOAD_EXTENSIONS` nếu cần. (FR1.1, FR2.1, NFR3)
- [x] **Step 2: Xác nhận bộ chạy test và ghi lệnh.** Xác nhận `bun test` chạy được với các đường dẫn trong `unit-test-instructions.md`; chạy các test hiện có của ảnh món (`apps/server/test/uploads.test.ts`, `menu-routes.test.ts`, `apps/web/test/dish-card.test.tsx`) để có mốc xanh trước khi sửa. Cổng kiểm tra trước commit: `bun run lint`, `bun run typecheck` và `bun test` đầy đủ.
- [x] **Step 3: Mô hình dữ liệu / DB.** Không thay đổi bảng hay cột nào; ghi rõ trong `code-summary.md` rằng `dish.image_path` giữ nguyên ý nghĩa (tên bản lớn nhất). Không có migration. (NFR6)
- [x] **Step 4: Truy cập dữ liệu / tệp — cài đặt.** Trong `packages/core/src/uploads/files.ts`: thêm hàm tạo tên bản nhỏ `dish-<hex>-w<N>.webp` từ tên gốc và danh sách các tên của một ảnh; `writeUploadFile` ghi nhiều file (tạm rồi đổi tên), nếu một file lỗi thì xoá mọi file đã ghi; `removeUploadAfterCommit` và `removeUploadFile` xoá mọi bản của ảnh; `purgeOrphans` nhận ra tên có hậu tố `-wN` và coi chúng thuộc tên gốc được tham chiếu. (FR1.4, FR1.6, NFR3, NFR4)
- [x] **Step 5: Truy cập dữ liệu / tệp — viết và chạy test.** `packages/core/test/dish-image-variants.test.ts`: tên bản nhỏ đúng mẫu; thay ảnh và xoá ảnh xoá mọi bản; dọn mồ côi lúc khởi động xoá cả bản `-wN` và giữ bản được tham chiếu. (FR1.6)
- [x] **Step 6: Logic nghiệp vụ — cài đặt.** Trong `packages/core/src/menu-catalog/dish-image.ts` (và `packages/core/src/uploads/images.ts` nếu cần): `prepareDishImage` thành bất đồng bộ; kiểm tra kích thước và nội dung như cũ; dùng `Bun.Image` đọc metadata (từ chối ảnh hỏng hoặc quá nhiều điểm ảnh bằng lỗi trường `image`), áp dụng hướng xoay EXIF, resize xuống từng chiều rộng chuẩn nhỏ hơn chiều rộng ảnh (không phóng to), mã hoá WebP chất lượng 80, bản lớn nhất rộng tối đa 1200 px; không giữ ảnh gốc. `toDish` và `toAdminDish` điền `imageSrcSet` (`null` cho ảnh cũ png/jpg). (FR1.1, FR1.2, FR1.3, FR1.5, FR2.1, FR2.3, NFR2, NFR4)
- [x] **Step 7: Logic nghiệp vụ — viết và chạy test.** `packages/core/test/dish-image-variants.test.ts` (tiếp): ảnh 3000×2000 tạo bằng Bun Image cho ra 3 file rộng 1200/800/400 và bản 400 nhỏ hơn 150 KB; ảnh 600 px không phóng to và chỉ có bản 400 + bản lớn nhất 600 px; ảnh có hướng xoay EXIF ra đúng chiều; file hỏng, rỗng, quá 5 MB hoặc SVG bị từ chối và không để lại file; `imageSrcSet` có 3 mục cho ảnh mới và `null` cho ảnh cũ. (FR1.1 – FR1.5, FR2.1, FR2.3, NFR1, NFR4)
- [x] **Step 8: API — cài đặt.** `apps/server/src/api/uploads.ts`: `parseUploadName` nhận `dish-<hex>-w400|w800.webp` (chỉ cho tiền tố dish, đuôi webp; logo và đuôi khác vẫn 404); `serveUpload` trả bản lớn nhất khi bản `-wN` không có trên đĩa; giữ `nosniff`, cache bất biến và kiểm tra đường dẫn. `apps/server/src/api/menu-routes.ts`: route `PUT /admin/dishes/{dishId}/image` đọc body giới hạn, gọi `prepareDishImage` bất đồng bộ ngoài giao dịch, vẫn dọn file khi giao dịch lỗi; các phản hồi menu và quản trị có `imageSrcSet`. (FR1.4, FR1.5, FR2.1, FR2.2, FR2.3, NFR3, NFR4)
- [x] **Step 9: API — viết và chạy test.** `apps/server/test/dish-image-variants.test.ts`: PUT ảnh thật trả 200 và menu có `imageSrcSet` với 3 URL đều GET được (200, `image/webp`); bản không có trên đĩa trả bản lớn nhất; `dish-<hex>-w400.png`, `logo-<hex>-w400.webp`, `-w123` và đường dẫn trượt thư mục đều 404; upload hỏng trả 400 trường `image`; cập nhật `uploads.test.ts` nếu mẫu tên thay đổi. (FR1.5, FR2.1 – FR2.3, NFR3)
- [x] **Step 10: Giao diện — cài đặt.** `apps/web/src/components/dish-card.tsx`: thêm `DishCover` (ảnh `object-cover` tỉ lệ 4:3, `srcSet` và `sizes="(min-width: 768px) 33vw, 50vw"`, `loading="lazy"`, `decoding="async"`, placeholder cùng tỉ lệ với chữ cái đầu khi không có ảnh hoặc ảnh lỗi) và viết lại `DishCard` thành card dọc: ảnh ở trên bo góc, nhãn Best Pick và Most Ordered nằm đè góc ảnh, "Sold out" phủ mờ ảnh, bên dưới là tên (liên kết), mô tả tối đa 2 dòng, giá (kèm giá gốc gạch và nhãn giảm), kcal và nút Add cao tối thiểu 44 px; giữ mọi `data-testid` hiện có. `apps/web/src/components/menu-screen.tsx`: danh sách ở màn hẹp là lưới 2 cột (`grid grid-cols-2 gap-3`), giữ lưới 2 và 3 cột của màn rộng. Trang chi tiết C2 (`DishDetailInfo`) dùng `DishCover` lớn với bản 800/1200 px. Dùng token màu của `packages/ui` (bo góc, bóng nhẹ). (FR3.1 – FR3.6, FR4.1, NFR5)
- [x] **Step 11: Giao diện — viết và chạy test.** `apps/web/test/dish-card-cover.test.tsx` và cập nhật `apps/web/test/dish-card.test.tsx` cho đúng cấu trúc mới: có ảnh thì render `<img>` với `srcset` và `loading="lazy"`; không ảnh hoặc ảnh lỗi thì hiện placeholder chữ cái đầu; nhãn Best Pick, Most Ordered, giảm giá và Sold out là chữ; món hết hàng vô hiệu nút Add; ảnh cũ không có `srcset`; danh sách ở màn hẹp là lưới 2 cột. (FR3.1 – FR3.6, NFR5)
- [x] **Step 12: Cấu hình môi trường và build.** Không thêm biến môi trường hay thư viện. Chạy `bun run lint`, `bun run typecheck`, `bun test` đầy đủ và `bun run build`; sửa mọi lỗi định dạng Biome. (NFR6)
- [x] **Step 13: Tài liệu và truy vết.** Thêm một đoạn ngắn vào `docs/RUNNING-AND-MANUAL-TESTING.md` về upload ảnh món (các bản WebP, thử card trên điện thoại). Viết `code-summary.md` và `traceability.json` (`aidlc engine sensor-traceability`). (mọi FR/NFR)

## Traceability (kế hoạch → yêu cầu)

| Step | Yêu cầu |
|---|---|
| 1 | FR1.1, FR2.1, NFR3, NFR6 |
| 4, 5 | FR1.4, FR1.6, NFR3, NFR4 |
| 6, 7 | FR1.1 – FR1.5, FR2.1, FR2.3, NFR1, NFR2, NFR4 |
| 8, 9 | FR1.4, FR1.5, FR2.1 – FR2.3, NFR3, NFR4 |
| 10, 11 | FR3.1 – FR3.6, FR4.1, NFR5 |
| 12, 13 | NFR6 |

## Testing Contract

```json
{
  "version": 1,
  "methodology": "test-after",
  "source": "team",
  "ordering": "Với mỗi lớp có thể kiểm thử, chúng tôi viết phần cài đặt trước, sau đó viết và chạy test của lớp đó trước khi chuyển sang lớp tiếp theo.",
  "scope": "express",
  "test_strategy": "minimal",
  "project_type": "brownfield",
  "applicable_notes": [
    {
      "layer": "org",
      "text": "We treat tests as a first-class deliverable in every Bolt. The specific\nmethodology (TDD, BDD, ATDD, or classic test-after) is affirmed at\npractices-discovery and recorded in `team.md` under this heading with explicit\n`Methodology` and `Ordering` fields; Code Generation resolves those fields\nindependently from coverage, tooling, and scope notes.\n\nWhen no posture has been affirmed, our default per scope is:\n- **Methodology**: test-after\n- **Ordering**: implement each applicable testable layer, then write and run\n  that layer's tests.\n- `mvp`, `enterprise`, `feature`, `infra` add an 80% line-coverage\n  floor and CI execution before merge.\n- `bugfix`, `security-patch` add a targeted regression for the specific\n  bug/vulnerability and require the existing suite to remain green.\n- `express` uses the Minimal strategy: requirement-driven unit tests (one per\n  requirement, with a happy-path floor per component); existing tests remain\n  green.\n- `poc`, `refactor`, `workshop`, `classic` add no extra new-test floor and require the\n  existing suite to remain green.\n\nThe active `Test Strategy` still applies in every scope and determines test\nvolume/types. Scope floors are additive; they never reduce or replace the\nselected strategy.\n\nBuild and Test verifies defined coverage floors and affirmed quality targets;\nthey may not be weakened to make a step pass.\n\nAffirm a stricter posture in `team.md` if the team commits to one."
    },
    {
      "layer": "team",
      "text": "- **Methodology**: test-after\n- **Methodology evidence**: Người làm chọn viết test sau từng lớp (Q4). Phù hợp với bối cảnh một người, dưới 2 tuần, làm theo thứ tự rủi ro trước.\n- **Ordering**: Với mỗi lớp có thể kiểm thử, chúng tôi viết phần cài đặt trước, sau đó viết và chạy test của lớp đó trước khi chuyển sang lớp tiếp theo.\n- Công cụ: `bun test` cho unit và integration test.\n- Mức phủ: chúng tôi **không đặt mức phủ tối thiểu**. Đây là lựa chọn có chủ ý của nhóm, bỏ sàn 80% line coverage mặc định của phạm vi `mvp` (Q5), vì không có CI, chỉ một người làm và thời hạn dưới 2 tuần.\n- Cổng kiểm tra: một lệnh kiểm tra local (lint + type-check + test) phải xanh trước mỗi commit vào `claude`. Lệnh này thay cho \"chạy trên CI trước khi merge\".\n- Ưu tiên test cho quy tắc nghiệp vụ và các tiêu chí thành công: sau checkout, mọi lần đặt món của phiên bị từ chối 100%; SSE mất kết nối rồi nối lại không mất và không nhân đôi đơn.\n- Test Strategy của workflow vẫn áp dụng cho số lượng và loại test."
    }
  ],
  "obligations": {
    "strategy": "minimal",
    "strategy_volume": [
      "One verifiable test per requirement at the narrowest effective level.",
      "At least one happy-path unit test per component.",
      "Unit tests are the default; a bugfix/security scope floor may require an integration or E2E regression when that is the narrowest level that reproduces the defect."
    ],
    "scope_floor": [
      "Keep the existing test suite green.",
      "This scope adds no extra new-test floor beyond the selected test strategy."
    ],
    "combination_rule": "Apply every selected-strategy obligation and every scope-floor obligation; neither replaces the other, and a targeted scope regression may add the narrowest necessary test type beyond the strategy default."
  },
  "plan_profile": {
    "methodology": "test-after",
    "runner_step": "Verify the existing test runner/configuration and record the exact unit-scoped command.",
    "runner_ready_before_first_test": true,
    "testable_layers": [
      "Data model / database behavior",
      "Repository / data access",
      "Business logic",
      "API / endpoint",
      "Frontend behavior"
    ],
    "steps": [
      "Project structure and production configuration skeleton.",
      "Verify the existing test runner/configuration and record the exact unit-scoped command.",
      "Data model / database behavior - implement.",
      "Data model / database behavior - write and run its tests after implementation.",
      "Repository / data access - implement.",
      "Repository / data access - write and run its tests after implementation.",
      "Business logic - implement.",
      "Business logic - write and run its tests after implementation.",
      "API / endpoint - implement.",
      "API / endpoint - write and run its tests after implementation.",
      "Frontend behavior - implement.",
      "Frontend behavior - write and run its tests after implementation.",
      "Environment/build configuration.",
      "Documentation and traceability."
    ]
  },
  "input_sha256": "sha256:d70674a42d32fa2e45de32feb1028a81f95de993ff244f4cd8a0dc0417e56644",
  "contract_sha256": "sha256:8d9ac9c4e6c1052f4960867c6eed39c789c1f98c0920c5f455f337112d5d7b10"
}
```
