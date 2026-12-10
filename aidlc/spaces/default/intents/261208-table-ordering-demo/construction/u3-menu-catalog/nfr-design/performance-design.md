# Thiết kế hiệu năng — U3 `u3-menu-catalog`

Nguồn: `performance-requirements.md` của U3 (NFR2.10–NFR2.15), `scalability-requirements.md` (NFR8.7), nền của U1 (NFR2.1, NFR2.2, NFR2.4, đo bằng nhật ký và `latency-report`) và của U2 (`construction/u2-staff-shop-floor/nfr-design/performance-design.md`: NFR2.7, `Bun.file` cộng `Cache-Control: immutable`). Mục tiêu và cách đo của U1 và U2 áp dụng nguyên cho route U3 thêm vào; phần dưới là cách đạt các mục tiêu mới. Mã đã đọc để thiết kế: `packages/core/src/menu-catalog/index.ts` (`listOnSale`, `toDish`), `apps/server/src/api/{routes,pipeline,uploads,limited-body}.ts`.

## 1. `GET /menu` cho 200 món: không truy vấn theo từng món (NFR2.10, NFR2.15, NFR2.1, NFR2.2)

Hiện trạng: `listOnSale(db)` chạy hai truy vấn (nhóm, món), lọc nhóm trong bộ nhớ, và `toDish` chỉ có 7 trường. U3 thêm `originalPrice`, `discountPct`, `kcal`, `bestPick`, `ingredients` vào `Dish` (schema `DishSchema` trong `@app/contracts`, trường chỉ được thêm), nên phải nối tên nguyên liệu mà không sinh N+1.

Thiết kế: `listOnSale` vẫn là một hàm đồng bộ chạy trong một lượt đọc nhất quán (`read(...)` của `routes.ts` đã bọc `readTx`), gồm **đúng ba câu `SELECT` độc lập**, không câu nào lặp theo món:

| # | Câu | Ghi chú |
|---|---|---|
| 1 | `category WHERE archived = 0 ORDER BY sort_order, category_id` | Thêm `category_id` làm khóa phụ để thứ tự ổn định khi hai nhóm trùng `sortOrder` (BR16.3) |
| 2 | `dish WHERE hidden = 0 AND archived = 0 ORDER BY name` | Đẩy điều kiện `hidden` và `archived` xuống SQL (U1 đang lọc món ẩn trong SQL, nhóm trong bộ nhớ; giữ như vậy). Lọc món có nhóm đã lưu trữ bằng `Set` id nhóm của câu 1 |
| 3 | `SELECT ingredient_id, name FROM ingredient` | Toàn bảng, tối đa 60 dòng (NFR8.7). Dựng `Map<ingredientId, name>` một lần |

Với mỗi món: `ingredients = row.ingredientIds.map((id) => names.get(id)).filter(isDefined)`. Id không còn trong `Map` (không xảy ra nhờ BR17.2 nhưng phòng dữ liệu cũ) bị bỏ, không ném lỗi, để `GET /menu` không bao giờ hỏng vì một id treo. Chọn đọc toàn bảng nguyên liệu thay cho `WHERE ingredient_id IN (...)` vì (a) 60 dòng nhỏ hơn chi phí dựng danh sách id của 200 món, (b) tránh giới hạn số biến của SQLite khi danh sách id dài, (c) một câu cố định dễ kiểm trong test đếm câu lệnh.

- `toDish` đổi: `originalPrice: row.originalPrice ?? null`, `discountPct: row.discountPct ?? 0` (cột U1 cho phép rỗng; migration điền 0 nhưng chỗ đọc vẫn coi rỗng là 0, `entities.md`), `kcal: row.kcal ?? null`, `bestPick`, `ingredients`. Không tính lại `discountPct` khi đọc: giá trị lưu là nguồn duy nhất, do máy chủ tính lúc ghi (mục 2).
- Sắp xếp giữ cách U1: `ORDER BY name` ở SQL rồi `sort` ổn định theo chỉ số nhóm trong bộ nhớ. Không đổi thứ tự so với U1 để các test của U1 không vỡ.
- Cỡ phản hồi: 200 món có mô tả 500 ký tự và 30 tên nguyên liệu ≈ 150 KB JSON trong trường hợp xấu nhất, ≈ 60 KB thực tế. Không nén, không `ETag`, không bộ nhớ đệm: truy vấn trên SQLite cục bộ ở mức mili giây, ngân sách 300 ms còn rộng. Không thêm bộ nhớ đệm là quyết định chủ động, vì mọi bộ nhớ đệm đều phải hủy ở mỗi thao tác ghi của U3 và U5 (rủi ro hiển thị menu cũ lớn hơn lợi ích).
- **Test (NFR2.10, NFR2.15):** test integration dựng 200 món, 15 nhóm, 30 nguyên liệu (mỗi món 30 nguyên liệu), gọi `GET /menu` 50 lần và kiểm p95 ≤ 300 ms từ `durationMs` trong nhật ký; một test riêng bọc `database.sqlite.prepare` (Drizzle bun-sqlite chạy mọi truy vấn qua `client.prepare`, nên bọc `query` sẽ đếm 0) để **đếm số câu** của một lần `GET /menu` và khẳng định bằng 3, không phụ thuộc số món. `bun run verify` và `latency-report` của U1 chạy lại sau thay đổi (mục 7).

