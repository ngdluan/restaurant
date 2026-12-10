# Thiết kế độ tin cậy — U6 `u6-checkout-complete`

Nguồn: `reliability-requirements.md` của U6 (NFR1.2, NFR3.9, NFR4.22–NFR4.26, NFR12.11, NFR14.35), nền của U1–U8 (NFR3.1, NFR4.1, NFR4.12, NFR4.13, NFR5.1, NFR14.2). Mã đã đọc: `packages/core/src/{checkout,table-sessions,kitchen-workflow}/index.ts`, `packages/core/src/context.ts` (`emit`), `apps/server/src/api/pipeline.ts`, `apps/web/src/realtime/client.ts`.

## 1. Cấu trúc giao dịch của `confirm` (NFR4.22, NFR4.25)

```text
writeTx (ApiLayer, Idempotency-Key)
  1 vai trò                         đọc, ném FORBIDDEN
  2 assertSessionOpen               đọc, ném SESSION_CLOSED
  3 preview trong tx                đọc: items, total, fingerprint, unservedItemIds
  4 kiểm quyết định (BR40.5)        đọc, ném VALIDATION_FAILED
  5 fingerprint, expectedTotal      đọc, ném ORDER_CHANGED (details = preview)
  6 có wait                         đọc, ném CHECKOUT_WAIT
  try {
    7 applyCheckoutDecisions        ghi: superseded, takeAway, Cancelled, emit
    8 insert checkout_record        ghi
    9 closeSession                  ghi + hook closePendingForSession + emit session.closed
  } catch (e) { không phải DomainError -> hooks.onFailed(e); throw CHECKOUT_FAILED }
commit -> phát sự kiện đã gom
```

Bước 1–6 chỉ đọc nên mọi lỗi nghiệp vụ không để lại gì. Bước 7–9 nằm trong một `try`: ngoại lệ không phải `DomainError` thoát khỏi `writeTx` nên SQLite rollback toàn bộ, `emit` chưa phát vì chỉ phát sau commit (ADR-011), rồi thành `CHECKOUT_FAILED` 500. `DomainError` trong 7–9 (ví dụ `SESSION_CLOSED` từ `closeSession` nếu một đường lạ làm đóng giữa chừng) đi qua nguyên vẹn và cũng rollback.

**Điểm chèn lỗi cho test (NFR4.22):** `Checkout` nhận `hooks.afterStep?: (step: "apply" | "record" | "close") => void`, mặc định không làm gì; test gán hàm ném lỗi ở từng bước rồi khẳng định ảnh chụp các bảng bằng trước khi gọi. Không có mã chỉ-để-test trong đường chạy thật.

## 2. Bất biến sau checkout (NFR4.23)

Giữ bằng cấu trúc hơn bằng kiểm tra lúc chạy: (a) `checkout_record.session_id` UNIQUE và việc ghi nằm cùng giao dịch với đóng phiên nên "đóng phiên ⇔ có bản ghi"; (b) `applyCheckoutDecisions` đóng yêu cầu chờ trước khi đổi món, rồi hook `closePendingForSession` đóng nốt, nên không yêu cầu nào còn chờ; (c) `closeCancelRequest` tắt cờ `cancelRequested` cùng lúc. Test `assertCheckoutInvariants(db, sessionId)` dùng chung cho mọi tổ hợp lựa chọn, tính `total` độc lập bằng một truy vấn SQL riêng (không dùng `checkoutTotal`) để bắt lỗi cùng chiều.

## 3. Gửi lặp, chạy đua, Wait (NFR4.24, NFR4.26)

`Idempotency-Key` do pipeline U1 xử lý: thành công (200) được lưu và trả lại; 4xx được lưu theo BR9.1; 500 không lưu nên gửi lại chạy lại từ đầu và vẫn nguyên tử. Hai lần xác nhận đồng thời tuần tự hóa ở `writeTx`; lần sau nhận `SESSION_CLOSED` ở bước 2. `wait` chặn ở bước 6 trước bước ghi đầu tiên.

## 4. Độ bền realtime và máy khách (NFR3.9, NFR12.11)

Trạng thái được ghi rồi mới phát. Mất kết nối không làm mất kết quả: khi nối lại, `RealtimeClient` lấy snapshot; kênh phiên của khách thấy `status = closed` và dừng với `session-closed` (đã có), M3 tải lại preview. Sự kiện đảo thứ tự hay lặp hợp nhất theo `(version, cancelRevision)` (BR22.7). Hook `onFailed` và `emit` không bao giờ làm `confirm` ném thêm lỗi: gọi `onFailed` trong `try/catch` riêng.

Sau checkout `POST .../assistant` của phiên đó nhận 409 ở `authenticateDevice` trước khi chạm nhà cung cấp AI (BR30.1), nên lỗi AI hay hết hạn mức không liên quan tới checkout.

## 5. Kịch bản ca đầy đủ lặp 3 lần (NFR1.2)

Test đầu-cuối ở `apps/server/test/` dùng `Clock` giả và `FakeProvider`, chạy kịch bản ca hai phiên 1-A, 1-B ba lần trên ba cơ sở dữ liệu tạm; mỗi lần so tổng từng phiên với con số tính tay nằm cố định trong test, kể cả một lần checkout có Take away và Cancel. Dùng chung với lệnh kiểm chứng Construction của nhóm.

## 6. Không migration và quay lui (NFR14.35)

`item_decisions` và `take_away` đã có. Không bước migration mới; `db:migrate` chạy hai lần không đổi. Quay lui theo `team.md`: checkout commit trước và khôi phục bản sao SQLite. Phiên đã checkout bằng bản mới có `itemDecisions` khác rỗng vẫn đọc được bởi bản cũ (cột JSON, bản cũ không đọc nội dung).
