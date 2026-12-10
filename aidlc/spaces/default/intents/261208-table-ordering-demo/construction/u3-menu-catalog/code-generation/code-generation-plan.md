# Kế hoạch Code Generation — U3 `u3-menu-catalog`

## Summary

- Builds: quản lý nhóm món (M4), món (M4, M5, ảnh local), nguyên liệu (M6), bật tắt Hidden và Sold out, giá gốc và % giảm tự tính, kcal, Best Pick; thẻ món đầy đủ ở C1 và dòng Ingredients ở C2; cùng các thay đổi lên U1 và U2 mà chúng cần (tổng quát hóa tải file, khóa tên, đọc chữ ký ảnh; sửa `writeTx` để lỗi sự kiện sau commit không thành 500)
- Adds: cột `category.name_key`, `dish.name_key`, `ingredient.name_key`; chỉ mục duy nhất `category_active_name_key`, `dish_active_name_key`, `ingredient_name_key` (thay `ingredient_name_unique`); tiền tố ảnh `dish-` trong `data/uploads/`; một migration Drizzle `0002_u3_menu_catalog`; mười lăm route `/admin/categories`, `/admin/dishes` (kể cả `PUT` và `DELETE /admin/dishes/{id}/image`), `/admin/ingredients` và `PATCH /dishes/{id}/availability`; mã lỗi `NAME_TAKEN`; hàm `discountPct` dùng chung; script `scripts/seed-large-menu.ts`; không thêm biến môi trường
- Touches: `packages/{contracts,db,core,ui}/`, `apps/server/`, `apps/web/`, `scripts/{db-migrate,demo,latency-report}.ts`, các fixture của test U1 và U2 chèn dữ liệu menu trực tiếp; `HARD_BODY_CAP` tăng từ 4 MB lên 6 MB
- Tests: khoảng 90 test `bun test`: unit theo từng khối (`discountPct`, khóa tên, MenuCatalog), integration qua HTTP cho route quản trị, giới hạn thân, `/uploads`, SSE `dish.availability_changed`, migration, `GET /menu` 200 món (đếm ba câu lệnh); chạy lại toàn bộ test U1 và U2

## Đầu vào

- `functional-spec.md`, `rules.md` (BR15.1–BR18.2), `entities.md`, `frontend-components.md` của Functional Design U3;
- sáu tệp NFR Requirements và sáu tệp NFR Design của U3 (`performance-design.md`, `security-design.md`, `scalability-design.md`, `reliability-design.md`, `observability-design.md`, `logical-components.md`);
- `infrastructure-specification.md`, `monitoring-design.md`, `cicd-pipeline.md` của Infrastructure Design U3;
- `contract-summary.md`, `components.md`, `unit-of-work.md`, `requirements.md`, `stories.md`;
- mã của U1 và U2 mà U3 sửa: `apps/server/src/{server,config,bootstrap}.ts`, `apps/server/src/api/{app,pipeline,routes,limited-body,uploads,admin-log,idempotency}.ts`, `packages/{contracts,db,core}`, `packages/core/src/{menu-catalog,shop-profile,floor-plan,demo-setup}/`, `apps/web/src/routes/{c1,c2}.tsx` hoặc tên tương ứng, `scripts/{db-migrate,demo,latency-report}.ts`.

## Phương pháp kiểm thử

- **Testing Contract:** test-after (team.md). Với mỗi lớp có thể kiểm thử, viết phần cài đặt trước, rồi viết và chạy test của lớp đó trước khi sang lớp tiếp theo. Bộ chạy test `bun test` đã có từ U1, nên không cần bước dựng lại; lệnh theo từng đường dẫn nằm ở `unit-test-instructions.md`.
- **Test Strategy:** Standard, tức 5–8 test cho mỗi khối, cộng test integration ở các ranh giới chính.
- **Mức phủ:** không đặt sàn (team.md, Q5 của Practices Discovery).
- **Cổng kiểm tra:** `bun run verify` xanh trước mỗi commit vào `claude`. Các bước đánh dấu "sửa mã U1 hoặc U2" phải giữ `bun run verify` và e2e lát cắt của U1 xanh ngay sau bước đó, trước khi sang bước kế.
- **Test không đụng dữ liệu thật:** mọi test tạo cơ sở dữ liệu tạm và thư mục uploads tạm, rồi truyền cả hai. Chỉ dùng dữ liệu thử.
- **Thứ tự bắt buộc ở bước 2:** migration 0002 thêm chỉ mục duy nhất trên `name_key`, nên các fixture chèn nhóm, món, nguyên liệu trực tiếp phải ghi `nameKey` ngay trong bước đó, nếu không test của U1 và U2 vỡ.

