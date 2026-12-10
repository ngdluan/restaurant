# Thiết kế độ tin cậy — U3 `u3-menu-catalog`

Nguồn: `reliability-requirements.md` của U3 (NFR3.3, NFR4.6–NFR4.8, NFR5.3, NFR14.11, NFR14.12) và nền của U1 và U2 (`construction/u2-staff-shop-floor/nfr-design/reliability-design.md`: `writeTx` = `BEGIN IMMEDIATE`, thân giao dịch đồng bộ không `await`, `runRoute` đọc lại actor trong giao dịch, `prepare`/`cleanup`, `tx.afterCommit`, `ensureTableKeys` hai pha, `migrateWithBackup`). Mã đã đọc: `packages/db/src/{index,ensure-table-keys,pre-migration-check,table-name-key}.ts`, `drizzle/0001_u2_staff_shop_floor.sql`, `scripts/db-migrate.ts`, `apps/server/src/{server,bootstrap}.ts`, `apps/server/src/api/{pipeline,idempotency}.ts`, `packages/core/src/shop-profile/logo.ts`.

## 1. Phạm vi giao dịch của từng thao tác ghi (NFR4.6, NFR4.1)

Mọi thao tác ghi của U3 chạy trong **một** `writeTx` của U1, thân đồng bộ; kiểm tra và ghi cùng giao dịch nên hai Quản lý đồng thời bị tuần tự hóa bởi khóa ghi `BEGIN IMMEDIATE`, và chỉ mục duy nhất trên `name_key` là chốt cuối nếu kiểm ở mã sót. Mã nằm ở `packages/core/src/menu-catalog/` (`admin-dishes.ts`, `admin-categories.ts`, `admin-ingredients.ts`, `availability.ts`, `dish-image.ts`). Mỗi hàm nhận `(tx, actor, ...)`, gọi `assertAdmin(actor)` đầu tiên và không có `await`.

| Thao tác | Trong giao dịch (theo thứ tự) |
|---|---|
| Tạo món | `assertAdmin`; `validateDishInput` gom mọi lỗi theo ô (BR15.1, BR15.3); đọc nhóm: phải tồn tại và `archived = 0`; đọc các nguyên liệu bằng **một** `inArray` và kiểm đủ, không trùng, ≤ 30 (BR15.7); tính `nameKey = nameKey(name)` và kiểm trùng trong món chưa lưu trữ (BR15.2); tính `discountPct`; `INSERT`. Trả `{ dish, info: dish.create }` |
| Sửa món | đọc món (không có hoặc đã lưu trữ thì `NOT_FOUND`); gộp trường gửi với trường hiện có rồi kiểm như trên (kiểm trùng tên loại trừ chính món); `UPDATE` chỉ các cột đổi, tính lại `discountPct` khi giá đổi; không đổi `imagePath`, `hidden`, `soldOut` (có route riêng) |
| Xóa món (BR15.6) | đọc món (đã lưu trữ thì `NOT_FOUND`); đọc `everOrdered`; **trong cùng giao dịch** `SELECT 1 FROM cart_line WHERE dish_id = ? LIMIT 1`. `everOrdered` hoặc có dòng giỏ thì `UPDATE dish SET archived = 1, image_path = NULL` (lưu trữ, `adminAction: dish.archive`); không thì `DELETE` (`dish.delete`). Cả hai đẩy việc xóa file ảnh cũ vào `tx.afterCommit` qua `removeUploadAfterCommit`. Một lần thêm vào giỏ xen vào không thể chen giữa việc đọc và xóa vì khóa ghi đã giữ từ đầu; khóa ngoại của `cart_line` và `order_item` là lớp chặn cuối nếu thiếu kiểm |
| Đặt hoặc thay ảnh | xem mục 3 |
| Gỡ ảnh | đọc món (đã lưu trữ thì `NOT_FOUND`); có `imagePath` thì `UPDATE` thành `NULL` và xóa file sau commit; không có thì không đổi và không ghi nhật ký |
| Đổi cờ | xem mục 2 |
| Tạo nhóm | `assertAdmin`; kiểm tên (BR16.1) và trùng `nameKey` trong nhóm chưa lưu trữ; `sortOrder = max(sort_order) + 1` trên **mọi** nhóm kể cả đã lưu trữ (BR16.2), danh sách rỗng bắt đầu từ 1; `INSERT` |
| Đổi tên nhóm | kiểm như tạo, loại trừ chính nhóm; `UPDATE name, name_key` |
| Đổi thứ tự nhóm (BR16.3) | đọc **toàn bộ** nhóm chưa lưu trữ `ORDER BY sort_order, category_id`; xác định nhóm, đổi chỗ với nhóm kề theo `move` (đã ở đầu hoặc cuối thì trả danh sách hiện tại, không ghi); đánh lại `sortOrder` 1..n và chỉ `UPDATE` các dòng có giá trị đổi. Đọc cả danh sách và đánh lại số trong một giao dịch nên không có hai nhóm trùng số sau thao tác, và hai thao tác đổi chỗ đồng thời được tuần tự hóa |
| Xóa nhóm (BR16.4) | đếm món `archived = 0` của nhóm (món Hidden và Sold out đều tính); > 0 thì `CONFLICT_IN_USE` với `details.count`; không thì `UPDATE category SET archived = 1`. Món đã lưu trữ vẫn trỏ tới hàng nhóm (hàng không bị xóa nên khóa ngoại giữ) |
| Tạo, sửa nguyên liệu | kiểm tên, đơn vị (BR17.1) và trùng `nameKey` (không có cờ lưu trữ, nên mọi hàng đều tính) |
| Xóa nguyên liệu (BR17.2) | đọc các món `archived = 0` rồi đếm món có id trong `ingredientIds`; > 0 thì `CONFLICT_IN_USE` với `details.count`. Không thì đọc các món `archived = 1`, với món nào chứa id thì `UPDATE ingredient_ids` đã bỏ id (chỉ các dòng đổi), rồi `DELETE ingredient`. **Tất cả trong một giao dịch**, nên không bao giờ còn id treo; ≤ 200 món × 30 phần tử quét trong bộ nhớ |

