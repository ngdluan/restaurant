# Thiết kế bảo mật — U3 `u3-menu-catalog`

Nguồn: `security-requirements.md` của U3 (NFR6.17–NFR6.22, NFR7.5), `rules.md` (BR15.4, BR15.5, BR15.9), nền bảo mật của U1 (chuỗi ApiLayer 7 bước) và của U2 (`construction/u2-staff-shop-floor/nfr-design/security-design.md`: `BODY_LIMITS`, `readLimited`, `RouteDef.bodyKind/prepare/cleanup`, `sniffImage`, `UPLOAD_PREFIXES`, `serveUpload`). Chuỗi 7 bước, cookie, bộ lọc nhật ký của U1 và các cơ chế tải file của U2 không đổi; mục này ghi phần U3 thêm hoặc tổng quát hóa, kèm tên file và hàm Code Generation sẽ sửa.

## 1. Phân quyền theo vai trò (NFR6.17, BR15.5, BR15.9)

- **Bảng `x-roles`** (`packages/contracts/src/roles.ts`) là nguồn duy nhất. `X_ROLES` đã có các route nhóm, món, nguyên liệu và `PATCH /dishes/{dishId}/availability`. U3 **thêm hai dòng**: `"PUT /admin/dishes/{dishId}/image": ["SA", "M"]` và `"DELETE /admin/dishes/{dishId}/image": ["SA", "M"]` (vì `X_ROLES` dùng `satisfies`, `OperationId` tự mở rộng và `defineRoute` bắt buộc đúng khóa). Cập nhật cùng lúc bảng `x-roles` và đoạn paths của `contract-summary.md`. Test phân quyền sinh từ chính bảng này (mọi vai trò × mọi route admin của U3, cộng khách và chưa đăng nhập).
- **Bước 5 của ApiLayer** (`authorize` trong `pipeline.ts`) chặn thô theo bảng. Lớp thứ hai nằm trong lõi: hàm `assertAdmin(actor)` (Manager hoặc SuperAdmin, nhân viên) được **trích ra** `packages/core/src/admin-guard.ts` từ bản cục bộ trong `floor-plan/admin.ts` để U2 và U3 dùng chung một bản, và mọi hàm ghi của MenuCatalog gọi nó **bên trong `writeTx`**, sau khi `runRoute` đã đọc lại actor trong giao dịch (NFR5.1 của U1; mục 5 của `reliability-design.md`). Người vừa bị hạ vai trò mất quyền từ yêu cầu kế tiếp.
- **Route availability** `PATCH /dishes/{dishId}/availability` (SA, M, W): quyền gửi từng cờ do hàm thuần `canSetHidden(role): boolean` trong `packages/core/src/menu-catalog/availability.ts` quyết định (`SuperAdmin` hoặc `Manager`: true; `Waiter`: false). `setAvailability(tx, actor, dishId, body)` chạy: (1) `body.hidden !== undefined && !canSetHidden(actor.role)` thì ném `FORBIDDEN` **trước khi đọc món**, nên Waiter gửi `hidden` bị 403 dù món có hay không và dù giá trị trùng giá trị hiện có (BR15.5: "gửi hidden" là bị từ chối cả yêu cầu, không đổi gì); (2) đọc món, món không có hoặc đã lưu trữ thì `NOT_FOUND`. Thứ tự này không lộ sự tồn tại của món cho Waiter qua mã lỗi.
- Khách (`device`) và Kitchen bị bước 5 chặn bằng 403 cho mọi route trên vì không có trong bảng.
- Route `auth: "staff"` cho mọi route admin của U3; riêng availability cũng `auth: "staff"` (khách không có trong bảng).

## 2. Giới hạn thân và đổi lỗi quá lớn theo từng route (NFR6.20, NFR6.16)

