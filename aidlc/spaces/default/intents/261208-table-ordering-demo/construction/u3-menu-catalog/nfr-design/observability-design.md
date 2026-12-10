# Thiết kế quan sát — U3 `u3-menu-catalog`

Nguồn: `observability-requirements.md` của U3 (NFR14.13–NFR14.16), `rules.md` (BR15.9) và nền của U1 và U2 (`construction/u2-staff-shop-floor/nfr-design/observability-design.md`: logger JSON ra stdout, một dòng mỗi yêu cầu theo route dạng mẫu với `durationMs`, `admin.action` ghi sau commit qua `logAdminAction`, che giá trị theo hậu tố tên khóa). Các trường chuẩn, mức log và cách che của U1 và U2 áp dụng nguyên. Mã đã đọc: `apps/server/src/api/{admin-log,pipeline,app}.ts`, `packages/core/src/staff-access/admin.ts` (`AdminActionInfo`), `apps/server/src/server.ts`.

## 1. Dòng `admin.action` cho thao tác của U3 (NFR14.13)

Cơ chế giữ nguyên: lõi trả `adminAction: AdminActionInfo` trong `RouteResult`; `runRoute` gọi `logAdminAction` **sau commit** và chỉ khi `status < 400`, nên thao tác hoàn tác hay bị từ chối không để lại dòng. U3 không thêm trường mới vào `AdminActionInfo` (đã có `action`, `targetId`, `before`, `after`, `fields`); chỉ thêm giá trị `action`, và kiểu `action` được thu hẹp thành một union `MenuAction` ở `packages/core/src/menu-catalog/` để lỗi chính tả bị `tsc` bắt.

| `action` | Khi nào | Trường thêm (không có nội dung nhạy cảm) |
|---|---|---|
| `dish.create` | tạo món | `targetId` = `dishId` |
| `dish.update` | sửa món có thay đổi | `targetId`, `fields` = **tên** các trường đổi (`name`, `sellingPrice`, ...) |
| `dish.delete` | xóa hẳn (chưa từng đặt, không còn trong giỏ) | `targetId` |
| `dish.archive` | xóa mà lưu trữ (BR15.6) | `targetId` |
| `dish.image.put` | đặt hoặc thay ảnh | `targetId` |
| `dish.image.delete` | gỡ ảnh khi có ảnh | `targetId` |
| `dish.availability` | đổi `soldOut` hoặc `hidden` có thay đổi | `targetId`, `fields` = tên cờ đổi, `after` = `"soldOut=true,hidden=false"` (chỉ các cờ đổi) |
| `category.create`, `category.update` | tạo, đổi tên nhóm | `targetId` |
| `category.move` | đổi thứ tự có thay đổi | `targetId`, `after` = `"up"` hoặc `"down"` |
| `category.delete` | xóa (lưu trữ) nhóm | `targetId` |
| `ingredient.create`, `ingredient.update`, `ingredient.delete` | thao tác nguyên liệu | `targetId` |

- Cả `dish.delete` và `dish.archive` đều do lõi quyết định trong giao dịch (`reliability-design.md` mục 1) và trả đúng một trong hai trong `adminAction`; màn hình vẫn nhận kết quả như nhau ("Dish removed").
- Thao tác không đổi gì (đặt cờ về giá trị đang có, `move` ở đầu hoặc cuối danh sách, `DELETE` ảnh khi không có ảnh, `PATCH` không đổi trường nào) trả 200 và **không** ghi `admin.action`, cùng quy ước `clearLogo` của U2.
- `actorId` do `logAdminAction` điền từ `ctx.actor.id` (id người thao tác đọc lại trong giao dịch). Dòng không bao giờ có: nội dung ảnh, tên file ảnh, tên hay mô tả của món, tên nhóm, tên nguyên liệu, đơn vị, giá trị giá. Chỉ có id, tên trường và tên cờ.
- Test (NFR14.13): sink của `Logger` bắt dòng cho từng thao tác trong bảng, kiểm `action`, `targetId`, `actorId`, và quét mọi dòng bắt được để khẳng định không có chuỗi giá trị thử đánh dấu (tên món thử, mô tả thử, tên file ảnh).

## 2. Lỗi từ chối vẫn truy được (NFR14.14)

