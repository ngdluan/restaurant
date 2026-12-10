# Thành phần logic — U3 `u3-menu-catalog`

Nguồn: `functional-spec.md`, `entities.md`, `rules.md`, `frontend-components.md` và `tech-stack-decisions.md` của U3; các route trong `contract-summary.md`; `performance-requirements.md`, `security-requirements.md`, `scalability-requirements.md`, `reliability-requirements.md`, `observability-requirements.md` và các tệp thiết kế cùng thư mục; `logical-components.md` của U1 và U2. U3 không thêm tiến trình hay dịch vụ: nó thêm chức năng quản trị cho MenuCatalog, tổng quát hóa vài cơ chế U2 đã làm cho logo (tải file, khóa tên, đọc chữ ký ảnh) và mở rộng hình dạng của `GET /menu`. Mọi đường dẫn dưới đây là đường dẫn trong kho; "thêm" là file mới, "đổi" là sửa file có sẵn.

## Thành phần U3 thêm hoặc đổi

### `packages/contracts`

| File | Thêm hoặc đổi | Trách nhiệm | Mẫu NFR |
|---|---|---|---|
| `src/discount.ts` (thêm) | `discountPct(originalPrice, sellingPrice)` thuần, số nguyên, nửa làm tròn lên | Một công thức cho máy chủ và `DiscountPreview` ở M5 | `performance-design.md` mục 2 |
| `src/index.ts` (đổi) | `HARD_BODY_CAP` 4 MB thành 6 MB; thêm `DISH_IMAGE_MAX_BYTES`, `DISH_IMAGE_BODY_BYTES`, hai thông điệp lỗi ảnh; `BODY_LIMITS` thêm `PUT /admin/dishes/{dishId}/image`; bảng mới `TOO_LARGE_AS_FIELD`; `UPLOAD_PREFIXES` thêm `dish`; bảng mới `UPLOAD_EXTENSIONS` (đuôi cho phép theo tiền tố, `dish` không có `svg`) | Một nơi cho mọi giới hạn và mẫu tên file | `security-design.md` mục 2, 3, 4 |
| `src/roles.ts` (đổi) | `X_ROLES` thêm `PUT` và `DELETE /admin/dishes/{dishId}/image` cho `SA`, `M` | Nguồn duy nhất của phân quyền route | `security-design.md` mục 1 |
| `src/errors.ts` (đổi) | Thêm `NAME_TAKEN` (409) vào `ERROR_CODES`, bảng trạng thái và thông điệp mặc định | Mã lỗi tên trùng chung cho món, nhóm, nguyên liệu | `observability-design.md` mục 2 |
| `src/schemas.ts` (đổi) | `DishSchema` thêm `originalPrice`, `discountPct`, `kcal`, `bestPick`, `ingredients`; thêm `AdminDishView`, `AdminCategoryView` (có `dishCount`), `AdminIngredientView` (có `usedIn`) và các schema thân `CreateDishBody`, `PatchDishBody`, `CreateCategoryBody`, `PatchCategoryBody` (`name?`, `move?`), `CreateIngredientBody`, `PatchIngredientBody`, `AvailabilityBody` | Hợp đồng kiểu cho M4, M5, M6, C1, C2 | `security-design.md` mục 5 |

### `packages/db`

| File | Thêm hoặc đổi | Trách nhiệm | Mẫu NFR |
|---|---|---|---|
| `src/name-key.ts` (đổi tên từ `table-name-key.ts`) | `nameKey`, `displayName`; `tableNameKey` và `tableDisplayName` giữ làm bí danh | Một hàm khóa tên cho bàn, món, nhóm, nguyên liệu | `reliability-design.md` mục 6 |
| `src/ensure-name-keys.ts` (thêm; thay `ensure-table-keys.ts`) | `ensureNameKeys(database, only?)` hai pha trên bốn bảng, một `writeTx`, dừng khi trùng ở bất kỳ bảng nào; `ensureTableKeys` giữ làm bọc | Chuẩn hóa khóa idempotent, chạy ở mỗi `db:migrate` và mỗi lần khởi động | `reliability-design.md` mục 6 |
| `src/pre-migration-check.ts` (đổi) | `findDuplicateNames(raw)` dùng `lower(trim(name))` cho bốn bảng; `findDuplicateTableNames` giữ làm bọc | Chặn trước khi sao lưu và migrate nếu chỉ mục duy nhất sẽ không tạo được | `reliability-design.md` mục 6 |
| `src/schema/menu-catalog.ts` (đổi) | Thêm `nameKey` cho `category`, `dish`, `ingredient`; bỏ `.unique()` của `ingredient.name`; khai báo ba chỉ mục duy nhất theo điều kiện | Bản Drizzle của migration | `reliability-design.md` mục 6 |
| `drizzle/0002_u3_menu_catalog.sql` + `meta/0002_snapshot.json` + `_journal.json` (thêm) | Thêm ba cột, điền khóa gần đúng và `discount_pct`, bỏ chỉ mục cũ, tạo ba chỉ mục duy nhất | Migration theo thứ tự của `entities.md` | `reliability-design.md` mục 6 |
| `src/index.ts` (đổi) | `writeTx` bọc lời gọi sink bằng `try/catch` và chạy `afterCommit` trong `finally`; `setEventSink(sink, onError?)`; xuất `ensureNameKeys`, `findDuplicateNames`, `nameKey`, `displayName` | Không để một bộ nhận ném lỗi biến thao tác đã commit thành 500 hay làm mất bước xóa file | `reliability-design.md` mục 2 |