## Nền: contract, schema, migration

- [x] **Step 1 — `packages/contracts`.**
  - `src/discount.ts`: `discountPct(originalPrice, sellingPrice)` thuần, số nguyên, nửa làm tròn lên (`floor((200d+o)/2o)`), 0 khi `originalPrice` rỗng hoặc 0 (BR15.3).
  - `src/index.ts`: `HARD_BODY_CAP` 6 MB; `DISH_IMAGE_MAX_BYTES` (5 MB), `DISH_IMAGE_BODY_BYTES` (5 MB + 64 KB), thông điệp lỗi ảnh; `BODY_LIMITS` thêm `PUT /admin/dishes/{dishId}/image`; bảng `TOO_LARGE_AS_FIELD`; `UPLOAD_PREFIXES` thêm `dish`; bảng `UPLOAD_EXTENSIONS` (`dish` không có `svg`).
  - `roles.ts`: `X_ROLES` thêm `PUT` và `DELETE /admin/dishes/{dishId}/image` cho SuperAdmin và Manager. `errors.ts`: `NAME_TAKEN` (409). `schemas.ts`: `DishSchema` thêm `originalPrice`, `discountPct`, `kcal`, `bestPick`, `ingredients`; `AdminDishView`, `AdminCategoryView`, `AdminIngredientView`; các schema thân `CreateDishBody`, `PatchDishBody`, `CreateCategoryBody`, `PatchCategoryBody` (`name?`, `move?`), `CreateIngredientBody`, `PatchIngredientBody`, `AvailabilityBody`.
  - Cập nhật `contract-summary.md` ở các dòng route ảnh, `NAME_TAKEN`, `discountPct`, `POST /admin/dishes` (JSON, không multipart).
  - Test: `packages/contracts/test/discount.test.ts` (bảng 14 giá trị, các biên `o = 0`, `d = o`), `contracts.test.ts` (`x-roles` có mọi route mới; `PatchDishBody` bỏ qua `discountPct`).

  Truy vết: AC7.1.1–AC7.1.3, BR15.1, BR15.3, BR15.4, NFR6.17–NFR6.20, NFR13.3.
- [x] **Step 2 — Schema, khóa tên, migration, `writeTx` và fixture (sửa mã U1 và U2).**
  - `packages/db/src/name-key.ts` (đổi tên từ `table-name-key.ts`): `nameKey`, `displayName`; `tableNameKey` và `tableDisplayName` giữ làm bí danh.
  - `packages/db/src/schema/menu-catalog.ts`: thêm `nameKey` cho `category`, `dish`, `ingredient`; bỏ `.unique()` của `ingredient.name`; ba chỉ mục duy nhất (hai chỉ mục một phần `WHERE archived = 0`).
  - `packages/db/drizzle/0002_u3_menu_catalog.sql` (do drizzle-kit sinh, rồi bổ sung tay): thêm ba cột `name_key TEXT NOT NULL DEFAULT ''`; điền `name_key = lower(trim(name))` và `discount_pct = 0` ở dòng đang rỗng; `DROP INDEX ingredient_name_unique`; tạo ba chỉ mục sau bước điền. Kèm `meta/0002_snapshot.json` và `_journal.json`.
  - `packages/db/src/ensure-name-keys.ts`: `ensureNameKeys(database, only?)` hai pha trên bốn bảng trong một `writeTx` (khóa tạm `\u0000<id>`), dừng khi trùng ở bất kỳ bảng nào; `ensureTableKeys` giữ làm bọc. `pre-migration-check.ts`: `findDuplicateNames(raw)` theo `lower(trim(name))`.
  - `packages/db/src/index.ts`: `writeTx` bọc lời gọi sink bằng `try/catch` và chạy `afterCommit` trong `finally`; `setEventSink(sink, onError?)`, `setEventSink(null)` xóa cả `onError`.
  - **Fixture:** `packages/core/test/fixtures.ts`, `apps/server/test/idempotency.test.ts`, `packages/core/test/menu-catalog.test.ts` và mọi test chèn nhóm, món, nguyên liệu trực tiếp ghi `nameKey` bằng `nameKey()`; `packages/core/src/demo-setup/seed.ts` ghi `nameKey` và tìm theo `nameKey`.
  - Test: `packages/db/test/name-keys.test.ts` (trùng chỉ khi chuẩn hóa NFC, hai pha không va chạm, chạy lại không-op, cơ sở dữ liệu mới, dữ liệu U1 cũ có hai món khác hoa thường), `packages/db/test/migration-0002.test.ts` (thứ tự: điền trước khi tạo chỉ mục, nhiều dòng cũ không vỡ), `packages/db/test/write-tx-sink.test.ts` (sink ném: `writeTx` vẫn trả kết quả, `afterCommit` vẫn chạy, `onError` được gọi, `setEventSink(null)` xóa nó); chạy lại toàn bộ test U1 và U2.

  Truy vết: BR15.2, BR16.1, BR17.1, NFR4.6, NFR14.11, NFR14.16.