Hiện trạng đã đọc: `app.ts` bước 1 so `Content-Length` với `limitForRequest(...).limit`, và khi quá lớn **cứng mã** `key === "PUT /admin/shop/logo" ? logoTooLarge() : PAYLOAD_TOO_LARGE`; `routes.ts` route logo bắt `PAYLOAD_TOO_LARGE` từ `readLimited` rồi đổi bằng `logoTooLarge()`. U3 không thêm nhánh `if` thứ hai ở hai chỗ đó mà đưa quy tắc vào một bảng:

| Thay đổi | Ở đâu |
|---|---|
| `DISH_IMAGE_MAX_BYTES = 5 * 1024 * 1024`, `DISH_IMAGE_BODY_BYTES = DISH_IMAGE_MAX_BYTES + 64 * 1024`, `DISH_IMAGE_ERROR_TOO_LARGE`, `DISH_IMAGE_ERROR_TYPE` (hai thông điệp của BR15.4) | `packages/contracts/src/index.ts`, cạnh `LOGO_*` |
| `HARD_BODY_CAP` 4 MB thành 6 MB | `packages/contracts/src/index.ts`; `Bun.serve({ maxRequestBodySize })` trong `server.ts` đã đọc hằng này nên không sửa thêm, chỉ cập nhật chú thích |
| `BODY_LIMITS["PUT /admin/dishes/{dishId}/image"] = DISH_IMAGE_BODY_BYTES` | cùng file |
| Bảng mới `TOO_LARGE_AS_FIELD: Record<string, { field: string; message: string }>` khóa `"METHOD routeTemplate"`: `"PUT /admin/shop/logo"` → `{ field: "logo", message: LOGO_ERROR_MESSAGE }`; `"PUT /admin/dishes/{dishId}/image"` → `{ field: "image", message: DISH_IMAGE_ERROR_TOO_LARGE }` | cùng file |
| Hàm `tooLargeError(key: string \| null): DomainError` thay `logoTooLarge()`: có dòng trong bảng thì `VALIDATION_FAILED` với `fields[field] = message`, không thì `PAYLOAD_TOO_LARGE` | `apps/server/src/api/limited-body.ts` (`logoTooLarge` bị xóa, hai chỗ gọi cập nhật) |
| `app.ts` bước 1: `const error = tooLargeError(key)` (key đã do `limitForRequest` trả); bỏ so sánh chuỗi cứng | `apps/server/src/api/app.ts` |
| Route logo và route ảnh món bắt `PAYLOAD_TOO_LARGE` của `readLimited` và ném `tooLargeError(<key của chính route>)` | `routes.ts` (logo) và `menu-routes.ts` (ảnh món) |

Ba lớp (giữ nguyên tinh thần NFR6.16 của U2) với số mới:

1. Giao diện M5 chặn file > 5 MB hoặc sai kiểu trước khi gửi (mục 6 và `performance-design.md` mục 6).
2. Thân trong khoảng (5 MB + 64 KB, 6 MB] tới được ApiLayer: `Content-Length` > giới hạn của route thì bước 1 trả 400 `VALIDATION_FAILED` `fields.image`; thân chunked không có `Content-Length` bị `readLimited` cắt ở 5 MB + 64 KB và đổi thành cùng lỗi. Thân từ 5 MB đến 5 MB + 64 KB thì `prepare` kiểm `bytes.byteLength > DISH_IMAGE_MAX_BYTES` và trả cùng lỗi `fields.image` (thông điệp "5 MB or smaller").
3. Thân > 6 MB bị Bun trả 413 trơn trước ApiLayer; không đổi được, nên lớp 1 là cách duy nhất Quản lý thấy lý do.

Mọi route khác giữ 64 KB. Bốn test biên của NFR6.20 chạy từ một bảng dữ liệu: 5 MB + 1 byte (400 ảnh), 5 MB + 64 KB + 1 byte (400 ảnh), 6 MB + 1 byte (413), 65 KB vào route thường (413).

**`RouteDef`** (`pipeline.ts`): mở rộng `bodyKind?: "json" | "multipart" | "raw"`; `raw` nghĩa là thân là byte thô do `prepare` tự đọc. `runRoute` đổi điều kiện đọc thân từ `route.bodyKind !== "multipart"` thành `(route.bodyKind ?? "json") === "json"`, nên mọi kiểu không phải JSON đều bỏ `readBody` và `validate`. Hành vi của `multipart` (logo) không đổi.

