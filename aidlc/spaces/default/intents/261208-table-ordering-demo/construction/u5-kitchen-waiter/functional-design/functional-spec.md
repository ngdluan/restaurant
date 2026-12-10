# Functional Spec — U5 `u5-kitchen-waiter`

Đặc tả hành vi của U5: các luồng, máy trạng thái, tình huống tranh chấp, thay đổi hợp đồng. Dữ liệu ở `entities.md`, quy tắc ở `rules.md` (BR23–BR26), màn hình ở `frontend-components.md`. U5 **hoàn thiện** phần bếp và phục vụ trên nền U1 (K1 và W1 khung, `advance`, `board`, `cancelItem`), U3 (`setAvailability`) và U4 (`requestCancel`, `withdrawCancel`, `closeCancelRequest`, `mergeItem`); tài liệu này không thiết kế lại các phần đó. Điểm xuất phát là mục "U5 nhận gì từ U4" ở `construction/u4-sessions-cart/functional-design/functional-spec.md`.

Stories U5 giao (theo `unit-of-work-story-map.md`): **US4.1** phần bếp duyệt hủy và kéo thả (AC4.1.4–AC4.1.8; AC4.1.1–AC4.1.3 là Skeleton của U1), **US4.2** (AC4.2.1–AC4.2.5), **US5.1** (AC5.1.1–AC5.1.5), **US5.2** (AC5.2.1–AC5.2.4), **US5.3** Could (hoãn, BR26.11); **US4.3** AC4.3.3 (đo, ở NFR); **US1.1** W1 đầy đủ (danh sách phiên, không có AC mới). Phần U4 đã giao: AC3.4.4–AC3.4.6 (phía khách), `requestCancel`, `withdrawCancel`.

## Hiện trạng và phần U5 thêm hoặc đổi

| Chủ đề | Đã có (mã nguồn) | U5 thêm hoặc đổi |
|---|---|---|
| Chuyển trạng thái | `advance`, bảng `NEXT`, `transition` (so status+version, hook expired khi sang Served) | `revert`, `remake`, hook expired khi Cooking -> New (BR23.1–BR23.6) |
| Duyệt hủy | `decideCancel` ném `NotImplementedError`; `closeCancelRequest` có sẵn | Viết thân `decideCancel` (BR24.1–BR24.7); route `POST /cancel-requests/{id}/decision` |
| Bảng bếp | `board()`, `K1` khung với nút "Start cooking, Mark ready, Mark served" từng món | "All →", kéo thả, menu `..`, Approve/Reject, nhãn Cancel requested; `board()` thêm nhánh Take away (BR23.7) |
| W1 | Danh sách phiên chỉ đọc và đếm theo trạng thái | Hai tab, Mark served, danh sách món của phiên, hủy hoặc yêu cầu hủy, lùi, Remake, Invite QR, Sold out, đặt hộ |
| Realtime | `mergeItem` (U4), `regroup`, kênh `kitchen`, `staff`, `session:*` | Không đổi; K1 và W1 dùng lại (BR26.10) |

## Luồng 1 — Bếp chuyển món, "All →" và kéo thả (US4.1, AC4.1.2)

1. K1 hiện bốn cột từ kênh `kitchen`. Mỗi dòng món có nút bước kế (Start cooking, Mark ready, Mark served) cho đúng trạng thái.
2. Bếp bấm nút trên một món: `POST /items/{id}/advance` với (status, version) đang thấy. Thành công thì `item.changed` đến mọi màn; thẻ chỉ đổi cột khi món thấp nhất đổi (BR6.3).
3. "All → <bước kế>" trên thẻ: máy khách gọi `advance` tuần tự cho từng món ở trạng thái của cột (BR26.1). Kết quả gộp thành một dòng thông báo nếu có món bị từ chối.
4. Kéo thả (BR26.2): kéo thẻ sang cột kế = "All →"; kéo một dòng món sang cột kế = `advance` món đó; thả sai cột = quay về, không gọi máy chủ. Bàn phím có đường tương đương.
5. Quản lý, Super admin xem K1 nhưng mọi nút và kéo thả bị tắt (AC4.1.6). Thẻ có mọi món Cancelled biến mất (AC4.1.4); cột Served chỉ hôm nay giờ Việt Nam (AC4.1.5, BR26.3).

## Luồng 2 — Lùi một bước và Remake (US4.2)

