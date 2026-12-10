# Thiết kế độ tin cậy — U4 `u4-sessions-cart`

Nguồn: `reliability-requirements.md` của U4 (NFR3.4, NFR4.9–NFR4.11, NFR5.4, NFR14.17), nền của U1–U3 (NFR3.1, NFR3.3, NFR4.1, NFR4.2, NFR4.8, NFR5.1, NFR5.3, NFR14.1, NFR14.2). Mã đã đọc: `idempotency.ts`, `pipeline.ts`, `apps/web/src/realtime/merge.ts`, `kitchen-workflow/index.ts`.

## 1. Gửi đơn trọn gói (NFR4.9, NFR4.1)

Một `writeTx`: (1) đọc giỏ và `version`; (2) lệch với `expectedVersion` thì ném `STATUS_CONFLICT` kèm `details.cart` (ảnh chụp hiện tại) và không ghi gì; (3) chèn `order_item` và xóa dòng giỏ; (4) tăng `cart.version`; (5) `emit` `item.created` và `cart.changed` sau commit. Lỗi giữa chừng rollback toàn bộ và sự kiện bị bỏ (đúng cơ chế `emit` của U1). Gửi lặp cùng Idempotency-Key trả thân đã lưu (NFR4.2).

## 2. Yêu cầu hủy (NFR4.10)

Bảng `cancel_request` có chỉ mục duy nhất một phần `(order_item_id) WHERE decision IS NULL`. Tạo: `INSERT`; vi phạm chỉ mục thì ném `CANCEL_ALREADY_REQUESTED`. Rút hay đóng: `UPDATE ... SET decision = ? WHERE id = ? AND decision IS NULL`; không đổi dòng nào thì ném `CANCEL_REQUEST_CLOSED`. Không có `DELETE`. `cancelRevision` = số yêu cầu đã tạo + số đã đóng của món, nên đơn điệu không giảm. Hook `closeCancelRequest("expired")` gọi trong `transition` sau khi cập nhật trạng thái món sang Served, cùng giao dịch, phát `cancel.decided` bằng `emit(tx, ...)`.

## 3. Đồng bộ sau mất kết nối (NFR3.4, NFR3.1)

Khi nối lại SSE, máy khách `GET` ảnh chụp kênh phiên (giỏ, món, cờ hủy) và thay toàn bộ. Mọi đường ghép dùng một `mergeItem` so cặp (version, cancelRevision): bản có cặp lớn hơn thắng, bằng nhau thì giữ bản hiện có (idempotent), nên sự kiện đến muộn hay lặp không làm lùi hay nhân đôi.

## 4. Tranh chấp mã mời và replay (NFR4.11)

Hai thiết bị cùng mã: `BEGIN IMMEDIATE` tuần tự hóa, người sau thấy `usedAt` và nhận "has already been used". `onReplay` của `POST /join`: tìm thiết bị theo `guestDeviceId` đã lưu, kiểm phiên mở và `leftAt` rỗng (không đạt thì `SESSION_CLOSED`), rồi cấp lại token và trả `{sessionId, label, deviceLabel}`.

## 5. Checkout đóng yêu cầu (NFR5.4, NFR5.3)

Đóng phiên gọi hàm đóng mọi yêu cầu mở của phiên với `decision = 'closed'` trong cùng giao dịch checkout; khách sau đó nhận `SESSION_CLOSED`, nhân viên nhận `CANCEL_REQUEST_CLOSED` khi quyết định yêu cầu đã đóng. Vai trò nhân viên đọc lại trong `writeTx` (NFR5.1, NFR5.3).

## 6. Migration (NFR14.17, NFR14.1, NFR14.2)

Migration của U4 chỉ thêm bảng `cancel_request` (cột: `id`, `order_item_id`, `session_id`, `requested_by_device_id`, `note`, `decision` rỗng hoặc `approved|rejected|withdrawn|expired|closed`, `created_at`, `decided_at`) và hai chỉ mục; chạy qua `db:migrate` với `VACUUM INTO` trước; chạy lại lần hai là không đổi (các câu `CREATE ... IF NOT EXISTS` do Drizzle sinh).

## 7. Hạ tầng dùng chung

Dùng `writeTx`, `runIdempotent`, `emit` của U1; không thêm hàng đợi hay bộ lập lịch.
