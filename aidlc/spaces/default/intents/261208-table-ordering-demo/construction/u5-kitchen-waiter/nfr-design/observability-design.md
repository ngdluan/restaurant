# Thiết kế quan sát — U5 `u5-kitchen-waiter`

Nguồn: `observability-requirements.md` của U5 (NFR14.22–NFR14.24), nền của U1–U4 (NFR14.5, NFR14.18–NFR14.20).

## 1. Dòng nhật ký theo thao tác (NFR14.22)

Dùng `opLog` của route (U1, U4): `item.revert` và `item.remake` mang `{ sessionId, targetId: orderItemId, from, to }`; `cancel.approve`, `cancel.reject` mang `{ sessionId, targetId: orderItemId, cancelRequestId }`; `cancel.expire` (quyết định lúc bấm, BR24.4) cùng dạng. Đường expire do hook của `transition` đã có opLog riêng ở route `advance` (U4); U5 thêm cho `revert`. Không ghi ghi chú món, ghi chú hủy hay token.

## 2. Lỗi từ chối (NFR14.23)

`errorResponse` của U1 ghi `requestId` và mã lỗi (NFR14.5); U5 không thêm mã lỗi. `rate_limited` theo U4 (mỗi khóa mỗi phút một dòng), khóa mới `item-status`.

## 3. Đếm quyết định và xung đột (NFR14.24)

Công thức tham khảo cho vận hành: `grep '"event":"cancel\.' logs/demo-*.log | jq -r .event | sort | uniq -c`; `grep STATUS_CONFLICT` cho xung đột. Không thêm bộ đếm trong tiến trình.

## 4. Số đo, cảnh báo, bảng điều khiển

Không thêm. `latency-report` của U1 phủ ba route mới (theo `route` trong dòng `request`).
