# Code Generation Plan: Dish edit redesign

## Summary

- Builds: trang sửa món mới (carousel ảnh + drawer ảnh dùng chung có Pixabay, lưới nguyên liệu có lượng dùng), danh mục/nguyên liệu giàu thông tin, tabs Categories/Dishes và menu "..." ở cột Actions.
- Touches: `packages/db` (schema + migration 0006), `packages/contracts`, `packages/core/src/menu-catalog` và `uploads`, `apps/server/src/api` (menu-routes, ai-routes, config/secrets), `apps/web/src/components` (dish-form, image drawer, menu-admin, ingredients), `packages/ui`, `.env.example`.
- Tests: khoảng 20 test `bun test` (đơn vị và tích hợp route), mỗi FR/NFR ít nhất một test.

Phương pháp test: test-after theo từng lớp (db, core, server, web). Mỗi lớp: cài đặt xong rồi viết và chạy test của lớp đó.

## Quyết định thiết kế

- Ảnh món lưu ở bảng `dish_image` (thứ tự); `dish.image_path` vẫn là bản sao của ảnh bìa (thứ tự 0) để các nơi đang đọc `imagePath`/`imageUrl` không đổi (FR2.4).
- Quan hệ món-nguyên liệu lưu ở `dish_ingredient` kèm lượng; cột JSON `dish.ingredient_ids` vẫn được ghi đồng bộ (bản sao dẫn xuất) để gợi ý/AI và mã cũ không vỡ.
- Thay đổi ảnh trong drawer chỉ được giữ ở state của form và áp dụng khi bấm Save (FR3.6): xoá ảnh đã bỏ, tải ảnh mới/ảnh Pixabay, rồi ghi thứ tự. Tệp được ghi/xoá theo đúng quy tắc `writeUploadFiles` và xoá sau commit.
- Pixabay: server là proxy (khoá chỉ ở server); import ảnh chỉ tải từ host `pixabay.com` và `cdn.pixabay.com` qua HTTPS, giới hạn 5 MB, rồi đi qua `sniffImage` + resize `Bun.Image`.

## Steps

- [x] Step 1: Test runner readiness — xác nhận lệnh `bun test` scoped chạy được (xem `unit-test-instructions.md`); không đổi cấu hình ngưỡng. (NFR6)
- [x] Step 2: Schema `packages/db/src/schema/menu-catalog.ts` và migration Drizzle `0006` (sinh bằng `bun run db:generate`, kiểm tra tay), gồm các phần tử có tên:
  - `category.description` (text, nullable), `category.image_path` (text, nullable) — FR6.1.
  - `ingredient.image_path` (text, nullable), `ingredient.stock_qty` (real, not null, default 0) — FR5.1.
  - bảng `dish_image`: `image_id` (khoá chính), `dish_id` (FK `dish`), `image_path` (not null), `sort_order` (integer, not null) + index `dish_image_dish (dish_id, sort_order)` — FR2.3.
  - bảng `dish_ingredient`: `dish_id` (FK), `ingredient_id` (FK), `quantity` (real, not null), khoá chính ghép `(dish_id, ingredient_id)` — FR4.3.
  - bước dữ liệu của migration: chép `dish.image_path` thành dòng `dish_image` thứ tự 0; chép `dish.ingredient_ids` thành `dish_ingredient` với `quantity = 1` (Assumption A1). Giữ nguyên dữ liệu cũ (NFR2).
