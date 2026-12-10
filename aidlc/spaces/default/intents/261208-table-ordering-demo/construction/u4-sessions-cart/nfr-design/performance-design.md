# Thiết kế hiệu năng — U4 `u4-sessions-cart`

Nguồn: `performance-requirements.md` của U4 (NFR2.16–NFR2.21), `scalability-requirements.md` (NFR8.10, NFR8.11), nền của U1 (NFR2.1, NFR2.2, đo bằng nhật ký và `latency-report`). Mã đã đọc: `apps/server/src/api/pipeline.ts`, `packages/core/src/{shared-cart,ordering,table-sessions,kitchen-workflow}/index.ts`, `packages/contracts/src/index.ts`.

## 1. Route ghi giỏ và gửi đơn (NFR2.16, NFR2.1, NFR2.2)

Mỗi route ghi chạy một `writeTx` của U1 (một `BEGIN IMMEDIATE`). Thân giỏ đọc bằng một `SELECT` theo `cartId` (chỉ mục khóa ngoại) rồi ghép với tên món từ một `Map` đã đọc trong cùng giao dịch; không một truy vấn cho mỗi dòng. `cart.version` tăng một lần mỗi lần ghi. `POST /cart/submit` so `version`, chèn các `order_item` bằng một câu `INSERT` nhiều dòng và xóa dòng giỏ bằng một `DELETE`.

## 2. `cart.changed` và kích thước (NFR2.17)

Sự kiện mang ảnh chụp giỏ (tối đa 50 dòng, mỗi dòng id, số lượng, ghi chú ngắn), phát sau commit bằng `emit(tx, ...)` như `item.changed`. Không đưa History vào sự kiện; History chỉ có ở `GET`. Test đo kích thước thân với giỏ 30 dòng ≤ 16 KB.

## 3. Yêu cầu hủy và `GET /tables` (NFR2.18, NFR8.11)

`pendingCancelRequests` của `GET /tables` là một câu `SELECT table_id, count(*) ... WHERE decision IS NULL GROUP BY ...` nối qua phiên, kết quả ghép vào danh sách bàn bằng `Map`; không một truy vấn cho mỗi bàn. Chỉ mục một phần `cancel_request(order_item_id) WHERE decision IS NULL` phục vụ cả kiểm trùng (BR21) lẫn đếm.

## 4. `POST /join` và tranh chấp (NFR2.19)

Tranh chấp phân xử bằng chính `BEGIN IMMEDIATE`: người vào sau thấy mã đã `usedAt` và nhận `JOIN_CODE_USED`; không khóa ứng dụng thêm, không vòng chờ. Nhánh replay (`onReplay`) chỉ đọc một thiết bị và một phiên.

## 5. Tìm món ở máy khách (NFR2.20)

Chuẩn hóa tên món một lần khi tải menu (`NFC`, bỏ dấu, chữ thường) và giữ trong `useMemo`; mỗi lần gõ chỉ chạy `includes` trên 200 chuỗi đã chuẩn hóa. Không gọi mạng.

## 6. Hồi quy (NFR2.21, NFR2.1, NFR2.2)

`mergeItem` đổi so sánh thành cặp (version, cancelRevision) là phép so hai số nguyên, không đổi độ phức tạp. Chạy lại `bun run verify` và `latency-report` sau thay đổi.

## 7. Không làm

Không bộ nhớ đệm giỏ, không phân trang History ở quy mô demo (NFR8.10).