1. Menu `..` của món (K1) hoặc `...` (W1 cho món Served): "Back one step" và "Remake" (BR23.1, BR23.3). Waiter chỉ thấy các mục hợp lệ với Served.
2. Bấm "Back one step": `POST /items/{id}/revert` với (status, version). Máy chủ: vai trò → so (status, version) → bảng cạnh lùi (BR23.1, BR23.2).
3. Bấm "Remake" (món Ready hoặc Served): `POST /items/{id}/remake`; món về Cooking, `remakeCount + 1`, tổng không đổi. K1 hiện huy hiệu "Remade ×N" (N ≥ 1).
4. Món có yêu cầu hủy chờ: lùi Ready -> Cooking và Remake giữ yêu cầu; lùi Cooking -> New đóng yêu cầu "expired" (BR23.6) và K1 hiện dòng "Cancel request expired".
5. Món Take away của phiên đã đóng đi cùng đường, không kiểm phiên mở (BR23.5, AC4.2.5), và hiện lại trên K1 khi lùi về New (BR23.7).
6. Tranh chấp: hai người bấm cùng lúc, người sau nhận 409 STATUS_CONFLICT kèm món hiện tại; thông điệp tại chỗ (BR23.4, BR26.4).

## Luồng 3 — Bếp duyệt hoặc từ chối yêu cầu hủy (US4.1, AC4.1.7, AC4.1.8)

1. Yêu cầu của khách hoặc nhân viên đến (U4, `cancel.requested`): K1 hiện trên dòng món "Cancel requested", người gửi, ghi chú, nút Approve và Reject (chỉ Bếp, BR26.5).
2. Bếp bấm Approve hoặc Reject và xác nhận: `POST /cancel-requests/{id}/decision` với `{ decision, version }`.
3. Máy chủ, một `writeTx` (BR24.1–BR24.5): vai trò Kitchen → yêu cầu tồn tại → còn chờ → trạng thái món.
   - **Approve**, món Cooking hoặc Ready: món thành Cancelled (version + 1), yêu cầu `approved`, cờ tắt. Phát `item.changed` rồi `cancel.decided`. Món rời K1, rời tổng; khách thấy Cancelled ở History.
   - **Reject**: yêu cầu `rejected`, cờ tắt, món giữ nguyên. Phát `cancel.decided`; C4 hiện "Cancel rejected by kitchen" (U4, AC3.4.6).
   - **Món không còn Cooking/Ready** (đường phòng thủ): đóng `expired`, trả 200 `{ decision: expired }`, không đổi món (BR24.4).
   - **Đã đóng** (khách rút trước, Bếp khác quyết trước, expired, checkout): 409 `CANCEL_REQUEST_CLOSED` kèm `details.{decision, item}`; K1 vẽ lại, bỏ nút (BR24.5).
4. Trong lúc chờ, Bếp vẫn chuyển món (Cooking -> Ready); yêu cầu còn hiệu lực và Approve vẫn nhận (BR24.2, AC4.1.8).

## Luồng 4 — Phục vụ ở W1 (US5.2, US1.1)

1. W1 mở ở tab "Ready to serve" (mặc định): danh sách `readyItems` với số món trên tab (BR26.6). "Mark served" -> `advance`; món rời danh sách theo sự kiện (AC5.2.1).
2. Tab "Sessions": mỗi phiên mở là một dòng gồm bàn, nhãn phiên, số đơn, huy hiệu `pendingCancelRequests` và menu `...` (BR26.7). Mở một phiên thấy danh sách món của phiên (kênh `session:{id}`).
3. Hủy món New: "Cancel item" + xác nhận -> `cancelItem` (U1). Món Cooking hoặc Ready: "Request cancel" + ghi chú tùy chọn -> `requestCancel` (U4), hoặc "Withdraw cancel request" -> `withdrawCancel` (U4) (BR25.1). W1, K1 và C4 hiện "Cancel requested" trong ≤ 2 giây (AC5.2.3).
4. "Mark sold out": mở danh sách món với `Switch`; bật gọi `PATCH /dishes/{id}/availability` (U3) (BR26.8, AC5.2.2). Bếp không vào được W1 và máy chủ vẫn từ chối (AC5.2.4).
5. "Invite QR": `POST /sessions/{id}/join-codes` và hiện mã bằng thành phần QR có sẵn của M2.

## Luồng 5 — Đặt hộ (US5.1)

