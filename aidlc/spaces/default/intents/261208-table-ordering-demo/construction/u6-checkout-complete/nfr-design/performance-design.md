# Thiết kế hiệu năng — U6 `u6-checkout-complete`

Nguồn: `performance-requirements.md` của U6 (NFR2.44–NFR2.49), nền của U1–U8 (NFR2.1, NFR2.2, NFR2.10, NFR2.22–NFR2.28). Mã đã đọc: `packages/core/src/{checkout,kitchen-workflow,ordering}/index.ts`, `apps/web/src/realtime/use-realtime.ts`.

## 1. Preview một lần đọc (NFR2.44, NFR2.46)

`Checkout.preview` giữ cấu trúc của U1: `getSession` (một truy vấn) và `ordering.listSessionItems` (một truy vấn nối `order_item`, `item_progress`, cộng một lần dựng nhãn thiết bị theo lô như U5). `unservedItemIds` suy từ danh sách đã đọc bằng bộ lọc trong bộ nhớ; `fingerprint` và `total` tính một lượt qua danh sách. Không truy vấn theo từng món. Chi phí tăng tuyến tính nhỏ theo số dòng (≤ 60 ở quy mô demo), xa ngưỡng 150 ms.

## 2. Xác nhận: đọc một lần, ghi theo lô nhỏ (NFR2.45, NFR2.46)

Trong `writeTx`: đọc phiên và `listSessionItems` đúng một lần (dùng lại cho kiểm tra fingerprint, kiểm quyết định BR40.5 và tính `total`). `applyCheckoutDecisions` làm theo thứ tự:

1. Một truy vấn lấy mọi yêu cầu chờ của phiên (như `closePendingForSession`, nối `cancel_request` với `item_progress`), rồi `closeCancelRequest(..., "superseded")` cho từng yêu cầu (số yêu cầu chờ nhỏ; mỗi lần là một `UPDATE` có điều kiện cộng một lần tăng `cancelRevision`).
2. Món chọn Take away: một `UPDATE item_progress SET take_away = 1, version = version + 1 WHERE order_item_id = ? AND version = ?`. Món chọn Cancel: một `UPDATE ... SET status = 'Cancelled', version = version + 1, status_changed_at = ? WHERE ... AND status = ? AND version = ?`. Số hàng đổi phải bằng 1, nếu không ném lỗi (không thể xảy ra sau kiểm fingerprint trong cùng giao dịch, nhưng là lưới an toàn: thành `CHECKOUT_FAILED`).
3. Một lần `toView` cho cả lô món đã đổi, rồi `emit` từng `item.changed`. Không gọi `viewOf` từng món.

Sau đó một `INSERT` vào `checkout_record` và `closeSession` (bốn `UPDATE`/`INSERT` nhỏ đã có). Với 20 quyết định tổng khoảng 30 lệnh ghi trong một giao dịch SQLite: một đến vài chục mili giây, dưới ngưỡng 400 ms (NFR2.45).

## 3. Phát sự kiện (NFR2.47)

Mọi sự kiện đi qua `emit` của U1 và `Hub` hiện có, phát sau commit. Thứ tự `cancel.decided`, `item.changed`, `session.closed` giữ nguyên thứ tự gọi. Số sự kiện ≤ (số yêu cầu chờ + số món đổi + 1) ≈ 26 ở phiên lớn nhất; `session.closed` là một sự kiện tới ba kênh (`session:{id}`, `staff`, `kitchen`). Không thêm thao tác nặng vào luồng phát.

## 4. M3 không nghẽn (NFR2.48)

`useCheckout` nhận sự kiện từ `useRealtime`, gộp món vào trạng thái cục bộ ngay bằng `mergeItem` (hiển thị tức thì), và đặt bộ đếm 300 ms để tải lại preview (lấy `fingerprint` và `total` chuẩn); mỗi sự kiện mới đặt lại bộ đếm, yêu cầu cũ bị hủy bằng `AbortController`. `checkoutTotal` ở máy khách tính lại tổng theo lựa chọn mà không gọi máy chủ.

## 5. Không ảnh hưởng đường nóng (NFR2.49)

`applyCheckoutDecisions` là hàm mới, chỉ gọi từ checkout; không sửa `transition`, `board`, `advance`, `revert`, `remake`, `decideCancel`, pipeline ghi hay `rate-limit.ts`. `board` đã chịu được phiên đóng (BR23.7). Chạy lại `bun run verify` và `latency-report` trên `load-demo` có kịch bản checkout để chứng minh.