- `NAME_TAKEN` (409), `CONFLICT_IN_USE` (409) và `VALIDATION_FAILED` ở ô ảnh vẫn đi qua dòng yêu cầu chuẩn của U1 (`status`, `errorCode`, `requestId`, `route`): route có Idempotency (POST) lưu lỗi 4xx thành kết quả và `runRoute` đặt `meta.errorCode` từ `result.body.code`; route `idempotency: false` ném `DomainError` và nhánh `catch` đặt `meta.errorCode`. Lỗi quá lớn do `app.ts` bước 1 đặt `meta.errorCode = error.code` (`VALIDATION_FAILED` cho hai route ảnh). Không code mới ngoài việc **thêm `NAME_TAKEN` vào danh sách mã lỗi** (`ERROR_CODES`, bảng trạng thái 409, thông điệp mặc định "This name is taken." trong `errors.ts`; từng thực thể truyền thông điệp riêng, `security-design.md` mục 5) để `errorCode` của dòng nhật ký khớp kiểu `ErrorCode`.
- Mức: mọi 4xx ở mức info như NFR14.5 của U1; không dòng `admin.action`.
- Test: mỗi lỗi (`NAME_TAKEN` cho món, nhóm, nguyên liệu; `CONFLICT_IN_USE` cho nhóm và nguyên liệu; ảnh sai kiểu và ảnh quá lớn) sinh đúng một dòng `request` có `errorCode` và `requestId` khớp header `X-Request-Id`.

## 3. Dọn ảnh mồ côi (NFR14.15)

`server.ts` hiện gọi `purgeOrphanLogos` và ghi `logger.info("uploads.purged", { count })` khi có file bị xóa. U3 thay bằng vòng lặp qua các tiền tố của `UPLOAD_PREFIXES`:

Ở đây `purgers` là bảng khai báo trong `packages/core/src/uploads/` ánh xạ từng khóa của `UPLOAD_PREFIXES` (`logo`, `dish`) tới hàm dọn của nó (`purgeOrphanLogos` và `purgeOrphanDishImages`, cả hai gọi `purgeOrphans` dùng chung). Hàm của nhóm core trả về `MenuAction` (và `ShopAction`, `AccountAction` ở U2) thay cho `string`, để một lỗi gõ tên thao tác bị bắt khi biên dịch.

```ts
for (const [key, prefix] of Object.entries(UPLOAD_PREFIXES)) {
  const removed = purgers[key](database.db, uploadsDir, (m) => logger.warn(m));
  if (removed.length > 0) logger.info("uploads.purged", { prefix, count: removed.length });
}
```

Một dòng mỗi tiền tố có file bị xóa, kèm `prefix` (giá trị `"logo-"` hoặc `"dish-"`, không phải tên file) và `count`; không có file thì không ghi gì. Trường `prefix` là trường **thêm** vào dòng đã có của U2 (trường chỉ được thêm). Lỗi xóa một file ghi `warn` (không có tên file hay đường dẫn, cùng quy ước của U2). Test dọn mồ côi bắt dòng này cho `dish-` và cho `logo-`.

## 4. Khóa tên (NFR14.16)

`ensureNameKeys` trả `{ updated, duplicates }` (cấu trúc theo thực thể, `reliability-design.md` mục 6). Nơi gọi ghi:

- Có dòng đổi khóa: `{ "msg": "name_keys.updated", "level": "info", "updated": <tổng số dòng>, "byEntity": { "category": n, "dish": n, "ingredient": n, "dining_table": n } }`.
- Có trùng và dừng: `{ "msg": "name_keys.conflict", "level": "error", "duplicates": [{ "entity": "dish", "names": ["...", "..."] }] }`. Ở mức `error` và chỉ ở trường hợp dừng (máy chủ từ chối khởi động, `db:migrate` thoát mã lỗi), nên không lặp ở trạng thái bình thường. Tên món, nhóm, nguyên liệu và bàn trùng **được ghi** ở dòng này vì chúng là dữ liệu vận hành của chính Quản lý, không phải bí mật, và người vận hành cần chúng để đổi tên (cùng quy ước thông báo trùng tên bàn của U2); đây là ngoại lệ có chủ ý duy nhất so với quy tắc "không ghi tên" của mục 1.
- Không có dòng đổi và không trùng thì không ghi gì: khởi động bình thường không thêm một dòng.
- `server.ts` ghi bằng `logger`; `scripts/db-migrate.ts` và `scripts/demo.ts` không có logger nên in cùng dòng JSON bằng `console.log(JSON.stringify({ msg, ... }))`, đủ để người vận hành đọc và đủ để test bắt.
- Test migration bắt dòng cho hai kịch bản: khóa đổi (NFC và hoa thường) và trùng.

## 5. Số đo, cảnh báo, bảng điều khiển

Không thêm số đo, cảnh báo hay bảng điều khiển cho U3. `latency-report` của U1 tự có các route mới. Một cảnh báo hữu ích có sẵn: `GET /menu` không kiểm tồn tại file ảnh (tránh 200 lần `stat`), nên không có cảnh báo "ảnh thiếu" theo từng yêu cầu; giao diện tự thay bằng ô chữ cái đầu (`performance-design.md` mục 6) và `GET /uploads/:file` ghi 404 trong dòng yêu cầu chuẩn, đủ để truy ra một ảnh thiếu.