## 3. Kiểm tra và lưu ảnh món (NFR6.18, NFR6.14, BR15.4)

Hàm đọc chữ ký ảnh và mọi thao tác file được **tổng quát hóa** thành mô-đun `packages/core/src/uploads/` mà logo và ảnh món cùng dùng, để không có hai bản sao:

| Hàm | Việc |
|---|---|
| `sniffImage(bytes, allowed: readonly ImageExt[]): ImageKind \| null` | Đọc chữ ký PNG, JPEG, WebP và (chỉ khi `svg` nằm trong `allowed`) SVG. Logo truyền `UPLOAD_EXTENSIONS.logo` (có `svg`), ảnh món truyền `UPLOAD_EXTENSIONS.dish` (không `svg`): một SVG gửi lên route ảnh món trả `null`, tức bị từ chối ở ô ảnh |
| `writeUploadFile(prefix, bytes, ext, uploadsDir): { fileName }` | Sinh `<prefix><32 hex>.<ext>` từ 128 bit ngẫu nhiên, ghi `.tmp` rồi `renameSync` |
| `removeUploadAfterCommit(tx, uploadsDir, prefix, fileName)` | Kiểm `fileName` khớp mẫu của đúng tiền tố, dựng đường dẫn bằng `join` và kiểm `startsWith(base + sep)`, rồi đẩy `rmSync` vào `tx.afterCommit` |
| `purgeOrphans(uploadsDir, prefix, keep, warn)` | Dọn mồ côi theo tiền tố (`reliability-design.md` mục 3) |

`packages/core/src/shop-profile/logo.ts` (`prepareLogo`, `cleanupLogo`, `setLogo`, `clearLogo`, `purgeOrphanLogos`) được viết lại để gọi các hàm này, với hành vi và test của U2 giữ nguyên. `UPLOAD_PREFIXES = { logo: "logo-", dish: "dish-" }` và bảng mới `UPLOAD_EXTENSIONS = { logo: ["png","jpg","webp","svg"], dish: ["png","jpg","webp"] }` nằm trong `@app/contracts`.

`prepare` của `PUT /admin/dishes/{dishId}/image` (chạy sau `authenticate` và `authorize`, trước giao dịch, nên khách chưa đăng nhập không đẩy được 5 MB vào bộ nhớ):

1. `readLimited(request, bodyLimitFor("PUT", "/admin/dishes/{dishId}/image"))`; `PAYLOAD_TOO_LARGE` thì đổi thành `tooLargeError` (mục 2). **`Content-Type` của yêu cầu bị bỏ qua hoàn toàn** (BR15.4); không đòi `image/*`.
2. Rỗng hoặc `byteLength > DISH_IMAGE_MAX_BYTES` thì ném `VALIDATION_FAILED` `fields.image`.
3. `sniffImage(bytes, UPLOAD_EXTENSIONS.dish)` là `null` thì ném `fields.image` với `DISH_IMAGE_ERROR_TYPE` ("Image must be JPEG, PNG or WebP.").
4. Kiểm nhanh, chỉ đọc, rằng `dishId` trong đường dẫn trỏ tới món chưa lưu trữ (`readTx`); không có thì `NOT_FOUND` **trước khi ghi 5 MB xuống đĩa**. Việc kiểm có thẩm quyền nằm lại trong `write` (mục 1 của `reliability-design.md`), vì giữa `prepare` và giao dịch món có thể bị xóa.
5. `writeUploadFile("dish-", bytes, kind.ext, uploadsDir)` và trả `{ fileName, uploadsDir }` làm `ctx.prepared`.

Tên file không bao giờ lấy từ tên người dùng (không có multipart nên không có `filename`), nên `../` hay NUL không có đường vào; đuôi lấy từ định dạng thật. Bảng test của NFR6.18: file PNG đổi đuôi `.jpg` (nhận, đuôi lưu theo định dạng thật `.png`), 5 MB + 1 byte, BMP, SVG, GIF, tên chứa `../` (không ảnh hưởng vì không dùng tên), thân rỗng, `Content-Type: text/plain` với byte PNG hợp lệ (nhận).

