# Thiết kế quan sát — U6 `u6-checkout-complete`

Nguồn: `observability-requirements.md` của U6 (NFR14.36–NFR14.39), nền của U1–U8 (NFR14.5, NFR14.18–NFR14.24). Mã đã đọc: `apps/server/src/api/pipeline.ts` (`opLog`, dòng `request`, `errorCode`).

## 1. Ba kết quả, ba dòng (NFR14.36)

- **Thành công:** `opLog` của route trả về `op: "checkout.confirmed"`, `sessionId`, và các số đếm. `opLog` hiện chỉ có `op, sessionId, targetId, from, to` và chỉ ghi khi status < 400. Thay đổi nhỏ ở `pipeline.ts`: thêm khóa tùy chọn `counts?: Record<string, number>` (số nguyên, không chuỗi tự do) để mang `total`, `takeAway`, `cancel`, `superseded`. Dùng được cho Unit sau.
- **Từ chối (4xx):** dòng `request` mà pipeline đã ghi cho mọi yêu cầu có `errorCode` (ví dụ `ORDER_CHANGED`, `CHECKOUT_WAIT`, `SESSION_CLOSED`, `VALIDATION_FAILED`); không thêm dòng riêng, nên `checkout.rejected` trong yêu cầu được đáp ứng bằng cặp `route = POST /sessions/{sessionId}/checkout` và `errorCode` trong dòng `request`.
- **Thất bại (500):** `Checkout.hooks.onFailed(err)` do server gán thành `logger.error("checkout.failed", { errorClass: err.name, requestId })`. Không ghi `err.message` hay thân yêu cầu.

`durationMs` có sẵn trong dòng `request`; `confirmed` không lặp lại.

## 2. Dòng đóng phiên (NFR14.37)

Trong `closeSession` đã có `emit`; Server gán `tableSessions.hooks.onSessionClosed?` (hàm mới, tùy chọn, mặc định không làm gì) hoặc, đơn giản hơn, route checkout ghi `logger.info("session.closed", { sessionId, reason: "checkout" })` sau khi giao dịch thành công, cùng nơi ghi `checkout.confirmed`. Chọn cách sau để không đổi `TableSessions`. Số thiết bị đang nghe lấy từ `Hub` nếu có hàm đếm kênh; nếu không thì bỏ trường này (không đáng thêm hàm).

## 3. Đếm "bị chặn sau checkout" (NFR14.38)

Mọi route của khách bị 409 `SESSION_CLOSED` đã có `errorCode` trong dòng `request`. Lệnh mẫu: `jq 'select(.errorCode=="SESSION_CLOSED")'`; không thêm gì vào mã.

## 4. Đo và đếm (NFR14.39)

Bốn câu lệnh `jq` và `latency-report` ghi trong `monitoring-design.md`: số `checkout.confirmed`, tỷ lệ `ORDER_CHANGED` trên tổng yêu cầu checkout, số `checkout.failed`, p95 route checkout.

## 5. Quyết định chủ động bỏ qua

Không log từng dòng món của checkout (dữ liệu có trong `checkout_record.itemDecisions`). Không metric dịch vụ ngoài. Không cảnh báo.