Lỗi nghiệp vụ ném `DomainError` thì cả giao dịch hoàn tác (route `idempotency: false`) hoặc hoàn tác về savepoint rồi lưu 4xx (route POST có khóa, `idempotency.ts`); lỗi bất ngờ trả 500 `INTERNAL` và không để lại trạng thái nửa vời. Test (NFR4.6): hai yêu cầu đồng thời cùng tên (một 201 một 409 `NAME_TAKEN`), xóa món đồng thời với thêm vào giỏ, ném lỗi giả giữa `DELETE ingredient` và bước gỡ id (không còn thay đổi nào), đổi thứ tự hai lần liên tiếp.

## 2. Sự kiện `dish.availability_changed` và lỗi của bộ nhận sau commit (NFR3.3, NFR3.1, NFR3.2)

**Nơi phát.** Chỉ `setAvailability(tx, actor, dishId, body)` phát sự kiện này (BR15.5); tạo, sửa, xóa hay lưu trữ món và xóa nhóm **không** phát (chủ ý, `functional-spec.md`: khách thấy ở lần tải menu kế tiếp). Hàm: kiểm quyền (`security-design.md` mục 1), đọc món, tính cờ mới; không có cờ nào khác giá trị hiện có thì trả 200 mà **không** `UPDATE`, không phát, không `admin.action`. Có đổi thì `UPDATE` rồi `emit(tx, "dish.availability_changed", channels, { dishId, soldOut, hidden })` với **cả hai cờ hiện tại** (không chỉ cờ vừa đổi, để máy khách không phải ghép).

**Kênh.** `channels = ["staff", ...openSessionChannels]`, với `openSessionChannels` từ **một** câu `SELECT session_id FROM table_session WHERE status = 'open'` trong cùng giao dịch, mỗi id thành `session:<id>` (`sessionChannel`). Không có kênh `menu` chung: U1 chỉ có `kitchen`, `staff` và `session:<id>` (`events.ts`), và điện thoại khách chỉ nghe kênh phiên của mình. Phiên mở sau commit lấy menu mới qua `GET /menu`, nên không bỏ sót.