## 4. Phục vụ ảnh: mẫu tên theo tiền tố (NFR6.19, NFR6.15)

`apps/server/src/api/uploads.ts` hiện dựng một biểu thức chính quy chung `^(?:logo-)[0-9a-f]{32}\.(png|jpg|webp|svg)$`; thêm `dish-` vào đó sẽ cho `dish-<hex>.svg` đi qua. Thay bằng hàm `parseUploadName(name): { prefixKey, ext } | null` đọc từ hai bảng `UPLOAD_PREFIXES` và `UPLOAD_EXTENSIONS`:

1. Khớp `^([a-z]+-)([0-9a-f]{32})\.([a-z]+)$`; tiền tố phải là một giá trị của `UPLOAD_PREFIXES` (tìm ngược ra `prefixKey`), đuôi phải nằm trong `UPLOAD_EXTENSIONS[prefixKey]`. `logo-<hex>.svg` được phục vụ, `dish-<hex>.svg` là `null` thì 404.
2. Phần còn lại của `serveUpload` không đổi: giải mã phần trăm rồi kiểm mẫu (nên `..`, `%2e%2e`, `/`, `\`, NUL đều không khớp mẫu và trả 404), `join` cộng kiểm `startsWith(base + sep)`, `Content-Type` suy từ đuôi qua `MIME_BY_EXT`, `nosniff`, `Cache-Control: immutable`; CSP sandbox chỉ cho `svg` (nên chỉ logo).
3. `UPLOAD_NAME` (biểu thức đang được export) bị thay bằng `parseUploadName`; các test của U2 về mẫu tên đổi sang hàm mới, không đổi kỳ vọng.

Test (NFR6.19): `dish-<32hex>.jpg|png|webp` trả 200 khi file có thật; `dish-<hex>.svg` 404; `dish-` với hex 31 hoặc 33 ký tự 404; `..%2f` 404; tên `logo-` vẫn như cũ.

## 5. Kiểm tra đầu vào ở máy chủ (NFR6.22, BR15.1, BR15.3, BR15.8)

- Schema thân (TypeBox, `@app/contracts/src/schemas.ts`) chỉ khai **kiểu** (`CreateDishBodySchema`, `PatchDishBodySchema`, `CreateCategoryBodySchema`, `PatchCategoryBodySchema` có `name?` và `move?: "up" | "down"`, `CreateIngredientBodySchema`, `PatchIngredientBodySchema`, `AvailabilityBodySchema`); khoảng giá trị và độ dài nằm trong lõi (`validateDishInput`, `validateCategoryName`, `validateIngredientInput` trong `packages/core/src/menu-catalog/`), vì tên phải được cắt khoảng trắng đầu cuối **trước** khi đếm ký tự (BR15.1) và mọi lỗi của một lần lưu phải trả cùng lúc theo từng ô (một `VALIDATION_FAILED` có `fields` đủ ô). Các hàm này chạy bên trong `writeTx` cùng các kiểm tra phụ thuộc dữ liệu (nhóm, nguyên liệu, tên trùng) để không có khoảng hở giữa kiểm và ghi.
- Schema TypeBox giữ mặc định cho phép trường thừa, và **trình xử lý chỉ chép các trường đã biết** (danh sách trắng) từ `ctx.body`. Vì vậy `discountPct`, `embedding`, `nameKey`, `archived`, `everOrdered` do máy khách gửi bị bỏ qua (BR15.3, BR15.8), không bị từ chối: khách hay nhân viên không thể cài giá trị tính toán. `discountPct` luôn do `discountPct(originalPrice, sellingPrice)` (`performance-design.md` mục 2) tính ở máy chủ.
- Giá bán lớn hơn giá gốc: lỗi ở ô giá bán (BR15.3); giá âm, không nguyên hay > 100.000.000: lỗi ở ô tương ứng. Test bảng: `discountPct` giả, giá bán > giá gốc, giá −1, giá 100.000.001, kcal 10.001, tên toàn khoảng trắng, mô tả 501 ký tự.
- `nameKey` không bao giờ nhận từ đầu vào: lõi tính bằng hàm dùng chung `nameKey(name)` (`reliability-design.md` mục 6).

## 6. Chữ do Quản lý nhập hiện ra màn khách (NFR6.21)

- Mọi nơi hiện tên món, mô tả, tên nhóm, tên nguyên liệu, đơn vị (C1, C2, M4, M5, M6) dùng nút văn bản của React, không bao giờ `dangerouslySetInnerHTML` hay `innerHTML`. Giá trị đưa vào thuộc tính (`alt`, `aria-label`, `title`) cũng qua React nên được thoát.
- Máy chủ chỉ cắt khoảng trắng đầu cuối và chuẩn hóa NFC; **không "làm sạch"** nội dung (không bỏ `<`, `>`), vì thoát ở lúc hiển thị là biện pháp chính và việc bỏ ký tự làm đổi dữ liệu người dùng một cách khó đoán.
- Biome (`biome.json`) giữ quy tắc cấm `dangerouslySetInnerHTML` ở `apps/web`; thêm test `apps/web/test/no-raw-html.test.ts` quét `apps/web/src` không có chuỗi `dangerouslySetInnerHTML` hay `.innerHTML =`. Thêm test render C1 và M4 với tên món `"<script>alert(1)</script>"` hiện đúng chữ đó và không có phần tử `<script>` trong cây DOM.
- Ảnh chỉ hiện qua `<img src={dish.imageUrl}>` với `imageUrl` là `/uploads/dish-...` do máy chủ dựng từ tên đã khớp mẫu (mục 3, 4); không có đường nào để một URL do người dùng đặt trở thành `src`.

## 7. Giao diện M5: kiểm trước khi gửi ảnh (NFR6.20 lớp 1, M5)

`DishFormView` kiểm file đã chọn trước khi gọi `PUT .../image`: `file.size > DISH_IMAGE_MAX_BYTES` thì báo "Image must be 5 MB or smaller." ở ô ảnh và không gọi mạng; `file.type` khác rỗng và không thuộc `image/jpeg`, `image/png`, `image/webp` thì báo "Image must be JPEG, PNG or WebP." (một `file.type` rỗng không bị chặn ở máy khách; máy chủ đọc chữ ký là phán quyết cuối). `<input type="file" accept="image/jpeg,image/png,image/webp">` gợi ý cho hộp thoại chọn file. Ảnh gửi bằng `fetch(url, { method: "PUT", body: file })` với `Content-Type` do trình duyệt đặt (không ai đọc). Xem trước bằng `URL.createObjectURL(file)` và gọi `URL.revokeObjectURL` khi bỏ chọn hoặc đóng màn. Test render có hai nhánh: file 6 MB bị chặn mà không gọi `fetch`, file BMP bị chặn; trường hợp 413 trơn từ Bun (không có phong bì) được xử lý như lỗi ở ô ảnh.

## 8. Dữ liệu không vào kho mã (NFR7.5)

`data/uploads/` nằm dưới `data/` đã được `.gitignore` của U1 và U2 loại; U3 không thêm khóa, biến môi trường hay bí mật nào. `scan-secrets` giữ nguyên. Không thêm thứ gì cần quét.

## 9. Quyết định không làm

Không quét virus, không biến đổi ảnh (không có bộ giải mã ở máy chủ: ảnh polyglot không thực thi được vì phục vụ nguyên byte với `nosniff` và `Content-Type` suy từ đuôi), không giới hạn tốc độ cho route quản trị món và tải ảnh (chỉ Quản lý trở lên gọi được; rủi ro ở quy mô demo thấp, cùng lý do với U2), không nhật ký kiểm toán bền vững (có `admin.action`, `observability-design.md`). Lý do và phạm vi ở `security-requirements.md`.