- [x] Step 3: Test lớp db: migration lên bản sao DB có dữ liệu cũ, kiểm tra backfill và ràng buộc. (FR4.3, NFR2)
- [x] Step 4: Contracts `packages/contracts/src`: hằng `MAX_DISH_IMAGES = 8`, `UPLOAD_PREFIXES` thêm `category` (`cat-`) và `ingredient` (`ing-`), schema `DishImageView`, `AdminDishView.images[]`, `DishIngredientInput {ingredientId, quantity > 0}`, `CreateDishBody/PatchDishBody.ingredients[]`, `AdminCategoryView` + `Create/PatchCategoryBody` có `description`, `imageUrl`; `AdminIngredientView` + body có `stockQty >= 0`, `imageUrl`; schema Pixabay (`PixabaySearchQuery`, `PixabayHit`, `PixabayImportBody`), `AiFillCategoryBody/Response`. (FR2-FR6, NFR1)
- [x] Step 5: Core `packages/core/src/menu-catalog` và `uploads`: tổng quát hoá xử lý ảnh (`dish-image.ts`) cho tiền tố dish/category/ingredient; dịch vụ thêm/xoá/sắp xếp ảnh món (tối đa 8, đồng bộ `dish.image_path` với ảnh bìa), ghi `dish_ingredient` kèm lượng và đồng bộ `ingredient_ids`; trường mô tả/ảnh danh mục; ảnh và tồn kho nguyên liệu; `parseUploadName` và `purgeOrphans` nhận tiền tố mới và đọc `dish_image`. (FR2, FR4, FR5, FR6, NFR2)
- [x] Step 6: Test lớp core: giới hạn 8 ảnh, đặt bìa/sắp xếp/xoá đồng bộ `imagePath`, lượng dùng > 0, purgeOrphans giữ ảnh `dish_image`, `cat-`, `ing-`, xoá tệp sau commit. (FR2.3, FR4.2, NFR2)
- [x] Step 7: Server config: `PIXABAY_API_KEY` đọc từ biến môi trường ở `apps/server/src/config.ts`/`loadAssistantSecrets`, thêm dòng trống vào `.env.example` (không giá trị thật). (NFR1)
- [x] Step 8: Server routes `apps/server/src/api/menu-routes.ts` + `ai-routes.ts`: `POST /admin/dishes/{id}/images` (thêm một ảnh, body raw), `PUT /admin/dishes/{id}/images/order`, `DELETE /admin/dishes/{id}/images/{imageId}`; `PUT|DELETE /admin/categories/{id}/image`, `PUT|DELETE /admin/ingredients/{id}/image`; mở rộng create/patch category/ingredient/dish theo contracts; `GET /admin/images/pixabay?q=&page=` và `POST /admin/images/pixabay/import` (chỉ host Pixabay HTTPS); `POST /admin/categories/ai-fill {name}` dùng nhà cung cấp AI hiện có (DeepSeek rồi Google); giữ route ảnh cũ `PUT|DELETE /admin/dishes/{id}/image` tương thích. Đăng ký tiền tố mới ở `GET /uploads/:file`. (FR3.3, FR3.5, FR6.2, NFR1, NFR5)
- [x] Step 9: Test lớp server: upload ảnh hợp lệ/không hợp lệ/quá 5 MB, tìm Pixabay (fetch được mock, thiếu khoá trả lỗi rõ), import từ host lạ bị từ chối (SSRF), AI fill danh mục (provider mock), sắp xếp và xoá ảnh. (FR3.5, FR6.2, NFR1, NFR5)
- [x] Step 10: UI dùng chung: thêm phụ thuộc `embla-carousel-react` và `vaul` (nền của shadcn/ui Drawer) vào `apps/web`; component `Drawer` kiểu shadcn/ui, `Tabs`, `DropdownMenu`/`overflow menu` (tái sử dụng `popover.tsx` nếu đủ) ở `apps/web/src/components` hoặc `packages/ui`. (FR1, FR3, FR7)
- [x] Step 11: `ImageDrawer` dùng chung (`apps/web/src/components/image-drawer.tsx`): tab Upload (nhiều tệp, kéo thả, tiến trình), tab Pixabay (ô tìm gợi ý theo tên, lưới kết quả, chọn nhiều), phần "Current images" (đặt bìa "Set as cover", sắp xếp, xoá), giới hạn 8 ảnh cho món và chế độ một ảnh cho nguyên liệu/danh mục; `data-testid` cho các điều khiển. (FR3.1-FR3.6, NFR3, NFR4)
- [x] Step 12: Trang sửa món: viết lại `dish-form-view.tsx`/`dish-form-screen.tsx` theo bố cục hai phần (carousel Embla có tile Upload + thông tin cơ bản), lưới thẻ nguyên liệu full-width (ảnh phủ đầy thẻ, chọn, nhập lượng theo đơn vị nguyên liệu), lưu theo thứ tự JSON rồi áp dụng thay đổi ảnh; giữ AI fill món. Cập nhật `lib/admin.ts` (`adminApi`). (FR1, FR2, FR4, NFR3, NFR5)
- [x] Step 13: Nguyên liệu và danh mục: `ingredients-view.tsx` thêm ảnh (drawer) và tồn kho; danh mục có mô tả, ảnh, nút AI fill (drawer + `ai-fill` danh mục), giữ đổi tên/thứ tự/xoá. (FR5, FR6)
- [x] Step 14: `menu-admin-view.tsx`: tabs Categories | Dishes; cột Actions của bảng Dishes đủ rộng không xuống dòng (`whitespace-nowrap`, độ rộng cột tối thiểu), khi thiếu chỗ gom vào nút "..." (overflow menu). (FR7)
- [x] Step 15: Test lớp web (`bun test`, happy-dom như các test hiện có): trang sửa món render hai phần và lưới nguyên liệu, drawer (upload nhiều, Pixabay, set cover, giới hạn 8), tabs và overflow actions, ingredient/category form. Cập nhật test cũ `m5-*`, `u8-fill`, `m4`, `m6`, `m7` nếu hành vi đổi. (FR1-FR7)
- [x] Step 16: Cổng local: `bun run lint`, `bun run typecheck`, các test scoped của intent và `bun run test` đầy đủ xanh; không hạ ngưỡng nào. (NFR6)

## Traceability (bước -> yêu cầu)

| Yêu cầu | Bước |
|---|---|
| FR1 | 10, 12, 15 |
| FR2 | 2, 5, 11, 12 |
| FR3 | 4, 8, 10, 11 |
| FR4 | 2, 4, 5, 12 |
| FR5 | 2, 5, 13 |
| FR6 | 2, 4, 8, 13 |
| FR7 | 10, 14 |
| NFR1 | 7, 8, 9 |
| NFR2 | 2, 3, 5, 6 |
| NFR3 | 11, 12 |
| NFR4 | 11 |
| NFR5 | 8, 12 |
| NFR6 | 1, 16 |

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