- [x] **Step 3 — Nối kiểm trùng và `ensureNameKeys` vào vận hành.**
  - `scripts/db-migrate.ts`: `findDuplicateNames` trước sao lưu (có trùng thì dừng, in tên, chưa sao lưu); `ensureNameKeys` ở mỗi lần chạy kể cả khi không có migration chờ; in dòng JSON `name_keys.updated` hoặc `name_keys.conflict`.
  - `scripts/demo.ts` gọi `migrateAndEnsureKeys`; `apps/server/src/server.ts` (`startServer`) gọi `ensureNameKeys` thay `ensureTableKeys` và ghi `name_keys.*` qua `logger`.
  - Test: `scripts/test/db-migrate.test.ts` (trùng ở món, nhóm, nguyên liệu thì dừng trước khi sao lưu; không migration chờ vẫn chạy `ensureNameKeys`; dòng log đúng).

  Truy vết: NFR14.2, NFR14.11, NFR14.16.

## Lõi: uploads, MenuCatalog

- [x] **Step 4 — `packages/core`: mô-đun `uploads/`, `admin-guard`, tái cấu trúc logo (sửa mã U2).**
  - `src/uploads/{images,files,index}.ts`: `sniffImage(bytes, allowed)`, `newUploadName`, `writeUploadFile`, `removeUploadAfterCommit`, `purgeOrphans(prefix, ...)`; `src/shop-profile/logo.ts` gọi chúng, hành vi và test của U2 giữ nguyên (`UPLOAD_EXTENSIONS.logo` vẫn nhận SVG).
  - `src/admin-guard.ts`: `assertAdmin(actor)` trích từ `floor-plan/admin.ts`; `floor-plan/admin.ts` và `floor-plan/name-key.ts` dùng `assertAdmin` và `nameKey`.
  - Test: `packages/core/test/uploads.test.ts` (mỗi định dạng; `dish` không nhận SVG; tên file ngẫu nhiên; dọn mồ côi chỉ chạm đúng tiền tố; xóa sau commit), chạy lại `shop-profile.test.ts` và `floor-plan-admin.test.ts` của U2.

  Truy vết: BR15.4, NFR6.18, NFR4.7, NFR14.15.
- [x] **Step 5 — `GET /menu`: `listOnSale` và `toDish` (sửa mã U1).**
  - `packages/core/src/menu-catalog/index.ts`: `listOnSale` đúng ba câu đọc (nhóm, món, toàn bảng nguyên liệu ghép bằng `Map`), nhóm không còn món đang bán thì không có tab; `toDish` thêm `originalPrice`, `discountPct` (rỗng coi như 0), `kcal`, `bestPick`, `ingredients` (tên theo thứ tự gắn). `getSellable` và `getDishes` giữ nguyên.
  - Test: `packages/core/test/menu-catalog.test.ts` (trường mới; món Hidden và lưu trữ không hiện; món Sold out vẫn hiện; nhóm theo `sortOrder`), `packages/core/test/menu-queries.test.ts` (đếm câu lệnh bằng cách bọc `sqlite.prepare`, đúng 3 với 200 món và 30 nguyên liệu mỗi món).

  Truy vết: AC1.4.4, AC3.1.1, AC7.1.4, AC8.1.2, BR18.1, NFR2.10.