**Thời điểm.** `emit` chỉ đẩy vào `tx.events`; `writeTx` phát chúng **sau commit** (`sink(tx.events.splice(0))`), và `savepoint` bỏ sự kiện khi hoàn tác. Nên hoàn tác không phát gì. Đường phát: `writeTx` rồi sink rồi `Realtime.publish` rồi SSE tới điện thoại, mọi bước trong bộ nhớ, nên ≤ 2 giây (NFR3.3, cùng NFR3.1 và NFR3.2 của U1) có nhiều biên độ. Khi đổi `soldOut` hay `hidden`, giao diện C1 cập nhật cục bộ nếu đủ dữ liệu (`hidden = true` thì gỡ thẻ, `soldOut` thì đổi cờ) và chỉ gọi lại `GET /menu` (gom một lần, hoãn 300 ms) khi `hidden` về `false` cho món chưa có trong bộ nhớ. Nối lại SSE làm C1 gọi lại `GET /menu` (không giữ trạng thái cũ).

**Khoảng hở đã biết của U2 và quyết định cho U3.** `AppDatabase.writeTx` gọi `this.sink(...)` sau commit mà **không bắt lỗi**; nếu sink ném, `writeTx` ném lỗi dù dữ liệu đã commit, `runRoute` trả 500 `INTERNAL`, và vì vòng `afterCommit` nằm sau dòng gọi sink nên việc xóa file ảnh cũ bị bỏ qua (file mồ côi chờ lần khởi động sau). Trong chương trình thật `bootstrap.ts` đã bọc `realtime.publish` bằng `try/catch` và ghi `realtime.publish failed`, nên khoảng hở chỉ lộ ra với sink khác (test, hoặc lỗi mới trong bọc đó). Hậu quả với U3 đáng kể hơn U2 vì mọi thao tác ảnh và availability đều dựa vào hai bước sau commit. **Quyết định: không chấp nhận 500 sau commit cho route U3; sửa tại `writeTx`** (một thay đổi nhỏ trong `packages/db/src/index.ts`, thuộc Code Generation của U3, ghi vào `memory.md` của stage đó):

```ts
// sau khi commit
try { if (events.length > 0 && this.sink) this.sink(events); }
catch (error) { this.onSinkError?.(error); }          // đã commit: không đổi kết quả của yêu cầu
finally { for (const run of tx.afterCommit.splice(0)) { try { run(); } catch {} } }
```

`setEventSink(sink, onError?)` nhận thêm `onError`; `bootstrap.ts` truyền một hàm ghi `realtime.publish failed` và **bỏ `try/catch` quanh `realtime.publish` của nó**, để dòng log này chỉ có một chủ (`onError`) và không ghi hai lần; `setEventSink(null)` xóa cả `onError`. Không mất tín hiệu lỗi. Hệ quả: (a) sink ném thì yêu cầu vẫn nhận phản hồi thật của thao tác (200 hoặc 201), (b) `afterCommit` (xóa file ảnh cũ) luôn chạy, (c) một sự kiện bị mất chỉ làm điện thoại khách thấy cờ cũ đến lần nối lại hoặc tải menu kế tiếp, đúng với đặc tả "nối lại lấy lại menu hiện tại". Test: một sink ném (i) `PATCH availability` vẫn 200 và trạng thái đã đổi, (ii) `PUT` ảnh vẫn 200 và file ảnh cũ đã bị xóa, (iii) dòng nhật ký `realtime.publish failed` có mặt. Phương án bỏ: để nguyên như U2 và chỉ dựa vào `try/catch` của `bootstrap.ts` (mong manh: một sink khác là đủ để biến thao tác thành công thành 500 và để lại file mồ côi); trả 202 khi sink lỗi (đổi hợp đồng không cần thiết).

## 3. Ảnh món: ba pha và dọn mồ côi (NFR4.7, NFR4.4)

Cùng mẫu ba pha của logo (U2), dùng hàm dùng chung của `packages/core/src/uploads/` (`security-design.md` mục 3):

1. **`prepare` (ngoài giao dịch):** đọc thân, kiểm kích thước và chữ ký, kiểm món tồn tại (chỉ đọc), ghi `dish-<hex>.<ext>.tmp` rồi `renameSync` (nguyên tử trong cùng thư mục). Lỗi ở đây ném trước khi có gì đổi; lỗi ghi file xóa `.tmp` rồi ném.
2. **`write` (trong `writeTx`):** `setDishImage(tx, actor, dishId, prepared)`: đọc lại món (đã bị xóa hay lưu trữ giữa chừng thì `NOT_FOUND`), `UPDATE dish SET image_path = <tên mới>`, đẩy `removeUploadAfterCommit(old)` vào `tx.afterCommit`. Trả `adminAction: dish.image.put`.
3. **Sau commit:** xóa file cũ (lỗi xóa bị `writeTx` nuốt, không ảnh hưởng kết quả).

