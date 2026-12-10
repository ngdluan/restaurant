# Frontend Components — U6 `u6-checkout-complete`

Nguồn: `functional-spec.md` và `rules.md` (BR38–BR44), mã hiện có `apps/web/src/routes/_staff.m3.$sessionId.tsx`, `routes/_staff.m1.tsx`, `routes/c6.tsx`, `components/{closed-view,kitchen/ItemRow}.tsx`, `realtime/{use-realtime,merge}.ts`, `lib/{api,hooks,staff}.ts`, thành phần `@app/ui` (`Banner`, `Button`, `Card`, `StatusBadge`, `formatMoney`). Mockup M3 trong `mockups.md`: hộp thoại 560 px, hai bước, `RadioGroup`, `AlertDialog`, toast.

Màn của U6: **M3 (viết lại thành hai bước)**. C6, K1, M1 và các màn khách **không đổi** ngoài test.

## Cây thành phần

```text
routes/_staff.m3.$sessionId.tsx → CheckoutScreen        [đổi]  điều phối preview, bước, gửi
├─ useCheckout(sessionId)                               [mới]  lib/checkout.ts: preview + realtime + quyết định
├─ CheckoutItemsTable                                   [mới]  bảng món: Item, Status, Amount, chế độ chỉ đọc
├─ UnservedChoices                                      [mới]  bước 2: nhóm Take away / Cancel / Wait mỗi món
│   └─ ChoiceGroup (role="radiogroup")                  [mới]  ba nút lớn ≥ 44 px, không chọn sẵn
├─ TotalBar                                             [mới]  Total + "Payment: Cash at counter"
├─ ConfirmCheckoutDialog                                [mới]  "Close Session A and record 275,000 ₫ (cash)?"
├─ CheckoutDone                                         [đổi]  trạng thái "Checked out" (từ m3-done)
lib/checkout.ts                                         [mới]  checkoutTotal(), initialChoices(), reconcileChoices(), buildBody()
```

`routes/_staff.m1.tsx`: giữ nút Checkout hiện có; không đổi. `components/closed-view.tsx` (C6): giữ nguyên chữ.

## Trạng thái và thao tác

| Thành phần | Trạng thái | Thao tác |
|---|---|---|
| `useCheckout` | `preview` (máy chủ), `choices: Record<orderItemId, "takeAway"\|"cancel"\|"wait">`, `step: 1\|2`, `status: "idle"\|"confirming"\|"done"\|"closedElsewhere"`, `notice` | tải `GET .../checkout-preview`; đăng ký `useRealtime([`session:${id}`])`; sau sự kiện thì chậm 300 ms rồi tải lại (hủy yêu cầu cũ); `setChoice`, `goStep`, `confirm` |
| `checkoutTotal(items, choices)` | hàm thuần | Σ `unitPrice × quantity` món chưa Cancelled và không chọn cancel (BR38.3); cùng công thức máy chủ |
| `reconcileChoices(oldChoices, items)` | hàm thuần | giữ lựa chọn của món vẫn chưa phục vụ; bỏ món đã Served/Cancelled; món chưa phục vụ mới không có lựa chọn; trả thêm cờ `changed` (BR44.2) |
| `buildBody(preview, choices)` | hàm thuần | `{ fingerprint, expectedTotal, decisions }` chỉ takeAway và cancel; `decisions` vắng khi không có món chưa phục vụ |
| `ConfirmCheckoutDialog` | `busy` | bấm đồng ý → `POST` với `Idempotency-Key` mới mỗi lần mở hộp thoại; vô hiệu khi busy (BR44.3) |

Dữ liệu gốc luôn là `preview` của máy chủ (fingerprint, total); `choices` chỉ là ý định ở máy khách. Tên món, giá, trạng thái chỉ đến từ `items` của preview và sự kiện, không giữ bản sao.

## Hiển thị theo trạng thái

| Trạng thái | Hiển thị |
|---|---|
| Đang tải lần đầu | "Loading..." |
| Bước 1, mọi món Served | bảng món, Total, "Payment: Cash at counter", nút "Confirm checkout" |
| Bước 1, còn món chưa phục vụ | thêm Banner warning "2 items are not served yet" và nút "Next: choose" |
| Bước 2 | `Step 2 of 2`; mỗi món chưa phục vụ một `ChoiceGroup`; Total cập nhật theo lựa chọn; Confirm vô hiệu cho tới khi mọi món có lựa chọn |
| Bước 2 có Wait | nút chính là "Keep session open" (variant secondary), không gọi máy chủ |
| `ORDER_CHANGED` | Banner "Order changed, please review", danh sách và tổng mới, giữ lựa chọn hợp lệ (BR44.3) |
| Món vừa thành Served | tag "Served just now" trên dòng, bỏ lựa chọn; Banner "Order changed, please review" nếu có món chưa phục vụ mới |
| Lỗi 500 | Banner "Checkout failed. Nothing was changed."; nút Confirm dùng lại được |
| 422 | Banner "Checkout cancelled. Some items are set to Wait." |
| Thành công | toast "Session A closed · 275,000 ₫", về M1 |
| Phiên đóng ở nơi khác | Card "Checked out" chỉ đọc, mọi nút vô hiệu |
| Vai trò không phải Manager/SuperAdmin | nút Confirm vô hiệu; máy chủ vẫn 403 (BR39.1) |

Dòng món Cancelled gạch ngang (như hiện có). Món Take away đã chọn hiện chữ "TAKE AWAY" cạnh trạng thái.

## Quy ước chung với U1–U5, U7, U8

- Mọi tiền dùng `formatMoney()`; mọi chữ giao diện tiếng Anh; ID kiểm thử `m3-*` giữ tên cũ (`m3-items`, `m3-total`, `m3-confirm`, `m3-done`, `m3-error`, `m3-blocked`, `m3-back`) và thêm `m3-step`, `m3-choice-{orderItemId}-{takeAway|cancel|wait}`, `m3-keep-open`, `m3-dialog-confirm`.
- Màn nhân viên: không có kênh nào khác ngoài `session:{id}`; không thêm đăng ký toàn cục.
- Trợ năng: nhóm lựa chọn là `role="radiogroup"` có `aria-label` "Choice for {dishName}", điều khiển bằng bàn phím (mũi tên); thay đổi Total và lỗi qua `role="status"`/`role="alert"`; nút cao ≥ 44 px (NFR9, NFR10).
- Khách ở C6: nội dung đang có là đủ (A6); không hiện tiền hay trạng thái món.

## Dọn mã

Bỏ nhánh `blockedReason` làm vô hiệu nút Confirm (chỉ còn dùng cho phiên đóng). Test hiện có của M3 chỉ phụ thuộc `m3-confirm` và `m3-total` nên giữ nguyên.
