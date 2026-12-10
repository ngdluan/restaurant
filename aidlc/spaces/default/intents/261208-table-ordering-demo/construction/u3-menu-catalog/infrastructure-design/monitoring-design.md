# Giám sát — U3 `u3-menu-catalog`

Nguồn: `observability-design.md` và `performance-design.md` của NFR Design U3 (và `observability-requirements.md`: NFR14.13–NFR14.16); `logical-components.md`; giám sát của U1 và U2 (`monitoring-design.md`: nhật ký JSON ra stdout, `latency-report`, không có dịch vụ giám sát ngoài).

Cách giám sát của U1 và U2 giữ nguyên: nhật ký JSON, mỗi dòng có `time`, `level`, `msg` và các trường, ghi ra stdout và được `bun run demo` chép vào `logs/demo-<thời điểm>.log` (giữ 10 file mới nhất), cùng script `scripts/latency-report.ts`. Không có dịch vụ thu thập số đo, cảnh báo qua email hay bảng điều khiển; U3 không thêm cái nào (`observability-design.md` mục 5). Người vận hành đọc nhật ký bằng `grep` và `jq`.

## Metrics & KPIs

| Metric | Source | Threshold | Why it matters |
|---|---|---|---|
| p95 `GET /menu` với 200 món | `durationMs` theo `route` trong dòng `request`; `latency-report` | ≤ 300 ms (NFR2.10) | Route khách đọc nhiều nhất, nay mang thêm nguyên liệu và `discountPct` |
| p95 route quản trị dữ liệu nhỏ (`POST/PATCH/DELETE` món, nhóm, nguyên liệu; `PATCH /admin/categories/{categoryId}` đổi thứ tự; `PATCH /dishes/{dishId}/availability`) | như trên | ≤ 300 ms (NFR2.11) | M4, M5, M6 phải mượt trên điện thoại |
| p95 `PUT /admin/dishes/{dishId}/image` (5 MB) | như trên | ≤ 3 giây (NFR2.12) | Đo xử lý trên máy chủ, chưa tính mạng |
| p95 `GET /uploads/{file}` cho ảnh món 5 MB | như trên | ≤ 200 ms (NFR2.13) | Ảnh hiện trên C1 |
| p95 các route của U1 và U2 sau thay đổi | `latency-report` | như NFR2.1, NFR2.2 (NFR2.15) | Không hồi quy khi `toDish` mang thêm trường |
| Số dòng `admin.action` mỗi thao tác ghi đã commit của U3 | nhật ký | đúng 1, tên theo bảng bên dưới (NFR14.13) | Truy vết thao tác của Quản lý |
| Thời gian từ đổi cờ tới sự kiện nhận được ở hai kết nối SSE | test integration | ≤ 2 giây (NFR3.3) | Món Sold out hay Hidden phải tới điện thoại khách nhanh |
| Dung lượng `data/uploads/` | `du -sh data/uploads` | ≤ 1 GB ở trường hợp xấu nhất (NFR8.9); không có ngưỡng tự động | Đĩa đầy làm `PUT` ảnh lỗi; kiểm bằng tay trước ca demo |

## Alerts

Không có cảnh báo tự động. Các dòng nhật ký sau là tín hiệu để người vận hành đọc:

| Alert | Condition | Severity | Routes to |
|---|---|---|---|
| Khóa tên trùng, máy chủ từ chối khởi động | Dòng `name_keys.conflict` mức `error` (kèm `duplicates` gồm `entity` và `names`) từ `db:migrate`, `demo` hoặc `startServer` | Cao (máy chủ không chạy) | Người vận hành: đổi tên một trong mỗi cặp trùng (M4, M5, M6 hoặc sửa trực tiếp), rồi chạy lại |
| Khóa tên đã được điều chỉnh | Dòng `name_keys.updated` mức `info` (`updated`, `byEntity`) | Thông tin | Người vận hành: xác nhận đúng lần đầu sau `0002`, sau đó không nên xuất hiện |
| Đã dọn file mồ côi | Dòng `uploads.purged` mức `info` với `prefix` (`"logo-"` hoặc `"dish-"`) và `count` | Thông tin | Người vận hành: bình thường sau khi gỡ ảnh lỗi giữa chừng; `count` lớn bất thường sau khôi phục cơ sở dữ liệu nghĩa là ảnh bị dọn vì bản khôi phục không tham chiếu (xem `infrastructure-specification.md`) |
| Lỗi xóa file ảnh | Dòng `warn` khi `purgeOrphans` không xóa được một file (không kèm tên file hay đường dẫn) | Thấp | Người vận hành: kiểm quyền thư mục `data/uploads/` |
| Sự kiện realtime không phát được | Dòng `realtime.publish failed` mức `error` (từ `onError` của `setEventSink`) | Trung bình | Người vận hành: thao tác đã commit và phản hồi vẫn đúng, nhưng điện thoại khách có thể chưa thấy cờ mới tới khi nối lại SSE hay tải lại menu; đọc `errorType` và khởi động lại nếu lặp |
| Lỗi 5xx ở route của U3 | Dòng `request` mức `error` (có `errorType`, `stack`) với `route` thuộc `/admin/dishes`, `/admin/categories`, `/admin/ingredients`, `/menu`, `/uploads` | Trung bình | Người vận hành đọc `stack` trong nhật ký |
| Lỗi tên trùng, đang được dùng hoặc ảnh sai | Dòng `request` có `errorCode` là `NAME_TAKEN`, `CONFLICT_IN_USE` hoặc `VALIDATION_FAILED` ở route ảnh | Thông tin | Giải thích khi Quản lý báo "không lưu được"; tra bằng `requestId` (NFR14.14) |
| Ảnh thiếu file | `GET /uploads/{file}` trả 404 trong dòng `request` (nhật ký không kiểm tồn tại file lúc `GET /menu`, `observability-design.md` mục 5) | Thấp | Người vận hành: chép lại `data/uploads/` hoặc tải ảnh mới |