`runRoute` gọi `route.cleanup(ctx.prepared)` khi `write` hoặc commit ném lỗi (`pipeline.ts`: nhánh `catch` quanh `runIdempotent`), hoặc khi kết quả có `status >= 400`: file mới bị xóa và ảnh hiện tại giữ nguyên. `cleanup` của route ảnh món gọi hàm xóa theo `{ fileName, uploadsDir }`, không ném. Vì route dùng `idempotency: false` nên một `DomainError` từ `write` được ném thẳng và đi qua nhánh `catch` đó.

**Thứ tự an toàn khi tải ảnh mới đè ảnh cũ:** file mới đã nằm trên đĩa trước khi `imagePath` đổi; ảnh cũ chỉ bị xóa sau commit; nên tại mọi thời điểm `imagePath` trỏ tới một file có thật (trừ khi đĩa bị can thiệp ngoài). Test (NFR4.7): giả lỗi `writeFileSync` (không file nào còn lại, `imagePath` giữ), giả lỗi trong `write` (file mới bị xóa, ảnh cũ còn), giả lỗi commit, thành công (file cũ bị xóa, file mới còn).

**Dọn mồ côi khi khởi động.** `purgeOrphanDishImages(db, uploadsDir, warn)` là bản mỏng của `purgeOrphans(uploadsDir, "dish-", keep, warn)` trong mô-đun dùng chung; `keep` là tập mọi `dish.image_path` khác rỗng **của mọi món kể cả đã lưu trữ** (món lưu trữ có `image_path` rỗng theo BR15.6, nên tập này thực tế là ảnh của món đang dùng; chọn "mọi món" để một dòng dữ liệu cũ vẫn giữ ảnh của nó). File xóa là mọi file khớp `^dish-[0-9a-f]{32}\.[a-z]+(\.tmp)?$` không nằm trong `keep` (kể cả `.tmp` dở dang). `server.ts` gọi nó **cùng điều kiện ghép đôi** với `purgeOrphanLogos` (`uploadsPaired`, `server.ts`), nên test dùng thư mục tạm không bao giờ đụng `data/uploads/` thật. Mỗi hàm chỉ chạm đúng tiền tố của mình, nên ảnh món không bị `purgeOrphanLogos` xóa nhầm và ngược lại (test: thư mục có cả `logo-` và `dish-` mồ côi, mỗi hàm chỉ xóa phần của mình).

## 4. Gửi lại và Idempotency (NFR4.8, NFR4.5, NFR4.2)

- `POST /admin/dishes`, `POST /admin/categories`, `POST /admin/ingredients` dùng cơ chế Idempotency theo hợp đồng của U1 (khóa `Idempotency-Key`, băm thân, savepoint): gửi lại cùng khóa trả cùng kết quả đã lưu, không tạo bản ghi thứ hai (`runIdempotent` trong `idempotency.ts` đã lo; U3 chỉ không đặt `idempotency: false` cho ba route này). Thân POST món không chứa bí mật, nên lưu `responseBody` là bản phản hồi `AdminDishView` thông thường.
- `PUT` và `DELETE` ảnh, `PATCH` món, nhóm, nguyên liệu, `PATCH availability`, `DELETE` món, nhóm, nguyên liệu đều đặt `idempotency: false` (không cần header, không ghi bảng khóa; cùng lý do U2: không để thân 5 MB trong bảng khóa, và các thao tác này idempotent theo **trạng thái cuối**). Gửi lại `PUT` ảnh cho cùng ảnh cuối cùng giống nhau về kết quả nhưng tên file đổi (mỗi lần `prepare` sinh tên mới và xóa tên cũ); NFR4.8 hiểu theo trạng thái cuối. Gửi lại `DELETE` món đã xóa trả 404 (trạng thái cuối vẫn là "không còn"); giao diện coi 404 sau khi xóa là thành công.
- NFR4.2 (U1: lỗi một thao tác không làm dừng ca phục vụ): lỗi bất ngờ ở một thao tác của U3 trả 500 `INTERNAL` như mọi route, không ảnh hưởng đơn đang chạy; `prepare` chạy ngoài khóa ghi nên tải 5 MB không chặn bếp.

## 5. Quyền mới có hiệu lực ngay (NFR5.3, NFR5.2)