1. W1 hiện mọi phiên mở kèm số đơn (AC5.1.1). "Order for guest" ở phiên 1-B: đặt `OrderingFor` và chuyển sang C1 chế độ nhân viên.
2. C1 và C3 hiện dải sticky "Ordering for Table 1 - B" kèm `[Change]`. Thêm món, sửa giỏ, gửi đơn qua route của phiên (cookie nhân viên). Đơn ghi `placedByLabel = displayName`; K1 hiện tên người đặt (AC5.1.2).
3. `[Change]` mở danh sách phiên mở; chọn 3-A thì các món sau đó vào giỏ của 3-A (AC5.1.3).
4. Phiên vừa checkout: gửi đơn nhận SESSION_CLOSED; hiện "This session is closed" và nút về W1, không chuyển C6 (AC5.1.4, BR26.9). Quản lý đặt hộ như Phục vụ (AC5.1.5).

## Máy trạng thái món (cạnh U5 thêm, tô đậm trong ghi chú)

```mermaid
stateDiagram-v2
    [*] --> New
    New --> Cooking: advance Kitchen
    Cooking --> Ready: advance Kitchen
    Ready --> Served: advance Kitchen hoac Waiter
    Served --> Ready: revert Kitchen hoac Waiter U5
    Ready --> Cooking: revert Kitchen U5
    Cooking --> New: revert Kitchen U5 yeu cau cho thanh expired
    Ready --> Cooking: remake U5 remakeCount cong 1
    Served --> Cooking: remake U5 remakeCount cong 1
    New --> Cancelled: cancelItem U1
    Cooking --> Cancelled: Approve Kitchen U5
    Ready --> Cancelled: Approve Kitchen U5
    Cancelled --> [*]
```

Văn bản thay thế: đường tiến New, Cooking, Ready, Served (U1). U5 thêm lùi Served về Ready, Ready về Cooking, Cooking về New; Remake từ Ready hoặc Served về Cooking; bếp duyệt hủy đưa Cooking hoặc Ready sang Cancelled. Cancelled là cuối; Served không hủy được.

## Bảng quyền thao tác (chốt từ bảng phân quyền của `requirements.md`)

| Thao tác | Kitchen | Waiter | Manager / SuperAdmin | Khách |
|---|---|---|---|---|
| New -> Cooking -> Ready | có | không | không | không |
| Ready -> Served | có | có | không | không |
| Lùi Served -> Ready | có | có | không | không |
| Lùi Ready -> Cooking, Cooking -> New | có | không (403) | không | không |
| Remake (Ready hoặc Served) | có | có | không | không |
| Approve, Reject yêu cầu hủy | **chỉ Kitchen** | không | không | không |
| Gửi, rút yêu cầu hủy; hủy món New | không | có | có | có (phiên mình) |
| Bật Sold out | không | có | có | không |
| Đặt hộ | không | có | có | không |

## Tình huống tranh chấp và biên đã xét

| Tình huống | Kết quả |
|---|---|
| Hai Bếp cùng Approve một yêu cầu | Một thắng; người sau nhận `CANCEL_REQUEST_CLOSED` (decision approved), K1 vẽ lại |
| Khách rút đúng lúc Bếp Approve | Bên tới trước thắng; bên sau nhận `CANCEL_REQUEST_CLOSED`; không bao giờ có món Cancelled mà yêu cầu `withdrawn` |
| Bếp chuyển món Cooking -> Ready đúng lúc Approve | Approve vẫn thành công (version bị bỏ qua khi còn Cooking/Ready, BR24.2); món thành Cancelled |
| Bếp lùi Cooking -> New đúng lúc Approve | Bên tới trước thắng. Lùi trước: yêu cầu `expired`, Approve nhận 409 `CANCEL_REQUEST_CLOSED`. Approve trước: lùi nhận `STATUS_CONFLICT` "This item was cancelled" |
| Waiter và Bếp cùng bấm Served | Một thắng; người sau nhận `STATUS_CONFLICT` "This item is already Served" |
| Khách hủy món New đúng lúc Bếp Start cooking | Bên tới trước thắng (BR6.2, FR5.6); bên sau nhận thông báo kèm trạng thái hiện tại |
| "All →" khi một món vừa bị người khác chuyển | Món đó nhận `STATUS_CONFLICT`; các món còn lại vẫn chuyển; thẻ hiện "N of M items updated" |
| Món Remake đã có yêu cầu chờ | Yêu cầu giữ nguyên; Approve vẫn dùng được khi món Cooking |
| Bếp quyết định sau khi phiên checkout | Yêu cầu đã đóng ở checkout; nhận `CANCEL_REQUEST_CLOSED` |
| Phục vụ đặt hộ phiên đã checkout | `SESSION_CLOSED`, "This session is closed", ở lại màn nhân viên |
| Mất mạng giữa "All →" | Các lệnh đã tới máy chủ giữ nguyên; lệnh chưa gửi bị bỏ; nối lại thì ảnh chụp cho thấy đúng, không tự chạy lại |
| Qua 00:00 giờ Việt Nam khi K1 mở | Thẻ Served của ngày cũ rời cột ở lần tải lại hoặc khi đồng hồ máy khách qua 00:00 (BR26.3) |