- [x] **Step 6 — Nhóm món và nguyên liệu (quản trị).**
  - `src/menu-catalog/actions.ts`: union `MenuAction` (14 tên của NFR14.13).
  - `src/menu-catalog/admin-categories.ts`: `listAdminCategories` (kèm `dishCount`), `createCategory`, `patchCategory` (đổi tên, `move` đánh lại 1..n theo `(sortOrder, categoryId)`), `deleteCategory` (đếm món chưa lưu trữ, `CONFLICT_IN_USE` kèm số; ngược lại lưu trữ nhóm).
  - `src/menu-catalog/admin-ingredients.ts`: `listAdminIngredients` (kèm `usedIn`), `createIngredient`, `patchIngredient`, `deleteIngredient` (gỡ id khỏi món đã lưu trữ trong cùng giao dịch).
  - Test: `packages/core/test/admin-categories.test.ts`, `admin-ingredients.test.ts` (tên trùng khác hoa thường và dấu cách; nhóm trùng `sortOrder` vẫn đổi chỗ; "2 dishes" và "Used in 2 dishes"; nhóm chỉ còn món lưu trữ thì xóa được; quyền SuperAdmin và Manager, Waiter bị từ chối).

  Truy vết: AC1.4.5, AC8.1.1, AC8.1.3, BR16.1–BR16.4, BR17.1, BR17.2, BR15.9, NFR4.6.
- [x] **Step 7 — Món, ảnh món và Hidden hoặc Sold out.**
  - `src/menu-catalog/admin-dishes.ts`: `listAdminDishes`, `createDish`, `patchDish`, `deleteDish` (lưu trữ nếu `everOrdered` hoặc còn trong `cart_line`, ngược lại xóa hẳn; mọi kiểm tra trong cùng `writeTx`), `validateDishInput` (lỗi theo từng ô, trả cùng lúc; `discountPct` tính ở máy chủ).
  - `src/menu-catalog/dish-image.ts`: `prepareDishImage`, `cleanupDishImage`, `setDishImage`, `clearDishImage`, `purgeOrphanDishImages`; món đã lưu trữ thì 404.
  - `src/menu-catalog/availability.ts`: `canSetHidden(role)`, `setAvailability`: Waiter gửi `hidden` bị 403 trước khi đọc món; đặt về giá trị đang có thì không phát sự kiện; có thay đổi thì phát `dish.availability_changed` tới `staff` và mọi `session:<id>` đang mở, sau commit.
  - Test: `packages/core/test/admin-dishes.test.ts` (AC1.4.1–AC1.4.6, AC7.1.1–AC7.1.4; xóa món đã đặt và món trong giỏ thì lưu trữ, món chưa từng đặt thì xóa thật; tên trùng toàn menu; giá và kcal ngoài khoảng), `dish-image.test.ts` (định dạng, 5 MB, thay ảnh xóa file cũ, lỗi giữa chừng giữ ảnh cũ), `availability.test.ts` (quyền từng cờ, kênh sự kiện, không phát khi không đổi), chạy lại test đặt đơn và giỏ của U1.

  Truy vết: AC1.4.1–AC1.4.6, AC3.1.3, AC7.1.1–AC7.1.5, AC8.1.2, AC8.1.4, BR15.1–BR15.8, BR18.2, NFR4.7, NFR6.22.

## ApiLayer và route

- [x] **Step 8 — Giới hạn thân, tải file, `/uploads` (sửa mã U1 và U2).**
  - `apps/server/src/api/pipeline.ts`: `bodyKind?: "json" | "multipart" | "raw"`; điều kiện đọc thân thành `(route.bodyKind ?? "json") === "json"`.
  - `limited-body.ts`: `tooLargeError(key)` thay `logoTooLarge()`, tra `TOO_LARGE_AS_FIELD`; `app.ts` và `routes.ts` (route logo) dùng nó.
  - `uploads.ts`: `parseUploadName(name)` theo `UPLOAD_PREFIXES` và `UPLOAD_EXTENSIONS`; `dish-<hex>.svg` trả 404; `server.ts`: `maxRequestBodySize` = `HARD_BODY_CAP` (6 MB).
  - Test: `apps/server/test/body-limit.test.ts` mở rộng (5 MB + 64 KB + 1 byte vào route ảnh cho 400 ở ô ảnh; 6 MB + 1 byte cho 413 của Bun; thân 65 KB vào route thường vẫn 413), `uploads.test.ts` mở rộng (tên `dish-` đúng mẫu 200, `.svg` 404, `..` 404, header như U2); chạy lại test logo của U2.

  Truy vết: AC1.4.3, BR15.4, NFR6.18–NFR6.20.