`runRoute` đọc lại actor **trong** `writeTx` (`authenticate(..., tx.db)` rồi `authorize`) trước khi gọi `write` cho mọi route `write`, kể cả `idempotency: false` (`runIdempotent` mở giao dịch rồi gọi `write`; `pipeline.ts` đã đọc lại actor trong callback). Vì mọi route admin của U3 là route `write` (ghi) nên người vừa bị hạ khỏi Manager nhận 403 ở thao tác kế tiếp, và Waiter vừa được nâng lên Manager đổi được `hidden` ngay (`canSetHidden` đọc `actor.role` hiện tại). Route đọc (`GET /admin/*`) dùng `handle`, nên chỉ có bước 4 và 5 ngoài giao dịch: một yêu cầu đọc đang bay có thể thấy vai trò cũ cho tới yêu cầu kế tiếp, chấp nhận vì không đổi dữ liệu. Kênh SSE bị thu hồi khi mất quyền theo cơ chế `AccountAccessChanged` và heartbeat của U2 (NFR5.2) mà U3 không đổi. Test (NFR5.3): đổi vai trò rồi gọi lại route admin và route availability với `hidden`.

## 6. Migration và `nameKey` (NFR14.11, NFR14.7, NFR14.1, NFR14.2)

**Hàm khóa dùng chung.** `packages/db/src/table-name-key.ts` đổi thành `name-key.ts` với `nameKey(name)` (trim, NFC, `toLocaleLowerCase("vi")`) và `displayName(name)` (trim, NFC); `tableNameKey` và `tableDisplayName` giữ làm bí danh xuất lại để mã và test của U2 không đổi. `packages/core/src/floor-plan/name-key.ts` (`normalizeTableName`) và mọi hàm ghi của U3 gọi cùng `nameKey`.

**File SQL `drizzle/0002_u3_menu_catalog.sql`** (`drizzle-kit generate` rồi chỉnh tay thứ tự như `0001` của U2; kèm `meta/0002_snapshot.json` và dòng `_journal.json`; `schema/menu-catalog.ts` bỏ `.unique()` của `ingredient.name`, thêm ba cột `nameKey` và ba chỉ mục). Thứ tự bắt buộc theo `entities.md`, mục "Migration của U3":

1. `ALTER TABLE category ADD name_key text DEFAULT '' NOT NULL`; tương tự cho `dish` và `ingredient`;
2. `UPDATE category SET name_key = lower(trim(name))`; tương tự `dish`, `ingredient`;
3. `UPDATE dish SET discount_pct = 0 WHERE discount_pct IS NULL`;
4. `DROP INDEX ingredient_name_unique`;
5. `CREATE UNIQUE INDEX category_active_name_key ON category (name_key) WHERE archived = 0`; `CREATE UNIQUE INDEX dish_active_name_key ON dish (name_key) WHERE archived = 0`; `CREATE UNIQUE INDEX ingredient_name_key ON ingredient (name_key)`.

Điền khóa (bước 2) trước khi tạo chỉ mục (bước 5) là điều làm việc tạo chỉ mục thành công trên dữ liệu đã có nhiều dòng; không chỉ mục nào có ràng buộc `NOT NULL DEFAULT ''` va chạm vì mọi dòng đã có khóa khác rỗng (tên đã bị chặn rỗng từ U1).

**Kiểm trùng trước khi sao lưu.** `pre-migration-check.ts` tổng quát hóa `findDuplicateTableNames` thành `findDuplicateNames(raw): { entity, key, names }[]`, chạy `lower(trim(name))` cho `dining_table` (chưa lưu trữ), `category` (chưa lưu trữ), `dish` (chưa lưu trữ) và `ingredient` (mọi hàng), mỗi bảng bỏ qua nếu `sqlite_master` chưa có (cơ sở dữ liệu mới); `findDuplicateTableNames` giữ làm bọc cho test U2. Trong `migrateWithBackup` chỉ chạy khi còn migration chờ (như U2) và **trước khi sao lưu**: có trùng thì ném `DuplicateNamesError` (đổi tên từ `DuplicateTableNamesError`, thông báo liệt kê thực thể và tên) mà chưa sao lưu hay sửa gì. Khóa gần đúng ASCII này khớp đúng khóa mà bước 2 điền, nên kiểm này chặn trước lỗi tạo chỉ mục ở bước 5.