## Thay đổi hợp đồng và mã dùng chung

Chỉ thêm route, thêm hàm, thêm hook; không đổi tên hay nghĩa cái đã có.

- **Route mới** (đã có ở `contract-summary.md`, x-owner U5): `POST /items/{id}/revert` (W, K), `POST /items/{id}/remake` (W, K), `POST /cancel-requests/{id}/decision` (K). Cả ba có `Idempotency-Key`, thân 8 KB (`BODY_LIMITS`).
- **Lõi** (`packages/core/src/kitchen-workflow/index.ts`): `revert`, `remake`; thân `decideCancel`; `transition` nhận thêm `remakeCount` tùy chọn và hook expired khi `to = New` (BR23.6); `board` thêm nhánh `takeAway` (BR23.7).
- **API** (`apps/server/src/api/routes.ts`): ba `defineRoute` mới; `opLog` mới: `item.revert`, `item.remake`, `cancel.approve`, `cancel.reject`, `cancel.expire` (NFR14.22).
- **Web:** `_staff.k1.tsx` đổi thành `KitchenBoard` có `@dnd-kit`; `_staff.w1.tsx` đổi thành `ServiceScreen` hai tab; C1/C3 nhận chế độ nhân viên; thêm dependency `@dnd-kit/core` (xem "Điểm cần xác nhận" (i) 4).
- **Không đổi:** `packages/db` (không migration), `ErrorCode`, sự kiện SSE, `mergeItem`, `GET /menu`.
- **Kiểm thử:** test cho BR23, BR24 (kể cả hai đường đua), quyền theo bảng trên, `board` với món Take away; test render K1 và W1.

## Sửa tài liệu thượng nguồn (U5 không tự sửa)

- `contract-summary.md`: mục `GET /waiter/ready` ở `x-roles` không dùng (W1 lấy `readyItems` từ kênh `staff`), nên xóa hoặc ghi "không dùng"; `POST /cancel-requests/{id}/decision` ghi thêm lỗi 409 `CANCEL_REQUEST_CLOSED` và 200 `expired`; `POST /items/{id}/revert` ghi thêm 400 `VALIDATION_FAILED` khi món New.
- `stories.md`: AC4.2.1 thêm "Từ New không lùi được"; AC4.1.8 ghi rõ yêu cầu cũng hết hiệu lực khi món lùi về New; US5.3 đánh dấu Deferred nếu W2 không làm.
- `requirements.md` FR5.4: ghi lùi Cooking -> New thuộc Bếp (Waiter chỉ Served -> Ready, đã có ở bảng phân quyền).
- `unit-of-work.md` U5: ghi thêm "board nhận món Take away lùi về New".

## Bàn giao cho NFR Requirements

- Số lệnh ghi dồn của "All →" (tới vài chục món) so với trần 120 yêu cầu ghi mỗi tài khoản mỗi phút của U4 (NFR6.26): cần quyết định riêng cho nhóm route chuyển trạng thái món.
- Độ trễ `item.changed`, `cancel.decided` tới K1, W1, C4 ≤ 2 giây ở quy mô NFR8 (AC4.3.3); kích thước `kitchen` snapshot với 40 phiên, vài trăm món.
- Kéo thả không làm mất khung hình trên máy tính bảng; trợ năng bàn phím cho kéo thả.
- Chạy lại `latency-report` sau khi `transition` thêm hook.

## Điểm cần xác nhận

Chia hai nhóm: (i) điểm cần người làm quyết định, kèm khuyến nghị; (ii) điểm thiết kế đã tự giải quyết (có thể đảo lại). Câu hỏi và đáp án mặc định ở `functional-design-questions.md`.