### `packages/core`

| File | Thêm hoặc đổi | Trách nhiệm | Mẫu NFR |
|---|---|---|---|
| `src/uploads/` (thêm: `images.ts`, `files.ts`, `index.ts`) | `sniffImage(bytes, allowed)`, `writeUploadFile`, `removeUploadAfterCommit`, `purgeOrphans`, `newUploadName` | Tải, ghi, xóa và dọn file theo tiền tố, dùng chung cho logo và ảnh món | `security-design.md` mục 3, `reliability-design.md` mục 3 |
| `src/shop-profile/logo.ts` (đổi) | `prepareLogo`, `cleanupLogo`, `setLogo`, `clearLogo`, `purgeOrphanLogos` gọi `uploads/`; hành vi và test của U2 giữ nguyên | Logo vẫn nhận SVG (`UPLOAD_EXTENSIONS.logo`) | `security-design.md` mục 3 |
| `src/admin-guard.ts` (thêm) | `assertAdmin(actor)` (Manager hoặc SuperAdmin, nhân viên), trích từ `floor-plan/admin.ts` | Một bản kiểm quyền trong lõi cho U2 và U3 | `security-design.md` mục 1 |
| `src/floor-plan/admin.ts`, `floor-plan/name-key.ts` (đổi nhỏ) | Dùng `assertAdmin` chung và `nameKey`/`displayName` mới | Giảm bản sao | `reliability-design.md` mục 6 |
| `src/menu-catalog/index.ts` (đổi) | `listOnSale` ba câu đọc cố định; `toDish` thêm `originalPrice`, `discountPct` (rỗng coi như 0), `kcal`, `bestPick`, `ingredients` | `GET /menu` cho 200 món | `performance-design.md` mục 1 |
| `src/menu-catalog/admin-dishes.ts` (thêm) | `listAdminDishes(db)`, `createDish`, `patchDish`, `deleteDish` (lưu trữ hay xóa hẳn, kiểm `cart_line` trong giao dịch), `validateDishInput` | Quản trị món (BR15.1–BR15.3, BR15.6–BR15.8) | `reliability-design.md` mục 1 |
| `src/menu-catalog/dish-image.ts` (thêm) | `prepareDishImage(bytes, uploadsDir, db)`, `cleanupDishImage`, `setDishImage(tx, actor, dishId, prepared)`, `clearDishImage(tx, actor, dishId, uploadsDir)`, `purgeOrphanDishImages(db, uploadsDir, warn)` | Ảnh món ba pha, dọn mồ côi `dish-` | `reliability-design.md` mục 3 |
| `src/menu-catalog/availability.ts` (thêm) | `canSetHidden(role)`, `setAvailability(tx, actor, dishId, body)`; phát `dish.availability_changed` tới `staff` và mọi `session:<id>` đang mở | Quyền từng cờ (BR15.5) và sự kiện | `security-design.md` mục 1, `reliability-design.md` mục 2 |
| `src/menu-catalog/admin-categories.ts` (thêm) | `listAdminCategories` (có `dishCount` bằng một truy vấn nhóm), `createCategory`, `patchCategory` (đổi tên, `move`), `deleteCategory` | Quản trị nhóm (BR16.1–BR16.4) | `reliability-design.md` mục 1 |
| `src/menu-catalog/admin-ingredients.ts` (thêm) | `listAdminIngredients` (có `usedIn`), `createIngredient`, `patchIngredient`, `deleteIngredient` (gỡ id khỏi món đã lưu trữ trong cùng giao dịch) | Quản trị nguyên liệu (BR17.1, BR17.2) | `reliability-design.md` mục 1 |
| `src/menu-catalog/actions.ts` (thêm) | Union `MenuAction` (14 tên của NFR14.13) | Bắt lỗi chính tả tên thao tác ở thời điểm biên dịch | `observability-design.md` mục 1 |
| `src/demo-setup/seed.ts` (đổi) | Ghi `nameKey`; tìm nhóm, nguyên liệu, món theo `nameKey`; trình sinh dữ liệu phóng to đặt tên khác nhau theo số thứ tự | Seed không vi phạm `NOT NULL` hay tạo trùng | `scalability-design.md` |
| `src/index.ts` (đổi) | Xuất `assertAdmin`, các hàm của `menuCatalog` mới và `uploads` | Điểm vào của lõi | — |