**`ensureNameKeys(database, only?)`: bước độc lập, idempotent** (`packages/db/src/ensure-name-keys.ts`, tổng quát hóa `ensureTableKeys`). Một danh sách `NAME_KEY_TARGETS` mô tả bốn bảng (`dining_table`, `category`, `dish`, `ingredient`: bảng, cột id, cột tên, cột khóa, cột `archived` hoặc không có); `only` cho phép thu hẹp (test U2 gọi `ensureTableKeys` = `ensureNameKeys(db, ["dining_table"])`). Chạy ở **mỗi** `db:migrate` (kể cả khi không còn migration chờ), `demo` và mỗi lần `startServer`, trước khi nhận yêu cầu:

- Một `writeTx` cho cả bốn bảng. Trước hết tính khóa đầy đủ cho mọi hàng và nhóm theo khóa trong các hàng "đang giữ tên" (chưa lưu trữ; nguyên liệu: mọi hàng). Có hai hàng trùng khóa đầy đủ ở **bất kỳ** bảng nào thì **không sửa gì**, trả `duplicates` (thực thể, khóa, tên) và `db:migrate` thoát mã lỗi, máy chủ từ chối khởi động (như U2): nên hoặc cả bốn bảng được chuẩn hóa hoặc không bảng nào.
- Không trùng thì với mỗi bảng, các hàng có `name_key` khác khóa đầy đủ được cập nhật hai pha: đặt `\u0000<id>` rồi đặt khóa cuối, để chỉ mục duy nhất không thấy hai khóa bằng nhau giữa chừng. Khi mọi khóa đã đúng thì không có thao tác ghi nào, nên chạy lại an toàn.
- Một lần thất bại (trùng) được sửa bằng cách đổi tên bản ghi rồi chạy lại; bước này chạy lại thật, không bị "migration đã áp dụng" che.
- Mọi lần ghi sau đó tính `nameKey` bằng `nameKey()`; chỉ mục ở bước 5 là chốt cuối.

**`migrateAndEnsureKeys`** (đổi tên `ensureKeys` thành `ensureNameKeysAt` hoặc giữ tên, tùy Code Generation, hành vi như trên): thứ tự `findDuplicateNames` (khi có migration chờ) rồi sao lưu `VACUUM INTO` rồi `database.migrate()` rồi `ensureNameKeys`. Cơ chế sao lưu, giữ 10 bản và quay lui của U1 giữ nguyên (NFR14.1, NFR14.2): một migration hỏng có bản sao lưu ngay trước đó. `seed.ts` (`packages/core/src/demo-setup/`) đổi: ghi `nameKey` cho nhóm, nguyên liệu và món, và tìm bản ghi có sẵn theo `nameKey` thay `name` (nếu không thì seed vi phạm `NOT NULL` hoặc tạo bản trùng khóa). Test migration (NFR14.11): hai món trùng tên khác hoa thường (dừng ở bước kiểm trước, chưa sao lưu), hai bản ghi chỉ trùng khi chuẩn hóa NFC hoặc dấu (qua kiểm trước nhưng `ensureNameKeys` dừng, báo tên), chạy hai lần liên tiếp không đổi gì lần hai, và cơ sở dữ liệu mới không lỗi.

## 7. Sao lưu và ảnh thiếu (NFR14.12)

- `VACUUM INTO` của U1 không kèm `data/uploads/`; hướng dẫn vận hành (`infrastructure-specification.md` của U3, stage kế tiếp) ghi rõ: sao lưu, chuyển máy hay khôi phục là sao chép cả thư mục này cùng file `.db`.
- Món có `imagePath` mà file không còn: `GET /menu` vẫn 200 và trả `imageUrl` (không `stat` 200 file mỗi lần, `performance-design.md` mục 1); `GET /uploads/{file}` trả 404 và giao diện thay bằng ô chữ cái đầu qua `onError`. Test: tạo món có `imagePath`, xóa file, `GET /menu` 200, `GET /uploads/...` 404.

## 8. Hạ tầng dùng chung

U3 không thêm tiến trình, hàng đợi hay dịch vụ. Lỗi một thao tác quản trị trả 500 `INTERNAL` và không ảnh hưởng ca phục vụ đang chạy; mọi thay đổi lên code U1 và U2 (`writeTx`, `pipeline.ts`, `app.ts`, `uploads.ts`, `server.ts`, `db-migrate.ts`, `seed.ts`, `toDish`) được che bởi `bun run verify` và e2e của U1, phải xanh sau thay đổi.