- [x] **Step 9 — Route của U3, nhật ký thao tác và dọn mồ côi.**
  - `apps/server/src/api/menu-routes.ts`: `menuRoutes(services)` mười lăm route; route ảnh dùng `bodyKind: "raw"`, `prepare`, `cleanup`, `idempotency: false`; ba `POST` dùng Idempotency; `PATCH /dishes/{id}/availability` cho Waiter nhưng `hidden` chỉ SA và M; `routes.ts` nối `menuRoutes`.
  - `admin-log.ts`: chấp nhận `MenuAction`; thao tác không đổi gì (cờ trùng giá trị, `move` ở biên, gỡ ảnh khi không có ảnh) trả 200 và không ghi `admin.action`.
  - `bootstrap.ts`: `setEventSink(sink, onError)` truyền hàm ghi `realtime.publish failed` và bỏ `try/catch` cũ; `server.ts`: dọn mồ côi theo mọi tiền tố, ghi `uploads.purged` kèm `prefix`.
  - Test: `apps/server/test/menu-routes.test.ts` (bảng `x-roles` cho mọi route × mọi vai trò kể cả khách; mã trạng thái và lỗi theo ô; `NAME_TAKEN`; gửi lại `POST` cùng khóa không tạo bản thứ hai; Waiter gửi `hidden` bị 403), `apps/server/test/menu-sse.test.ts` (hai kết nối SSE nhận `dish.availability_changed` ≤ 2 giây; sink ném thì `PATCH` vẫn 200 và log `realtime.publish failed`), `apps/server/test/menu-admin-log.test.ts` (đúng một dòng mỗi thao tác có đổi; không có nội dung ảnh hay mô tả).

  Truy vết: AC1.4.1–AC1.4.6, AC8.1.1–AC8.1.3, BR15.5, BR15.9, NFR3.3, NFR4.8, NFR5.3, NFR6.17, NFR14.13–NFR14.15.

## Giao diện và script

- [x] **Step 10 — Client API, M4 và M6.**
  - `apps/web/src/lib/admin.ts`: hàm gọi cho nhóm, món, nguyên liệu, ảnh, availability; hộp thoại "Session expired" của U2 dùng lại.
  - `apps/web/src/routes/_staff.m4.tsx` (`MenuAdminView`: `CategoryList` với nút lên, xuống; `DishTable` với công tắc Hidden và Sold out, xóa có `<dialog>`); `_staff.m6.tsx` (`IngredientsView`). Ảnh nhỏ `loading="lazy"` có `width` và `height`; mọi tương tác có `data-testid`, vùng chạm ≥ 44 px.
  - Test: `apps/web/test/m4.test.tsx`, `m6.test.tsx` (hiện "2 dishes" và "Used in 2 dishes"; tên chứa `<script>` hiện nguyên chữ).

  Truy vết: AC1.4.4, AC1.4.5, AC8.1.1, AC8.1.3, BR16.3, NFR6.21, NFR9.3, NFR10.3.
- [x] **Step 11 — M5, thẻ món C1 và C2, sự kiện thời gian thực.**
  - `apps/web/src/routes/_staff.m5.tsx` và `_staff.m5.$dishId.tsx` (`DishFormView`, `DiscountPreview` gọi `discountPct` từ `@app/contracts`): lỗi theo ô, các ô khác giữ nguyên; chọn ảnh chặn ở máy khách file lớn hơn 5 MB hoặc sai định dạng; gửi JSON rồi ảnh, lỗi ảnh ở ở lại M5 để thử lại.
  - `DishCard` (C1): nhãn "-N%" và giá gốc gạch ngang khi `discountPct >= 1`, "N kcal" khi `kcal` không rỗng (kể cả 0), Best Pick, Sold out bằng chữ cộng `aria-disabled`, `onError` về ô chữ cái đầu; `DishDetail` (C2): dòng "Ingredients: A, B", ẩn khi rỗng.
  - Bộ xử lý `dish.availability_changed` ở client Realtime: cập nhật menu cục bộ; nối lại thì tải lại menu.
  - Test: `apps/web/test/m5.test.tsx`, `dish-card.test.tsx`, `c1-realtime.test.tsx`, `apps/web/test/no-raw-html.test.ts` (quét `apps/web/src` không có `dangerouslySetInnerHTML`).

  Truy vết: AC1.4.2, AC1.4.3, AC3.1.3, AC7.1.1, AC7.1.3–AC7.1.5, AC8.1.2, BR15.1, BR18.2, NFR6.21, NFR2.14, NFR3.3.
