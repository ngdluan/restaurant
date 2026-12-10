# Functional Spec — U6 `u6-checkout-complete`

Nguồn: `unit-of-work.md` (U6), `stories.md` (US6.1, US6.2), `requirements.md` (FR8.1–FR8.7, FR5.7, FR6.3, NFR4, NFR5, A6, A7), hợp đồng C6 và C14, mã hiện có: `packages/core/src/{checkout,kitchen-workflow,table-sessions}/index.ts`, `packages/db/src/schema/{checkout,kitchen-workflow}.ts`, `apps/server/src/api/routes.ts` (mục checkout), `apps/web/src/routes/_staff.m3.$sessionId.tsx`, `components/{closed-view,kitchen/ItemRow}.tsx`, `realtime/*`, `apps/server/test/{checkout,u4-after-checkout}.test.ts`.

## Hiện trạng và phần U6 thêm

- **Đã có (U1, U4, U5, U8):** `Checkout.preview/confirm` chỉ cho checkout khi mọi món chưa hủy đã Served (BR8.2); fingerprint; `closeSession` (đóng phiên, vô hiệu mã, giảm bộ đếm bàn, `session.closed`); `closePendingForSession`; nhãn TAKE AWAY trên K1 và nhánh `board` giữ món Take away (BR23.7); `advance/revert/remake` không chặn theo trạng thái phiên; `cancelItem/requestCancel` chặn phiên đóng; màn C6 và client SSE dừng khi `session.closed` hoặc 409 `SESSION_CLOSED`; trợ lý AI chặn phiên đóng (BR30.1). M3 hiện chỉ một bước, một nút Confirm.
- **U6 thêm:** thân `KitchenWorkflow.applyCheckoutDecisions` (C14), mở rộng `Checkout.preview/confirm` (BR38–BR41), thân yêu cầu có `decisions` và `expectedTotal`, M3 hai bước có tự cập nhật, bọc lỗi thành `CHECKOUT_FAILED`, ghi `itemDecisions`, bộ test chứng minh NFR5 (100% từ chối) và rollback. Không thêm bảng, cột, sự kiện SSE; không đổi màn của khách.

## Luồng 1 — Checkout khi mọi món đã Served (US6.1, AC6.1.1, AC6.1.4)

1. M1 (Manager/SuperAdmin) có nút Checkout ở mỗi phiên mở, dẫn tới M3 (`/m3/$sessionId`).
2. M3 bước 1 gọi `GET /sessions/{id}/checkout-preview`: bảng món (Item, Status, Amount), dòng Total, "Payment: Cash at counter". `unservedItemIds` rỗng nên không có cảnh báo.
3. Bấm "Confirm checkout" → hộp thoại "Close Session A and record 180,000 ₫ (cash)?" → đồng ý gửi `POST .../checkout { fingerprint, expectedTotal }`.
4. Máy chủ chạy BR39.2, rồi trong một giao dịch: `applyCheckoutDecisions` (không có việc), ghi `checkout_record`, `closeSession` (BR41.1). Trả 200 `{ checkoutId, total, paymentMethod }`.
5. M3 báo toast "Session A closed · 180,000 ₫" và quay về M1; bàn thấy phiên biến mất (kênh `staff` nhận `session.closed`).
6. Phiên chưa có đơn: bước 1 hiện "No orders in this session." Total 0; Confirm bình thường (AC6.1.4).

## Luồng 2 — Checkout khi còn món chưa phục vụ (US6.2, AC6.2.1, AC6.2.2)

1. Preview có `unservedItemIds` ≠ rỗng. Bước 1 hiện Alert warning "2 items are not served yet" và nút "Next: choose" (đi bước 2). Nhãn tiến trình bằng chữ "Step 1 of 2" / "Step 2 of 2".
2. Bước 2: mỗi món chưa phục vụ một nhóm ba nút Take away / Cancel / Wait, chưa chọn sẵn (BR38.2). Tổng cập nhật ngay theo BR38.3. Món đã Served và món đã Cancelled hiện dạng chỉ đọc.
3. Tuỳ lựa chọn:
   - **Có món Wait:** nút chính là "Keep session open"; bấm chỉ quay về M1 hoặc bước 1, không gọi máy chủ; không lựa chọn nào được áp dụng, phiên mở, các món khác còn nguyên (BR40.4, AC6.2.2).
   - **Không có Wait, đủ lựa chọn:** nút "Confirm checkout" bật; luồng như bước 3 của Luồng 1 kèm `decisions` (chỉ takeAway và cancel).
