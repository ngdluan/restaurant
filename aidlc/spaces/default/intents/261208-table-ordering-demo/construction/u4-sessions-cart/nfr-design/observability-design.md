# Thiết kế quan sát — U4 `u4-sessions-cart`

Nguồn: `observability-requirements.md` của U4 (NFR14.18–NFR14.20), nền của U1–U3 (NFR14.5).

## 1. Dòng nhật ký theo thao tác (NFR14.18)

Dùng `logger.ts` của U1: một dòng JSON `{event, requestId, sessionId, actorKind, actorId}` sau commit với `event` thuộc `cart.line.add`, `cart.line.update`, `cart.line.remove`, `cart.submit`, `cancel.request`, `cancel.withdraw`, `cancel.expire`, `join.accept`, `join.switch`, `invite.create`. Không ghi token thiết bị, mã mời thô hay nội dung ghi chú (chỉ độ dài nếu cần).

## 2. Lỗi từ chối (NFR14.19)

`errorResponse` của U1 đã ghi `requestId` và mã lỗi (NFR14.5); U4 chỉ thêm ba mã vào danh sách dùng chung: `CANCEL_ALREADY_REQUESTED`, `CANCEL_REQUEST_CLOSED` và dùng `RATE_LIMITED` đã có.

## 3. Trần tốc độ (NFR14.20)

Khi `RATE_LIMITED`, ghi một dòng `rate_limited` kèm khóa (đã rút gọn: loại và 6 ký tự cuối) và route; bộ nhớ ghi `lastLoggedAt` theo khóa để tối đa một dòng mỗi khóa mỗi phút.

## 4. Số đo, cảnh báo, bảng điều khiển

Không thêm. Dùng `latency-report` của U1 cho các route mới.