## 2. Hàm `discountPct` thuần dùng chung (BR15.3, NFR13.3)

Một hàm duy nhất cho máy chủ và giao diện, đặt ở `packages/contracts/src/discount.ts` (xuất qua `@app/contracts`, vì `apps/web` đã phụ thuộc gói này và `packages/core` cũng vậy; tránh web phải kéo `@app/core`):

```ts
/** Giảm giá làm tròn gần nhất, nửa làm tròn lên; chỉ số nguyên nên không có sai số dấu phẩy động. */
export function discountPct(originalPrice: number | null, sellingPrice: number): number {
  if (originalPrice === null || originalPrice <= 0 || sellingPrice >= originalPrice) return 0;
  return Math.floor(((originalPrice - sellingPrice) * 200 + originalPrice) / (2 * originalPrice));
}
```

Công thức `floor((200d + o) / 2o)` là làm tròn nửa-lên của `d × 100 / o` chỉ bằng số học nguyên; với giá tối đa 100.000.000, tử số ≤ 2·10^10, an toàn trong số nguyên 53 bit. `sellingPrice >= originalPrice` cho 0 (giá bán lớn hơn giá gốc đã bị BR15.3 từ chối trước khi tới đây, nhánh này chỉ bảo vệ bản xem trước ở M5 khi người dùng đang nhập dở).

Bảng test (`packages/contracts/test/discount.test.ts`, chạy từ một mảng dữ liệu, cùng bảng được `apps/web` dùng lại cho `DiscountPreview`):

| originalPrice | sellingPrice | discountPct | Ý nghĩa |
|---|---|---|---|
| 100000 | 85000 | 15 | AC7.1.1 |
| 99999 | 84999 | 15 | AC7.1.2 (15,0002 làm tròn gần nhất) |
| 100000 | 99501 | 0 | 0,499 xuống 0, không nhãn (BR18.2) |
| 100000 | 99500 | 1 | 0,5 đúng nửa làm tròn lên |
| 100000 | 99499 | 1 | 0,501 |
| 8 | 7 | 13 | 12,5 nửa lên |
| 3 | 2 | 33 | 33,33 |
| 3 | 1 | 67 | 66,67 |
| 200 | 1 | 100 | 99,5 nửa lên: nhãn "-100%" dù giá bán khác 0 (BR15.3) |
| 1000 | 0 | 100 | giá bán 0 |
| 100000000 | 1 | 100 | cận trên của giá |
| 100 | 100 | 0 | không giảm |
| null | 5000 | 0 | không có giá gốc |
| 0 | 0 | 0 | giá gốc 0 không chia cho 0 |

## 3. Route quản trị dữ liệu nhỏ (NFR2.11)

Dữ liệu ≤ 200 món, ≤ 60 nguyên liệu, ≤ 15 nhóm, một kết nối SQLite: không bộ nhớ đệm, không phân trang (cùng lý do mục 1 và NFR8.7).

- `GET /admin/dishes` một câu `SELECT` món chưa lưu trữ kèm `ingredientIds`, `hidden`, `everOrdered`, `archived`; trả hết. Không nối tên nguyên liệu (M5 đã có danh sách nguyên liệu từ `GET /admin/ingredients`).
- `GET /admin/categories` thêm `dishCount` bằng **một** câu `SELECT category_id, count(*) FROM dish WHERE archived = 0 GROUP BY category_id`, ghép vào `Map` khi dựng danh sách; không đếm theo từng nhóm.
- `GET /admin/ingredients` thêm `usedIn` bằng **một** lần quét `ingredientIds` của các món chưa lưu trữ trong bộ nhớ (≤ 200 × 30 phần tử), cộng vào `Map<ingredientId, count>`.
- Các route ghi dùng `writeTx` ngắn (đọc một vài dòng theo khóa chính hoặc chỉ mục `name_key`, ghi một hoặc vài dòng). Hai thao tác rộng hơn hẳn nhưng vẫn nhỏ: đổi thứ tự nhóm đọc ≤ 15 nhóm và chỉ `UPDATE` các dòng đổi `sortOrder`; xóa nguyên liệu quét món đã lưu trữ để gỡ id (mục 1 của `reliability-design.md`). Cả hai ≪ 300 ms.
- Không có băm mật khẩu hay xử lý nặng nên NFR2.4 không liên quan tới U3.

## 4. Tải ảnh món lên (NFR2.12)

**Test đo (NFR2.11, NFR2.12):** test integration ghi nhận thời gian `PUT /admin/dishes/{id}/image` với file 5 MB (ngưỡng ≤ 3 giây) và thời gian các route quản trị nhỏ (≤ 300 ms ở p95 qua `durationMs` trong nhật ký, 50 lần); `latency-report` của U1 gom cả hai.