4. Máy chủ (BR40): Take away đặt cờ; Cancel đóng yêu cầu chờ superseded rồi hủy món; ghi `itemDecisions`; đóng phiên; commit; phát sự kiện.
5. Kết quả như AC6.2.1: tổng gồm Tra Da (Take away) không gồm Goi Cuon (Cancel); phiên đóng; K1 giữ Tra Da kèm TAKE AWAY và vé của Goi Cuon biến mất.

## Luồng 3 — M3 tự cập nhật và "Order changed" (US6.2, AC6.2.3, AC6.2.4)

1. M3 đăng ký kênh `session:{id}`. Món đổi trạng thái (bếp chuyển Served), đơn mới, yêu cầu hủy: M3 gộp món và tải lại preview sau 300 ms (BR44.2).
2. Món chọn Take away/Cancel mà đã thành Served: bỏ quyết định, hiện tag; tổng và fingerprint lấy từ máy chủ.
3. Đơn mới giữa hai lần xem: nếu quản lý đã bấm Confirm, máy chủ trả 409 `ORDER_CHANGED` kèm preview mới; M3 vẽ lại danh sách và tổng mới, báo "Order changed, please review", không đổi gì ở máy chủ, quản lý xem lại và xác nhận lần nữa (BR39.3).
4. Quản lý khác vừa checkout: M3 nhận `session.closed` và chuyển trạng thái chỉ đọc "Checked out".

## Luồng 4 — Sau checkout: từ chối 100% và màn "session ended" (US6.1, AC6.1.2, AC6.1.3)

1. Thiết bị khách đang mở menu nhận `session.closed` (kênh `session:{id}`) → client dừng kết nối, xóa phiên lưu → `/c6?reason=closed` ("This session is closed ... The bill is paid at the counter...").
2. Thiết bị đang offline: lúc nối lại, snapshot thấy phiên đóng hoặc lệnh ghi đầu tiên nhận 409 `SESSION_CLOSED`; kết quả như (1).
3. Mọi lệnh ghi và đọc của thiết bị phiên đó: 409 `SESSION_CLOSED` (BR42.1). Tạo QR mời: 409. QR chưa dùng: vô hiệu, mở C6 (BR42.2).
4. 1-B cùng bàn vẫn đặt bình thường (AC6.1.3).
5. Bếp và phục vụ vẫn chuyển, lùi, Remake món Take away; không hủy được (BR43.1).

## Luồng 5 — Lỗi giữa chừng (US6.1, AC6.1.5)

Trong bước (6) của BR39.2 có ngoại lệ bất ngờ (lỗi ghi đĩa, lỗi hook): giao dịch rollback, phiên mở, không `checkout_record`, món và yêu cầu hủy nguyên vẹn, mã QR còn dùng được, không sự kiện nào phát. Phản hồi 500 `CHECKOUT_FAILED` "Checkout failed. Nothing was changed."; M3 hiện Banner và cho bấm lại (BR41.2).

## Bảng quyền thao tác

| Thao tác | SuperAdmin | Manager | Waiter | Kitchen | Khách |
|---|---|---|---|---|---|
| `GET .../checkout-preview`, `POST .../checkout` | có | có | 403 | 403 | 403 (thiết bị khách không có trong `x-roles`) |
| Chuyển/lùi/Remake món Take away của phiên đóng | theo bảng U5 | theo bảng U5 | theo bảng U5 | theo bảng U5 | không có |
| Hủy món Take away của phiên đóng | 409 | 409 | 409 | 403 | 409 |

## Tình huống tranh chấp và biên đã xét