### `apps/server`

| File | Thêm hoặc đổi | Trách nhiệm | Mẫu NFR |
|---|---|---|---|
| `src/api/pipeline.ts` (đổi) | `bodyKind?: "json" \| "multipart" \| "raw"`; điều kiện đọc thân thành `(route.bodyKind ?? "json") === "json"` | Route ảnh món đọc thân thô trong `prepare` | `security-design.md` mục 2 |
| `src/api/limited-body.ts` (đổi) | `tooLargeError(key)` thay `logoTooLarge()`, tra bảng `TOO_LARGE_AS_FIELD` | Đổi lỗi quá lớn theo từng route, không cứng mã | `security-design.md` mục 2 |
| `src/api/app.ts` (đổi) | Bước 1 dùng `tooLargeError(key)`, bỏ so sánh chuỗi `"PUT /admin/shop/logo"` | Như trên | `security-design.md` mục 2 |
| `src/api/uploads.ts` (đổi) | `parseUploadName(name)` theo `UPLOAD_PREFIXES` và `UPLOAD_EXTENSIONS` thay `UPLOAD_NAME`; `dish-<hex>.svg` trả 404 | Phục vụ ảnh theo từng tiền tố | `security-design.md` mục 4 |
| `src/api/menu-routes.ts` (thêm) | `menuRoutes(services)`: mười lăm route `/admin/categories`, `/admin/dishes` (kể cả `/image`), `/admin/ingredients`, `/dishes/{dishId}/availability`; route ảnh dùng `bodyKind: "raw"`, `prepare`, `cleanup`, `idempotency: false`; ba POST dùng Idempotency | Tách khỏi `routes.ts` (557 dòng) để file dễ đọc | `security-design.md`, `reliability-design.md` |
| `src/api/routes.ts` (đổi) | `buildRoutes` nối `menuRoutes(services)`; route logo dùng `tooLargeError`; `GET /menu` giữ | Lắp route | — |
| `src/api/admin-log.ts` (đổi nhỏ) | Không thêm trường; chỉ chấp nhận `MenuAction` ở kiểu | Ghi `admin.action` sau commit | `observability-design.md` mục 1 |
| `src/bootstrap.ts` (đổi nhỏ) | `setEventSink(sink, onError)` truyền hàm ghi `realtime.publish failed` | Giữ tín hiệu lỗi khi `writeTx` đã nuốt | `reliability-design.md` mục 2 |
| `src/server.ts` (đổi) | Gọi `ensureNameKeys` (thay `ensureTableKeys`) và ghi `name_keys.updated` hoặc `name_keys.conflict`; dọn mồ côi theo mọi tiền tố, ghi `uploads.purged` kèm `prefix`; chú thích trần 6 MB | Bảo vệ cuối khi khởi động | `reliability-design.md` mục 3, 6; `observability-design.md` mục 3, 4 |

### `scripts`

| File | Thêm hoặc đổi | Trách nhiệm | Mẫu NFR |
|---|---|---|---|
| `db-migrate.ts` (đổi) | `findDuplicateNames` trước sao lưu; `DuplicateNamesError`; `ensureNameKeys` ở mỗi lần chạy; in dòng `name_keys.*` | Quy trình migration an toàn | `reliability-design.md` mục 6 |
| `demo.ts`, `load-demo.ts` (đổi) | Gọi `migrateAndEnsureKeys`; trình sinh 200 món tên khác nhau | Dữ liệu phóng to đúng ràng buộc | `scalability-design.md` |