## SLIs / SLOs

| SLI | SLO target | Measurement window |
|---|---|---|
| p95 `GET /menu` (200 món) | ≤ 300 ms | Một lần chạy `latency-report` cho một ca demo |
| p95 route quản trị nhỏ của U3 | ≤ 300 ms | Như trên |
| p95 `PUT` ảnh món 5 MB | ≤ 3 giây | Như trên |
| p95 `GET /uploads/{file}` ảnh món | ≤ 200 ms | Như trên |
| Sự kiện `dish.availability_changed` tới điện thoại | ≤ 2 giây | Một lần chạy test SSE hai kết nối |

Đây là mục tiêu cho một ca demo, không phải SLO vận hành dài hạn (không có production).

## Logs & Tracing

- **Nhật ký:** như U1 và U2; U3 thêm các giá trị `action` của `admin.action`, trường `prefix` của `uploads.purged`, và hai dòng `name_keys.*`. Không ghi nội dung ảnh, tên file ảnh, mô tả, tên đầy đủ của món, mật khẩu, số điện thoại hay địa chỉ (NFR14.13). Ngoại lệ có chủ ý duy nhất: dòng `name_keys.conflict` ghi tên trùng vì người vận hành cần chúng để đổi tên (`observability-design.md` mục 4).
- **Tracing:** chỉ có `requestId` trong mỗi dòng; không có tracing phân tán.
- **Dashboard:** không có. Hiện `scripts/latency-report.ts` chỉ in hai dòng: "API (p95)" gộp mọi route với ngưỡng cố định 300 ms, và dòng đăng nhập (≤ 1 giây). Không có p50, không tách theo route, và nó sẽ tính `PUT` ảnh 5 MB và `GET /uploads` vào nhóm 300 ms, làm dòng gộp FAIL oan. Vì vậy U3 **sửa `scripts/latency-report.ts`** (thêm vào danh sách file Code Generation sửa): loại `PUT /admin/dishes/{id}/image` và `GET /uploads/{file}` khỏi nhóm 300 ms, in thêm hai dòng riêng cho chúng (≤ 3 giây và ≤ 200 ms, NFR2.12 và NFR2.13), và in p95 riêng của `GET /menu` (NFR2.10).
- **Nhật ký `name_keys.*`:** do `db:migrate` và `demo` in bằng `console.log` ra terminal, không vào `logs/demo-*.log`; chỉ phần do `startServer` ghi qua `logger` mới nằm trong log. Hãy đọc chúng ở màn hình lúc chạy lệnh, và dùng `grep` ở trên chỉ cho dòng của `startServer`.

### Tên `admin.action` của U3

`dish.create`, `dish.update` (kèm `fields` là tên trường đổi), `dish.delete`, `dish.archive`, `dish.image.put`, `dish.image.delete`, `dish.availability` (kèm `fields` và `after` như `soldOut=true`), `category.create`, `category.update`, `category.move` (kèm `after` là `up` hoặc `down`), `category.delete`, `ingredient.create`, `ingredient.update`, `ingredient.delete`. Dòng chỉ ghi sau commit và chỉ khi `status < 400`.

### Cách đọc nhật ký (từ gốc repo)

```
LOG=$(ls -t logs/demo-*.log | head -1)        # file nhật ký mới nhất

# Thao tác Quản lý đã thực hiện trên menu
grep '"msg":"admin.action"' "$LOG" | jq -c 'select(.action|test("^(dish|category|ingredient)\\."))'

# Một loại thao tác, ví dụ đổi cờ Sold out hay Hidden
grep '"msg":"admin.action"' "$LOG" | jq -c 'select(.action=="dish.availability")'

# Dọn file mồ côi theo tiền tố
grep '"msg":"uploads.purged"' "$LOG" | jq -c '{time,prefix,count}'

# Khóa tên đổi hay trùng (migration, khởi động)
grep -E '"msg":"name_keys\.(updated|conflict)"' "$LOG" | jq -c .

# Lỗi phát sự kiện realtime
grep '"msg":"realtime.publish failed"' "$LOG" | jq -c .

# Lỗi 5xx và lỗi nghiệp vụ của route U3
grep '"msg":"request"' "$LOG" | jq -c 'select(.status>=500 or .errorCode=="NAME_TAKEN" or .errorCode=="CONFLICT_IN_USE")'

# Ảnh thiếu (404 ở /uploads)
grep '"msg":"request"' "$LOG" | jq -c 'select(.route|test("uploads")) | select(.status==404)'

# Độ trễ theo route, gồm route mới
bun scripts/latency-report.ts "$LOG"
```

`db:migrate` và `demo` in dòng `name_keys.*` bằng `console.log(JSON.stringify(...))` ra terminal (không qua `logger`): đọc ở màn hình lúc chạy, và ở `logs/demo-*.log` với phần của `startServer`.