| Tình huống | Kết quả |
|---|---|
| Đơn mới sau khi quản lý xem tổng 275,000 | 409 ORDER_CHANGED + preview mới; không thay đổi (AC6.2.4) |
| Món chưa phục vụ thành Served giữa hai lần xem | fingerprint đổi → ORDER_CHANGED; quyết định của món đó bỏ |
| Yêu cầu hủy đang chờ trên món Cooking chọn Cancel | đóng superseded rồi hủy món; một cancel.decided, một item.changed |
| Yêu cầu hủy đang chờ trên món chọn Take away | đóng superseded; món chạy tiếp, không hủy được (BR40.3) |
| Một Wait và một Cancel | lượt bị hủy; không lựa chọn nào áp dụng (AC6.2.2) |
| Gọi API với Wait | 422 CHECKOUT_WAIT; không thay đổi (BR40.4) |
| Quyết định thiếu, thừa, hoặc trỏ món Served | 400 VALIDATION_FAILED (BR40.5) |
| Hai quản lý xác nhận cùng lúc | một 200, một 409 SESSION_CLOSED (BR41.3) |
| Gửi lại Confirm sau mất mạng (cùng khóa) | trả lại đúng 200 cũ (BR9.1) |
| Waiter gọi trực tiếp | 403 (AC6.1.7) |
| Phiên đã đóng | preview `canConfirm = false`; confirm 409 SESSION_CLOSED |
| Take away bị lùi về New khi phiên đóng | vẫn hiện trên K1 (BR23.7) |
| Tất cả món Cancel, không còn món tính tiền | tổng 0, phiên đóng; hợp lệ |
| Thiết bị khách mất mạng lúc checkout | C6 ở lần nối lại hoặc lần thao tác kế (AC6.1.2) |

## Điểm cần xác nhận (mặc định đã áp dụng)

- **(i) Wait là quyết định của giao diện, không phải lệnh gửi máy chủ.** "Keep session open" chỉ đóng bước 2 mà không gọi `POST`; máy chủ vẫn trả 422 khi nhận `wait` để chặn lời gọi trực tiếp. Phương án khác: luôn gửi `wait` lên máy chủ để có dòng nhật ký "checkout cancelled"; bị loại vì thêm một lượt mạng, một lỗi mà không có thay đổi nào để ghi.
- **(ii) Yêu cầu hủy đang chờ đóng "superseded" cho cả món Cancel lẫn món Take away,** và không có lựa chọn nào được chọn sẵn ở bước 2. Phương án khác: đóng "closed" (BR22.6) cho món Take away; bị loại vì "closed" dành cho đường phòng thủ, còn checkout là quyết định rõ ràng của quản lý (FR7).
- **(iii) `expectedTotal` là tùy chọn trong thân yêu cầu** để bản U1 và test cũ không đổi; M3 luôn gửi. Phương án khác: bắt buộc; bị loại vì đổi hợp đồng U1 không cần thiết.
- **(iv) Cancel của checkout không hoàn kho hay hoàn tiền:** bản demo không có kho theo món (U3) và thu tiền mặt theo tổng đã chốt (BL-11).

## Thay đổi hợp đồng và mã dùng chung

- `packages/contracts/src/schemas.ts`: `CheckoutChoice`, `CheckoutDecision`, `CheckoutBodySchema` (thêm `expectedTotal?`, `decisions?`), `CheckoutPreviewSchema` (thêm `unservedItemIds`); `errors.ts`: câu mặc định của `CHECKOUT_WAIT`.
- `packages/core/src/checkout/index.ts`: BR38–BR41; `packages/core/src/kitchen-workflow/index.ts`: `applyCheckoutDecisions` (không đổi `transition`, `board`, `decideCancel`).
- `apps/server/src/api/routes.ts`: route checkout đọc thêm thân; không route mới.
- `apps/web`: M3 hai bước (xem `frontend-components.md`), `lib/checkout.ts`; C6 và K1 không đổi.
- `docs`: cập nhật `contract-summary.md` ghi chú C14 là đã có thân. Không đổi chữ ký đã có; các Unit khác không phải sửa mã.