### (i) Cần người làm quyết định

1. **Lùi Cooking -> New đóng yêu cầu hủy chờ bằng `expired`.** ADR-003 liệt kê `expired` chỉ khi món sang Served hoặc không còn Cooking/Ready lúc Approve. Lùi về New làm món không còn đủ điều kiện có yêu cầu (BR21.2). Khuyến nghị: chấp nhận (BR23.6); phương án khác là cấm lùi Cooking -> New khi có yêu cầu chờ, làm bếp bị chặn không rõ lý do.
2. **`placedByLabel` là `displayName` của nhân viên và nằm trong `OrderItemView` phát cho khách cùng phiên.** AC5.1.2 cần K1 ghi tên phục vụ; U4 (BR20.7) đã tránh lộ `displayName` ở nhãn người thêm dòng giỏ. Khuyến nghị: chấp nhận (tên riêng ngắn của nhân viên quán, khách ngồi cùng bàn thấy ai đặt hộ); nếu muốn tránh thì đổi nhãn thành "by waiter" cho khách và chỉ K1 dùng tên, cần tách trường trong view.
3. **Approve bỏ qua `version` khi món còn Cooking hoặc Ready** (BR24.2). ADR-003 nói Approve và Reject mang version. Khuyến nghị: theo bàn giao của U4 điểm 5, vì bếp chuyển Cooking -> Ready giữa lúc xem và bấm không nên làm mất yêu cầu; `version` giữ để ghi vết.
4. **Thêm dependency `@dnd-kit/core` (npm).** `unit-of-work.md` và `mockups.md` đã chỉ định `@dnd-kit`; đây là thư viện đầu tiên U5 thêm vào `apps/web`. Khuyến nghị: chỉ dùng `@dnd-kit/core` (không cần `sortable`), ghim phiên bản trong `bun.lock`; kiểm tra API (sensors) ở Code Generation vì chưa tra được tài liệu thư viện ở bước thiết kế.
5. **Các sửa thượng nguồn** ở mục trên. Khuyến nghị: làm trước Build and Test.

### (ii) Thiết kế đã tự giải quyết

1. **"All →" là vòng lặp ở máy khách**, không thêm route gộp. Lý do: mỗi món đã có (status, version) riêng; route gộp cần hợp đồng mới và nửa-thành-công vẫn phải xử lý. Bù lại: số lệnh nhiều hơn (bàn giao NFR).
2. **Approve phát `item.changed` rồi `cancel.decided`** (hai sự kiện), để M3 của U6 và các màn chỉ nghe `item.changed` vẫn đúng, trong khi `cancel.decided` mang cờ đã cập nhật cho C4.
3. **Quyết định `expired` trả 200**, không 409, theo `contract-summary.md` (`decision: approved | rejected | expired`); chỉ yêu cầu đã đóng từ trước mới là 409 `CANCEL_REQUEST_CLOSED` (BR24.4 và BR24.5).
4. **`GET /waiter/ready` không dùng**; W1 lấy `readyItems` từ kênh `staff` đã có.
5. **Kênh `staff` vẫn tải lại ảnh chụp ở mỗi sự kiện** (hành vi U1); không tối ưu thành cập nhật gia tăng vì quy mô 20 bàn.
6. **Danh sách món của một phiên ở W1 đăng ký kênh `session:{id}`** thay vì gọi `history`; `history` chỉ là đường lui khi nối lại.
7. **Lùi từ New và Remake từ Cooking/New là 400 `VALIDATION_FAILED`**, không phải 409: đó là lệnh không hợp lệ chứ không phải tranh chấp. Món Cancelled vẫn là 409 `STATUS_CONFLICT`.
8. **Món Take away lùi về New vẫn hiện trên K1** bằng một nhánh điều kiện ở `board` (BR23.7), thay vì cấm lùi.
9. **Chế độ đặt hộ dùng cookie nhân viên và route của phiên**, không "mạo danh khách"; `OrderingFor` chỉ là trạng thái giao diện.
10. **Kéo một món sang cột kế được phép nhưng kéo thẻ lùi thì không**, theo `mockups.md` (Q3).
11. **Quản lý không có Approve/Reject** dù xem K1, theo bảng phân quyền: chỉ Bếp.
12. **W2 hoãn** (Could, thời hạn dưới 2 tuần).