`PUT /admin/dishes/{dishId}/image` dùng lại đường `prepare` của U2 (`security-design.md` mục 3 cho chi tiết đọc thân): `readLimited` đọc theo luồng tối đa 5 MB + 64 KB; `sniffImage` chỉ đọc vài byte đầu; ghi file `dish-<hex>.<đuôi>.tmp` bằng `writeFileSync` rồi `renameSync`; một giao dịch ghi ngắn cập nhật `imagePath`. Không giải mã, không đổi kích thước. Chi phí chính là sao chép 5 MB (bộ nhớ cộng một lần ghi đĩa), cỡ mili giây tới vài chục mili giây trên đĩa SSD: dưới nhiều bậc so với ngân sách 3 giây. `prepare` chạy **ngoài** `writeTx`, nên 5 MB ghi đĩa không giữ khóa ghi của SQLite và không chặn thao tác của ca đang chạy (cùng nguyên tắc băm mật khẩu của U2).

## 5. Phục vụ ảnh món (NFR2.13, NFR2.7)

Dùng nguyên route `GET /uploads/:file` của U2 (`serveUpload`): `Bun.file(path)` để hệ điều hành lo luồng và đệm, `Cache-Control: public, max-age=31536000, immutable`. Tên file đổi mỗi lần đổi ảnh (128 bit ngẫu nhiên) nên lưu đệm lâu là an toàn, và trình duyệt chỉ tải một lần cho mỗi ảnh. Thay đổi duy nhất là cách khớp tên theo từng tiền tố (`security-design.md` mục 4); không đụng cơ sở dữ liệu, chi phí là một `stat` và một luồng file. Test: kiểm header lưu đệm và p95 ≤ 200 ms cho file 5 MB đã nằm trên đĩa.

## 6. Giao diện: ảnh nạp lười, kích thước cố định (NFR2.14, NFR8.7)

- Mọi `<img>` ảnh món (thẻ món ở C1, hàng món ở M4, khung xem trước ở M5) có `loading="lazy"`, `decoding="async"` và thuộc tính `width` và `height` cố định (thẻ C1: khung hình vuông theo biến CSS; M4: 56 px), để trình duyệt giữ chỗ và trang không nhảy khi ảnh về.
- Không có bộ xử lý ảnh ở máy chủ (`tech-stack-decisions.md`), nên không sinh ảnh thu nhỏ. Rủi ro đã biết: ảnh gốc tới 5 MB hiện ở ô 56 px của M4. Giảm nhẹ bằng nạp lười (chỉ các ảnh gần khung nhìn), `immutable` (một lần cho mỗi ảnh) và việc M5 chặn ảnh quá 5 MB; không thêm thu nhỏ ở phía trình duyệt khi tải lên vì phải giải mã ảnh phía máy khách, vượt phạm vi demo.
- C1 vẽ cả danh sách 200 thẻ (không ảo hóa danh sách): 200 nút và một thẻ `<img>` mỗi món là cỡ DOM trình duyệt điện thoại xử lý được; ảo hóa thêm thư viện và làm hỏng tìm bằng trình duyệt, nên bỏ (NFR8.7 chỉ yêu cầu "không treo"). M4 cũng vẽ hết, không phân trang.
- Ảnh không tải được (file thiếu, `onError`) thay bằng ô chữ cái đầu của tên món, không để biểu tượng ảnh hỏng (NFR14.12).
- Test render: thẻ món có `loading="lazy"` và `width`/`height`; kiểm tay trên điện thoại với menu 200 món, đếm số yêu cầu ảnh khi mở C1 (chỉ ảnh trong khung nhìn và vùng đệm).

## 7. Không làm hỏng mục tiêu của U1 (NFR2.15, NFR2.1, NFR2.2)

- `GET /menu` thêm trường nhưng vẫn chỉ ba câu đọc nhẹ, nên NFR2.1 và NFR2.2 (p95 ≤ 300 ms của các route đọc) giữ.
- Thay đổi `HARD_BODY_CAP` 4 MB thành 6 MB và bảng `BODY_LIMITS` thêm một dòng không đổi đường đi của các route nhỏ: giới hạn 64 KB vẫn đọc bằng `readLimited` như cũ.
- Sau khi áp dụng mọi thay đổi lên code U1 và U2 (`toDish`, `listOnSale`, `pipeline.ts`, `app.ts`, `uploads.ts`, `seed.ts`, `server.ts`, `db-migrate.ts`), chạy lại `bun run verify` và `latency-report` của U1; số đo xấu đi thì sửa trước khi đóng Unit.

## 8. Cách đo

Cùng cách U1 và U2: một dòng nhật ký mỗi yêu cầu có `route` dạng mẫu và `durationMs` (NFR14.5); `scripts/latency-report.ts` tính p95 theo route, và các route `/admin/categories`, `/admin/dishes`, `/admin/dishes/{dishId}/image`, `/admin/ingredients`, `/dishes/{dishId}/availability` tự xuất hiện trong báo cáo mà không phải sửa script.