### `apps/web` và `packages/ui`

| Thành phần | Thêm hoặc đổi | Trách nhiệm | Mẫu NFR |
|---|---|---|---|
| `MenuAdminView` (M4: `CategoryList`, `DishTable`) | thêm | Nhóm và món, công tắc Hidden và Sold out, xóa có `<dialog>`; vẽ lại từ phản hồi; ảnh nhỏ `loading="lazy"` có `width`/`height` | `performance-design.md` mục 6 |
| `DishFormView` (M5) và `DiscountPreview` | thêm | Form món; kiểm kích thước và kiểu ảnh trước khi gửi; xem trước `URL.createObjectURL`; `DiscountPreview` gọi `discountPct` từ `@app/contracts` | `security-design.md` mục 7 |
| `IngredientsView` (M6) | thêm | Bảng nguyên liệu, xóa bị từ chối hiện "Used in N dishes" | — |
| `DishCard` (C1) và `DishDetail` (C2) | đổi | Nhãn giảm giá, kcal, Best Pick, Sold out bằng chữ cộng `aria-disabled`, dòng Ingredients; ảnh nạp lười, `onError` về ô chữ cái đầu; không `dangerouslySetInnerHTML` | `security-design.md` mục 6, `performance-design.md` mục 6 |
| Bộ xử lý `dish.availability_changed` ở client Realtime | đổi | Cập nhật menu cục bộ (`hidden = true` gỡ thẻ, `soldOut` đổi cờ), gọi lại `GET /menu` (gom 300 ms) khi cần; nối lại thì tải lại menu | `reliability-design.md` mục 2 |
| `apps/web/test/no-raw-html.test.ts` | thêm | Quét `apps/web/src` không có `dangerouslySetInnerHTML` | `security-design.md` mục 6 |

## Điểm tích hợp với mã U1 và U2

| Điểm | Với | Cách tích hợp | Rủi ro hồi quy và cách che |
|---|---|---|---|
| `RouteDef.bodyKind/prepare/cleanup`, `readLimited`, `BODY_LIMITS` | U2 (route logo) | Route ảnh món dùng lại; chỉ thêm giá trị `raw` và bảng `TOO_LARGE_AS_FIELD` | Test logo của U2 phải xanh; logo tiếp tục `multipart` |
| `serveUpload` và `UPLOAD_PREFIXES` | U2 | Thêm tiền tố `dish-` và bảng đuôi; `parseUploadName` thay biểu thức chính quy | Test mẫu tên của U2 đổi sang hàm mới, kỳ vọng giữ nguyên |
| `tableNameKey`, `ensureTableKeys`, `findDuplicateTableNames` | U2 | Tổng quát hóa thành `nameKey`, `ensureNameKeys`, `findDuplicateNames`; tên cũ giữ làm bí danh | `table-keys.test.ts` và `db-migrate.test.ts` của U2 chạy nguyên |
| `shop-profile/logo.ts` | U2 | Gọi mô-đun `uploads/` dùng chung | Hành vi giữ nguyên; test của U2 |
| `AdminActionInfo` và `logAdminAction` | U2 | Thêm giá trị `action`; không đổi hình dạng | Test `admin.action` của U2 |
| `AppDatabase.writeTx`, `Tx.events`, `Tx.afterCommit`, `savepoint` | U1, U2 | Dùng nguyên; thêm bọc sink | Test DB của U1 và test sink ném mới |
| `emit` (`core/src/context.ts`) và kiểu `DomainEvent` | U1 | `dish.availability_changed` đã khai báo ở `events.ts`; U3 là nơi đầu tiên phát | Kênh `staff` và `session:<id>` đã có; không thêm kiểu kênh |
| Bảng `x-roles`, `policyAllows`, `authorize` | U1, U2 | Thêm hai dòng | Test phân quyền sinh từ bảng |
| `listOnSale`, `toDish`, `getSellable`, `getDishes` | U1 (Ordering, SharedCart) | `toDish` thêm trường; `getSellable` và `getDishes` không đổi | `bun run verify` và e2e lát cắt của U1 |
| `Realtime.publish` và heartbeat | U1, U2 | Không đổi; sự kiện của U3 đi qua đường sẵn có | Test SSE hai kết nối (NFR3.3) |
| `seed.ts`, `demo.ts`, `db-migrate.ts`, `server.ts` | U1, U2 | Đổi như bảng trên | Test seed, migration và khởi động |
| `packages/core/test/fixtures.ts`, `apps/server/test/idempotency.test.ts`, `packages/core/test/menu-catalog.test.ts` (và mọi test chèn nhóm, món hay nguyên liệu trực tiếp) | U1, U2 | Ghi `nameKey` bằng hàm `nameKey` dùng chung khi chèn; nếu không, từ dòng thứ hai khóa `''` vi phạm chỉ mục duy nhất của migration 0002 (U2 đã gặp và sửa tương tự với bàn) | `bun test` toàn bộ xanh sau migration |