- [x] **Step 12 — Script vận hành.**
  - `scripts/latency-report.ts`: loại `PUT /admin/dishes/{id}/image` và `GET /uploads/{file}` khỏi nhóm 300 ms; in thêm dòng riêng cho chúng (≤ 3 giây và ≤ 200 ms) và p95 riêng của `GET /menu`.
  - `scripts/seed-large-menu.ts`: nạp 15 nhóm, 60 nguyên liệu, 200 món (tên khác nhau theo `nameKey`, mỗi món tối đa 30 nguyên liệu); từ chối chạy khi cơ sở dữ liệu không phải bản demo.
  - Test: `scripts/test/latency-report.test.ts`, `scripts/test/seed-large-menu.test.ts`.

  Truy vết: NFR2.11–NFR2.13, NFR8.7, NFR8.8.

## Kiểm chứng và tài liệu

- [x] **Step 13 — Test tích hợp e2e và hiệu năng.**
  - `apps/server/test/e2e/menu.test.ts`: Quản lý tạo nhóm và món có ảnh, khách thấy món ở C1 với nhãn giảm giá; Waiter bật Sold out và điện thoại khách thấy trong ≤ 2 giây; món đã đặt bị xóa thì đơn cũ vẫn đúng tên và giá.
  - `apps/server/test/menu-perf.test.ts`: `GET /menu` với 200 món (p95 ≤ 300 ms), `PUT` ảnh 5 MB (≤ 3 giây), `GET /uploads` ảnh 5 MB (≤ 200 ms).
  - Chạy lại `bun run verify` và e2e lát cắt của U1 và e2e quản trị của U2.

  Truy vết: AC1.4.1, AC1.4.6, AC3.1.3, NFR2.10, NFR2.12, NFR2.13, NFR2.15, NFR3.3.
- [x] **Step 14 — Tóm tắt code, kiểm chứng cuối.**
  - Viết `code-summary.md` và `source-manifest.json` như U1 và U2; ghi vào `memory.md` của stage các điểm lệch so với kế hoạch và các việc để người làm (sửa `requirements.md` và `stories.md` theo giảm giá, kiểm tay qua tunnel, sao chép `data/uploads/` khi sao lưu); điền `traceability.json`.
  - Chạy `bun run verify` (Biome, `tsc --noEmit`, `bun test`, build, quét bí mật) và ghi kết quả.

## Testing Contract

```json
{
  "version": 1,
  "methodology": "test-after",
  "source": "team",
  "ordering": "Với mỗi lớp có thể kiểm thử, chúng tôi viết phần cài đặt trước, sau đó viết và chạy test của lớp đó trước khi chuyển sang lớp tiếp theo.",
  "scope": "mvp",
  "test_strategy": "standard",
  "project_type": "greenfield",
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
    "strategy": "standard",
    "strategy_volume": [
      "Five to eight tests per component.",
      "Unit tests plus integration tests for key boundaries.",
      "Add E2E, performance, or security tests when requirements demand them."
    ],
    "scope_floor": [
      "Meet an 80% line-coverage floor.",
      "Run the selected tests in CI before merge."
    ],
    "combination_rule": "Apply every selected-strategy obligation and every scope-floor obligation; neither replaces the other, and a targeted scope regression may add the narrowest necessary test type beyond the strategy default."
  },
  "plan_profile": {
    "methodology": "test-after",
    "runner_step": "Bootstrap the minimal test runner/configuration and record the exact unit-scoped command.",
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
      "Bootstrap the minimal test runner/configuration and record the exact unit-scoped command.",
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
  "input_sha256": "sha256:ea460ab977b8a1c8f41054ce5355b0cda7d554e70eed656960b92168b8d41300",
  "contract_sha256": "sha256:50214350b70f8eefeffe5e0b96ade37a5e13afc3555f4648ee7ac223a5b7f6ad"
}
```
