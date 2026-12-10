# Thiết kế độ tin cậy — U5 `u5-kitchen-waiter`

Nguồn: `reliability-requirements.md` của U5 (NFR3.5, NFR3.6, NFR4.12–NFR4.15, NFR5.5, NFR14.21), nền của U1–U4 (NFR3.1, NFR3.4, NFR4.1, NFR4.2, NFR5.1, NFR5.4, NFR14.1, NFR14.2). Mã đã đọc: `kitchen-workflow/index.ts`, `merge.ts`, `idempotency.ts`, `pipeline.ts`.

## 1. Lệnh nguyên tử và tranh chấp (NFR4.12)

`revert` và `remake` dùng `transition`: `UPDATE ... WHERE order_item_id = ? AND status = ? AND version = ?`; không khớp thì `STATUS_CONFLICT` kèm `details.item`. `remake` truyền thêm `remakeCount + 1` trong cùng `SET`. `decideCancel` dùng `closeCancelRequest` (`WHERE decision IS NULL`); 0 dòng thì `CANCEL_REQUEST_CLOSED`. Idempotency-Key lưu kết quả ở bảng idempotency của U1 (cả 4xx).

## 2. Approve trọn gói (NFR4.13)

Một `writeTx`: (1) đọc yêu cầu và món; (2) trạng thái không thuộc {Cooking, Ready} thì `closeCancelRequest("expired")` và trả `expired`; (3) `UPDATE item_progress SET status='Cancelled', version=version+1 ... WHERE status IN ('Cooking','Ready')`; 0 dòng (chạy đua với lùi trong cùng khoảnh khắc, không thể trong `BEGIN IMMEDIATE` nhưng giữ làm phòng thủ) thì đọc lại và xử lý như bước 2; (4) `closeCancelRequest("approved")`; (5) `emit` `item.changed` rồi `cancel.decided` (đã xếp hàng, chỉ phát sau commit). Lỗi rollback tất cả. Bất biến cờ có test sau mỗi đường.

## 3. Hook expired khi lùi về New (NFR4.15)

`transition` kiểm `to === "Served" || to === "New"` và `row.cancelRequested`; gọi `closeCancelRequest(tx, id, "expired", null)` sau `UPDATE` trạng thái, trước khi đọc lại món, nên `cancel.decided` mang món đã cập nhật.

## 4. "All →" và mất mạng (NFR4.14, NFR3.6)

Máy khách giữ hàng đợi trong bộ nhớ của lần bấm; mỗi lệnh có `crypto.randomUUID()` làm khóa. Mất kết nối: lệnh đang bay có thể đã tới máy chủ nên không tự gửi lại; sau nối lại ảnh chụp cho thấy đúng. Kéo thả: `onDragCancel` khi trạng thái kết nối đổi; thẻ về chỗ cũ.

## 5. Đồng bộ sau mất kết nối (NFR3.5)

Như U4: nối lại thì `GET` ảnh chụp `kitchen`, `staff` và `session:{id}` đang mở, thay toàn bộ; `mergeItem` so cặp (version, cancelRevision) cho mọi đường nên sự kiện muộn hay lặp không làm lùi hay nhân đôi. `regroup` bỏ thẻ mà mọi món Cancelled.

## 6. Sau checkout (NFR5.5)

Checkout (U6) đóng yêu cầu chờ trong cùng giao dịch; `decideCancel` sau đó nhận `CANCEL_REQUEST_CLOSED`. Món Take away đi qua `advance`, `revert`, `remake` không kiểm phiên. Nhánh `board` Take away (BR23.7) giữ món lùi về New hiện trên K1.

## 7. Migration (NFR14.21)

Không có. `db:migrate` chạy lại không đổi gì; vẫn sao lưu `VACUUM INTO` (NFR14.2).

## 8. Hạ tầng dùng chung

`writeTx`, `runIdempotent`, `emit` của U1; không thêm hàng đợi hay bộ lập lịch.