## Tài nguyên dùng chung mới hoặc dùng chung thêm

- **`data/uploads/`:** thêm tiền tố `dish-` cạnh `logo-` (U2). Mỗi khối chỉ xóa file của tiền tố mình (`purgeOrphans` theo tiền tố). Tới 1 GB ở trường hợp xấu nhất (NFR8.9). Không nằm trong `VACUUM INTO`: sao chép tay khi sao lưu hay chuyển máy.
- **`BODY_LIMITS`, `TOO_LARGE_AS_FIELD`, `UPLOAD_PREFIXES`, `UPLOAD_EXTENSIONS`:** bốn bảng trong `@app/contracts` mà ApiLayer, phục vụ file, dọn file và test cùng đọc; thêm một route tải file lớn khác (ví dụ U6 hay U7) là thêm một dòng vào mỗi bảng.
- **`nameKey()`:** một hàm cho bàn, món, nhóm, nguyên liệu, dùng ở lúc ghi và ở `ensureNameKeys`.
- **`discountPct()`:** một hàm cho máy chủ và giao diện.
- **`CHANNEL_ROLES` và kênh SSE:** không đổi; U3 chỉ phát vào kênh có sẵn.

## Thiết kế giao diện, nền tảng và thời gian (NFR9.3, NFR10.3, NFR11.3, NFR13.3)

- **NFR9.3:** M4, M5, M6 dùng bố cục một cột co giãn của `packages/ui` (bảng chuyển thành thẻ xếp dọc dưới 640 px), nút và hàng thao tác cao ≥ 44 px dùng lớp kích thước chung của U1 và U2, không vùng cuộn ngang. Thẻ món C1 đủ nhãn dùng một tay trên điện thoại.
- **NFR10.3:** ô nhập dùng thành phần `Field` chung của U2 (`label` gắn `htmlFor`, lỗi ở phần tử `aria-describedby` ngay dưới ô). Sold out và giảm giá có chữ ("Sold out", "-N%"), không chỉ màu hay độ mờ; nút thêm của món Sold out có `aria-disabled`. Mọi ô, nhãn và lỗi có `data-testid`.
- **NFR11.3:** chọn ảnh bằng `<input type="file" accept="image/jpeg,image/png,image/webp">` gốc, không thư viện kéo thả; xem trước bằng `URL.createObjectURL`. Chạy trên Chrome máy tính, Safari iOS 17+, Chrome Android 13+.
- **NFR13.3:** giá hiện qua `formatMoney()` của U1 (VND nguyên); `discountPct` số nguyên từ hàm chung; thời điểm lưu theo `clock.ts` của U1.

## Phạm vi ảnh hưởng

- Lỗi trong thao tác quản trị menu của U3 không làm dừng ca phục vụ; chỉ ảnh hưởng chính thao tác đó. Tải ảnh chạy ngoài khóa ghi SQLite nên không chặn bếp.
- `GET /menu` là đường duy nhất U3 có thể làm chậm hay hỏng với khách; nó được che bởi test 200 món (p95 ≤ 300 ms, ba câu cố định) và chạy lại `latency-report` của U1.
- Các thay đổi lên code U1 và U2 (`writeTx`, `pipeline.ts`, `app.ts`, `uploads.ts`, `toDish`, `listOnSale`, `server.ts`, `seed.ts`, migration và khóa tên) là chỗ duy nhất U3 có thể gây hồi quy; chúng được che bởi `bun run verify` và e2e lát cắt của U1 cộng test của U2, tất cả phải xanh sau thay đổi.
- Migration là việc rủi ro cao nhất: có sao lưu `VACUUM INTO` ngay trước, kiểm trùng trước khi sao lưu và `ensureNameKeys` dừng toàn bộ nếu một bảng trùng, nên cơ sở dữ liệu hoặc nguyên vẹn hoặc quay lui được từ bản sao lưu.
