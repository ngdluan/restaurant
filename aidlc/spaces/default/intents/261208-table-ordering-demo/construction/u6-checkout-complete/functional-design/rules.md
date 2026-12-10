# Business Rules — U6 `u6-checkout-complete`

Quy tắc của U6 đánh số từ BR38, nối tiếp BR37 của U8 (BR1–BR9 U1, BR11–BR14 U2, BR15–BR18 U3, BR19–BR22 U4, BR23–BR26 U5, BR27–BR29 U7, BR30–BR37 U8). Chỉ ghi phần U6 thêm hoặc đổi; hành vi đã có được dẫn bằng số quy tắc cũ (BR8.1–BR8.5 của U1, BR21.9 và BR22.6 của U4, BR23.7 của U5). Nguồn: `stories.md` (US6.1, US6.2), `requirements.md` (FR8.1–FR8.7, FR5.7, FR6.3, FR7, NFR4, NFR5), `components.md` (Checkout), `contract-summary.md` (C6, C14, mã lỗi), mã `packages/core/src/{checkout,kitchen-workflow,table-sessions}`.

Thứ tự kiểm tra của `POST /sessions/{id}/checkout` (BR39.2): xác thực (401) → vai trò Manager/SuperAdmin (403) → phiên tồn tại (404) và đang mở (409 SESSION_CLOSED) → kiểm đầu vào và quyết định (400) → fingerprint và tổng (409 ORDER_CHANGED) → có `wait` (422 CHECKOUT_WAIT) → áp dụng (500 CHECKOUT_FAILED nếu lỗi).

```yaml
rules:
  # ---- BR38: xem trước (M3 bước 1 và bước 2) ----
  - id: BR38.1
    statement: Xem trước không còn chặn khi còn món chưa phục vụ; nó liệt kê các món đó để quản lý chọn.
    category: constraint
    applies_to: Checkout
    trigger: GET /sessions/{id}/checkout-preview
    logic: >-
      Thay BR8.2 của U1. unservedItemIds = id của món có status ∈ {New, Cooking, Ready} (theo orderedAt tăng dần).
      canConfirm = phiên đang mở (không còn phụ thuộc món chưa phục vụ). blockedReason là null khi phiên mở; "This session is closed" khi phiên đã đóng (canConfirm = false).
      Phiên chưa có đơn: items rỗng, total 0, unservedItemIds rỗng, canConfirm = true (AC6.1.4).
    violation: 404 NOT_FOUND khi phiên không có
    source: FR8.1, FR8.3, AC6.1.4

  - id: BR38.2
    statement: Bước 2 yêu cầu quản lý chọn rõ một cách cho từng món chưa phục vụ; không có lựa chọn mặc định.
    category: constraint
    applies_to: M3
    trigger: M3 bước 2
    logic: >-
      Mỗi món trong unservedItemIds có nhóm ba nút Take away, Cancel, Wait, không nút nào được chọn sẵn. Nút Confirm checkout bị vô hiệu cho tới khi mọi món đã có lựa chọn.
      Lý do: chọn nhầm thay quản lý sẽ ghi sai tiền (Take away tính tiền, Cancel không tính). Đây là điểm cần xác nhận (ii).
    violation: Không có (chỉ là trạng thái giao diện; máy chủ vẫn kiểm BR40.5)
    source: FR8.3, mockups M3

  - id: BR38.3
    statement: Tổng tiền hiển thị và ghi là Σ giá chốt × số lượng của món chưa Cancelled, trừ các món chọn Cancel.
    category: calculation
    applies_to: Checkout, CheckoutRecord.total
    trigger: preview, M3 bước 2, confirm
    logic: >-
      total = Σ unitPrice × quantity trên món có status ≠ Cancelled VÀ không chọn Cancel; món Take away và món Wait (khi còn hiển thị) tính vào tổng.
      Máy khách tính lại tổng ngay khi quản lý đổi lựa chọn bằng cùng hàm checkoutTotal (không thuế, không phí, formatMoney()). Máy chủ tính lại độc lập lúc confirm (BR39.3).
    violation: Không có
    source: FR8.2, FR8.3, AC6.2.1

  # ---- BR39: xác nhận, thứ tự kiểm tra, fingerprint ----
  - id: BR39.1
    statement: Chỉ Manager và SuperAdmin xác nhận checkout; Waiter và Kitchen bị từ chối trước mọi việc khác.
    category: authorization
    applies_to: Checkout
    trigger: GET .../checkout-preview, POST .../checkout
    logic: x-roles là [SA, M] ở ApiLayer (U1) và kiểm lại trong Checkout.confirm (BR8.1). Nút Checkout trên M1 chỉ hiện cho hai vai trò này.
    violation: 403 FORBIDDEN "You don't have access"
    source: FR8.1, AC6.1.7, AC1.1.3

  - id: BR39.2
    statement: Thứ tự kiểm tra cố định để lỗi luôn cùng một kết quả và không có thay đổi nào xảy ra trước khi mọi kiểm tra đạt.
    category: constraint
    applies_to: Checkout
    trigger: POST /sessions/{id}/checkout
    logic: >-
      (1) vai trò → (2) phiên mở (assertSessionOpen, đọc trong giao dịch ghi) → (3) hình dạng thân và quyết định (BR40.5) → (4) fingerprint và expectedTotal (BR39.3) → (5) có quyết định wait (BR40.4) → (6) áp dụng và đóng phiên (BR41.1).
      Mọi kiểm tra trước (6) chỉ đọc; chỉ (6) ghi. Gửi lại cùng Idempotency-Key và cùng nội dung sau thành công trả lại đúng 200 cũ, không trả SESSION_CLOSED (BR9.1).
    violation: theo từng bước
    source: FR8.4, FR8.7, NFR4

  - id: BR39.3
    statement: Xác nhận gửi kèm fingerprint của danh sách món và tổng mà quản lý đang thấy; lệch thì từ chối, không đổi gì.
    category: constraint
    applies_to: Checkout
    trigger: POST /sessions/{id}/checkout
    logic: >-
      fingerprint là băm của (orderItemId, status, version) mọi món cộng tổng chưa áp lựa chọn (hàm `fingerprint` của U1, không đổi). Đơn mới, món bị hủy, hoặc món chưa phục vụ đã thành Served (hoặc lùi trạng thái) đều đổi version hoặc thêm dòng nên fingerprint đổi.
      Thêm expectedTotal (tùy chọn): tổng quản lý thấy SAU khi áp lựa chọn (BR38.3). Có expectedTotal thì máy chủ tính total theo BR38.3 từ quyết định trong thân và so; khác nhau cũng là ORDER_CHANGED. Vắng expectedTotal thì bỏ qua phép so này (tương thích U1).
      Phản hồi 409 mang details là CheckoutPreview mới (items, total, fingerprint, unservedItemIds) để M3 vẽ ngay mà không gọi thêm.
    violation: 409 ORDER_CHANGED "Order changed, please review"
    source: FR8.7, AC6.2.4, R-02

  # ---- BR40: áp dụng lựa chọn ----
  - id: BR40.1
    statement: Take away vẫn tính tiền, đặt nhãn TAKE AWAY, món tiếp tục chạy trên bảng bếp kể cả sau khi phiên đóng.
    category: derivation
    applies_to: KitchenWorkflow (ItemProgress.takeAway)
    trigger: applyCheckoutDecisions, choice = takeAway
    logic: >-
      Đặt item_progress.take_away = true và tăng version, KHÔNG đổi status, statusChangedAt hay remakeCount. Phát item.changed (kênh kitchen, staff, session:{id}) mang OrderItemView có takeAway = true.
      Cờ chỉ đi một chiều. K1 đã hiện nhãn (ItemRow) và đã giữ món Take away lùi về New (BR23.7); U6 chỉ là bên đặt cờ.
    violation: Không có
    source: FR8.3, AC6.2.1, FR5.7

  - id: BR40.2
    statement: Cancel hủy ngay món chưa phục vụ, bỏ qua bước duyệt của bếp và quy tắc "chỉ hủy món New".
    category: constraint
    applies_to: KitchenWorkflow
    trigger: applyCheckoutDecisions, choice = cancel
    logic: >-
      Món New, Cooking hoặc Ready chuyển sang Cancelled bằng một hàm riêng của KitchenWorkflow (cùng cơ chế cập nhật có điều kiện theo (status, version) của `transition`, version + 1, statusChangedAt = bây giờ), không đi qua `cancelItem` (BR6.6) và không qua `decideCancel`.
      Món Cancelled không tính vào total (BR38.3) và biến khỏi K1: vé của nó không còn món sống nên `ticketColumn` trả null (BR6.3). Phát item.changed.
      Không có hoàn tiền: tiền mặt thu tại quầy theo tổng đã chốt (A, BL-11).
    violation: Không có (đã qua fingerprint nên trạng thái đúng như quản lý thấy)
    source: FR8.3, FR7.3, AC6.2.1

  - id: BR40.3
    statement: Mọi yêu cầu hủy đang chờ của phiên đóng bằng "superseded" trong cùng giao dịch, trước khi món bị hủy.
    category: constraint
    applies_to: KitchenWorkflow (CancelRequest)
    trigger: applyCheckoutDecisions
    logic: >-
      Trước tiên, với mọi yêu cầu chờ của món thuộc phiên (decision IS NULL): closeCancelRequest(tx, id, "superseded", null) (cập nhật có điều kiện, cờ cancelRequested tắt, cancelRevision tăng, phát cancel.decided). Áp cho cả món chọn Cancel và món chọn Take away (sau checkout không ai hủy được món Take away, AC4.2.5, nên yêu cầu không còn nghĩa).
      Sau đó mới chuyển món chọn Cancel sang Cancelled, nên `transition` không gặp yêu cầu chờ nào để đóng đôi. Sau cùng hook onSessionClosing (closePendingForSession, BR22.6) chạy trong closeSession và thường thấy 0 yêu cầu.
      Đây là điểm cần xác nhận (ii): superseded cho cả hai loại món, thay cho "closed".
    violation: Không có
    source: FR7 (superseded by checkout), BR21.9, BR22.6, C14

  - id: BR40.4
    statement: Chỉ cần một món chọn Wait thì cả lượt checkout bị hủy: không lựa chọn nào được áp dụng, phiên vẫn mở.
    category: constraint
    applies_to: Checkout, M3
    trigger: M3 nút "Keep session open"; POST có choice = wait
    logic: >-
      Phía M3: có món chọn Wait thì nút chính đổi thành "Keep session open", bấm chỉ đóng bước 2 và quay về bước 1/M1, KHÔNG gọi máy chủ (không có gì để ghi). Đây là điểm cần xác nhận (i).
      Phía máy chủ (đường phòng thủ cho lời gọi trực tiếp): bước (5) của BR39.2 thấy choice = wait thì trả 422 CHECKOUT_WAIT trước khi gọi KitchenWorkflow, nên không có thay đổi nào (R-06). Wait của món Served hay không có trong phiên là lỗi đầu vào (BR40.5).
    violation: 422 CHECKOUT_WAIT "Checkout cancelled. Some items are set to Wait."
    source: FR8.3, AC6.2.2, R-06

  - id: BR40.5
    statement: Quyết định phải phủ đúng tập món chưa phục vụ: mỗi món một quyết định, không thừa, không thiếu.
    category: validation
    applies_to: Checkout
    trigger: POST /sessions/{id}/checkout
    logic: >-
      Gọi U = tập món có status ∈ {New, Cooking, Ready} tại thời điểm giao dịch. Phải có: mỗi orderItemId của U đúng một quyết định; quyết định không trỏ tới món ngoài U (món Served, Cancelled, của phiên khác, hay không tồn tại); không trùng orderItemId. Tối đa 200 quyết định.
      U rỗng thì decisions vắng hoặc rỗng đều hợp lệ (bản U1). Vi phạm trả 400 VALIDATION_FAILED, fields.decisions nêu lý do. Kiểm sau phép fingerprint theo BR39.2 nhưng nếu danh sách món đã đổi thì fingerprint bắt trước (ORDER_CHANGED).
    violation: 400 VALIDATION_FAILED
    source: FR8.3, NFR6

  - id: BR40.6
    statement: Checkout ghi ảnh chụp các quyết định cùng tổng để đối chiếu tiền.
    category: constraint
    applies_to: CheckoutRecord
    trigger: confirm thành công
    logic: >-
      itemDecisions = mảng CheckoutItemDecision (orderItemId, choice, statusAtCheckout, dishName, quantity, unitPrice) theo orderedAt; chỉ chứa takeAway và cancel. Ghi cùng bản ghi trong cùng giao dịch (BR41.1). Không có bảng hay cột mới.
    violation: Không có
    source: FR8.4, NFR4

  # ---- BR41: tất cả hoặc không có gì ----
  - id: BR41.1
    statement: Một lần xác nhận chạy trong một giao dịch ghi duy nhất: ghi bản ghi, áp lựa chọn, đóng phiên, vô hiệu mã QR.
    category: constraint
    applies_to: Checkout, KitchenWorkflow, TableSessions
    trigger: confirm
    logic: >-
      Trong cùng tx (ADR-011): (a) áp lựa chọn (BR40.1–BR40.3), (b) ghi checkout_record, (c) closeSession: status closed, closedAt, vô hiệu mọi JoinCode chưa dùng (BR8.4), bộ đếm bàn giảm, hook đóng nốt yêu cầu chờ; (d) sự kiện session.closed, item.changed, cancel.decided được gom và chỉ phát SAU khi giao dịch ngoài cùng commit.
      Vì SQLite chỉ có một người ghi tại một thời điểm, không có lệnh ghi nào của khách hay nhân viên chen vào giữa các bước.
    violation: lỗi giữa chừng → BR41.2
    source: FR8.4, NFR4, AC6.1.5

  - id: BR41.2
    statement: Lỗi bất ngờ giữa chừng thì rollback toàn bộ, không phát sự kiện nào, và báo "Checkout failed. Nothing was changed."
    category: constraint
    applies_to: Checkout
    trigger: ngoại lệ không phải DomainError trong bước (6) của BR39.2
    logic: >-
      Checkout.confirm bọc bước áp dụng trong try/catch: ngoại lệ không phải DomainError được ghi nhật ký (BR41.4) rồi ném lại thành DomainError("CHECKOUT_FAILED"). Giao dịch ghi bị rollback vì ngoại lệ thoát khỏi tx, nên phiên vẫn mở, không có checkout_record, món không đổi, mã QR còn nguyên, và vì sự kiện chỉ phát sau commit nên không có sự kiện nào.
      DomainError (ORDER_CHANGED, VALIDATION_FAILED, CHECKOUT_WAIT, SESSION_CLOSED) đi qua nguyên vẹn, không bị đổi thành CHECKOUT_FAILED. Phản hồi 500 không được lưu cho khóa Idempotency, nên bấm lại là chạy lại từ đầu.
    violation: 500 CHECKOUT_FAILED "Checkout failed. Nothing was changed."
    source: FR8.4, AC6.1.5, NFR4

  - id: BR41.3
    statement: Hai quản lý xác nhận cùng lúc thì chỉ một người thành công.
    category: constraint
    applies_to: Checkout
    trigger: hai POST checkout đồng thời cho cùng phiên
    logic: Giao dịch ghi tuần tự; lệnh sau thấy phiên đã đóng ở bước (2) và nhận 409 SESSION_CLOSED. Ràng buộc UNIQUE(checkout_record.session_id) là chốt chặn cuối. Cùng Idempotency-Key thì nhận lại đúng 200 cũ (BR9.1).
    violation: 409 SESSION_CLOSED
    source: FR8.1, NFR4

  - id: BR41.4
    statement: Nhật ký checkout không chứa dữ liệu khách; ghi số lượng và kết quả.
    category: constraint
    applies_to: Checkout
    trigger: mỗi lần xác nhận
    logic: >-
      opLog "checkout.confirmed" mang sessionId (ULID, không phải nhãn người), total, số món takeAway, số món cancel, số yêu cầu superseded, durationMs; "checkout.rejected" mang code; "checkout.failed" mang tên lớp lỗi, không mang nội dung SQL hay thân yêu cầu.
    violation: Không có
    source: NFR14, NFR6

  # ---- BR42: thu hồi quyền sau checkout ----
  - id: BR42.1
    statement: Sau checkout, 100% thao tác của mọi thiết bị thuộc phiên bị từ chối với 409 SESSION_CLOSED.
    category: authorization
    applies_to: mọi route của khách có sessionId, mọi lệnh ghi theo phiên
    trigger: sau khi phiên closed
    logic: >-
      Không viết cơ chế mới; U6 chứng minh BR8.5 bằng ma trận test (NFR5.8): thêm dòng giỏ, sửa dòng, xóa dòng, gửi đơn, hủy món New, yêu cầu hủy món, rút yêu cầu hủy, tạo QR mời, dùng QR chưa dùng của phiên, gọi trợ lý AI (U8, BR30.1), đọc lịch sử và đọc giỏ. Thiết bị khách bị chặn ngay ở authenticateDevice (SESSION_CLOSED), nên cả route đọc cũng trả 409; máy khách coi 409 SESSION_CLOSED là "dừng, sang C6" (realtime/client.ts).
      Phiên khác trên cùng bàn (1-B) không bị ảnh hưởng: phép kiểm theo sessionId, không theo bàn (AC6.1.3).
      Nhân viên đặt hộ cho phiên đã đóng nhận "This session is closed" ở W1, không thấy C6 của khách (AC5.1.4, BR26).
    violation: 409 SESSION_CLOSED "This session is closed"
    source: FR8.5, NFR5, AC6.1.3, AC2.3.3, AC3.3.6

  - id: BR42.2
    statement: Mã QR của phiên bị vô hiệu và không thể cấp mã mới; muốn gọi tiếp phải mở phiên mới.
    category: constraint
    applies_to: TableSessions (JoinCode)
    trigger: checkout; tạo mã sau checkout; dùng mã cũ
    logic: >-
      closeSession đặt invalidatedAt cho mọi JoinCode chưa dùng (BR8.4). createJoinCode sau đó gặp assertSessionOpen nên 409 SESSION_CLOSED (AC2.3.3). Dùng mã cũ: join trả 409 SESSION_CLOSED, client mở C6 lý do "closed". Thiết bị cũ không được chuyển sang phiên khác (FR3.7).
    violation: 409 SESSION_CLOSED
    source: FR8.4, FR3.7, AC2.3.3

  - id: BR42.3
    statement: Thiết bị đang mở menu chuyển sang màn "session ended" (C6) qua realtime; thiết bị mất mạng chuyển ở lần nối lại hoặc lần thao tác kế tiếp.
    category: derivation
    applies_to: web (guest), Realtime
    trigger: session.closed; kết nối lại; lệnh ghi bị 409 SESSION_CLOSED
    logic: >-
      Đã có từ U4: client dừng kênh khi nhận session.closed, snapshot thấy phiên đóng, hoặc request nhận 409 SESSION_CLOSED, rồi điều hướng tới /c6?reason=closed (xóa phiên lưu ở máy). Nội dung C6: "This session is closed" và "Thank you for dining with us! The bill is paid at the counter..." (closed-view.tsx).
      U6 thêm test đầu-cuối cho hai nhánh (đang mở menu; mất mạng rồi nối lại) mà U4 chỉ kiểm từng phần. C6 không đổi chữ và không hiện tiền hay trạng thái món (A6).
    violation: Không có
    source: FR6.3, AC6.1.2, A6

  # ---- BR43: món Take away sau khi phiên đóng ----
  - id: BR43.1
    statement: Món Take away của phiên đã đóng vẫn chuyển, lùi và Remake được; không ai hủy được.
    category: authorization
    applies_to: KitchenWorkflow
    trigger: advance, revert, remake, cancelItem, requestCancel trên món của phiên đóng
    logic: >-
      advance, revert, remake không gọi assertSessionOpen (U5), nên bếp và phục vụ làm tiếp theo bảng quyền cũ (FR5.7, AC4.2.5). cancelItem và requestCancel có assertSessionOpen nên trả 409 SESSION_CLOSED, kể cả cho nhân viên (một món Take away New cũng không hủy được).
      Món Take away Served rời K1 theo luật Served-hôm-nay (BR6.4); món lùi về New xuất hiện lại (BR23.7). Không thay đổi hàm nào của U5 cho các luồng này; U6 chỉ thêm test.
    violation: 409 SESSION_CLOSED (hủy)
    source: FR5.7, AC4.2.5, FR8.3

  - id: BR43.2
    statement: Món Cancel của checkout biến khỏi K1 và khỏi M3; món Take away giữ trên K1 kèm nhãn.
    category: derivation
    applies_to: K1, M3
    trigger: item.changed sau checkout
    logic: >-
      K1 hợp nhất theo (version, cancelRevision) (BR22.7); món Cancelled làm vé hết món sống nên vé biến mất ở lần vẽ lại (regroup). Món Take away hiện nhãn TAKE AWAY nhờ OrderItemView.takeAway = true. Bảng thu tiền của phiên đã đóng không còn ở M1 (bàn trống đi theo bộ đếm).
    violation: Không có
    source: FR8.3, AC6.2.1

  # ---- BR44: sự kiện và màn M3 ----
  - id: BR44.1
    statement: Không thêm loại sự kiện SSE; thứ tự phát đảm bảo client luôn thấy món trước phiên đóng.
    category: derivation
    applies_to: Realtime
    trigger: confirm commit
    logic: >-
      Thứ tự phát trong tx: cancel.decided (superseded) → item.changed (Cancelled hoặc takeAway) → session.closed. Mọi sự kiện đi cùng một lần commit ngoài cùng (ADR-011), nên người nghe thấy trạng thái cuối nhất quán; bản hợp nhất theo version (BR22.7) chịu được đảo thứ tự.
    violation: Không có
    source: FR6.3, ADR-011, ADR-010

  - id: BR44.2
    statement: M3 tự cập nhật danh sách món khi trạng thái món đổi; quyết định đã chọn được giữ cho món còn chưa phục vụ.
    category: derivation
    applies_to: M3
    trigger: item.changed, order.placed, cancel.requested, cancel.decided, session.closed trên kênh session:{id}
    logic: >-
      M3 đăng ký useRealtime([`session:${id}`]) (nhân viên đăng ký được kênh phiên, canSubscribe). Khi có sự kiện: gộp món (mergeItem), tải lại preview sau 300 ms (gộp nhiều sự kiện) để lấy fingerprint và total mới của máy chủ. Quyết định giữ theo orderItemId nếu món vẫn chưa phục vụ; món đã Served thì bỏ quyết định, hiện tag "Served just now"; món mới chưa phục vụ không có quyết định (BR38.2) và có Banner "Order changed, please review" cho tới khi quản lý chọn.
      Nhận session.closed khi M3 đang mở (quản lý khác vừa checkout): chuyển sang trạng thái "Checked out" chỉ đọc, vô hiệu mọi nút.
    violation: Không có
    source: FR8.6, AC6.2.3, AC6.2.4

  - id: BR44.3
    statement: Xác nhận checkout qua hộp thoại kèm tổng; thành công báo toast; lỗi hiện tại chỗ và không đóng M3.
    category: derivation
    applies_to: M3
    trigger: bấm Confirm checkout
    logic: >-
      Hộp thoại xác nhận: "Close Session {label} and record {total} (cash)?" (formatMoney, chữ khớp mockups M3). Đồng ý thì gửi POST với fingerprint, expectedTotal, decisions (chỉ takeAway và cancel) và Idempotency-Key mới cho mỗi lần mở bước xác nhận; bấm đúp không gửi hai lần (nút vô hiệu khi busy).
      200: toast "Session {label} closed · {total}", chuyển về M1. 409 ORDER_CHANGED: dùng details làm preview mới, giữ quyết định hợp lệ, Banner "Order changed, please review". 422 CHECKOUT_WAIT: Banner, phiên mở. 500 CHECKOUT_FAILED: Banner "Checkout failed. Nothing was changed.", nút Confirm dùng lại được. 409 SESSION_CLOSED: "This session is closed" và hiện kết quả đã ghi nếu có.
    violation: Không có
    source: FR8.4, FR8.7, AC6.1.5, AC6.2.4, mockups M3
```

## Bàn giao cho các giai đoạn sau

- NFR Requirements: thời gian checkout và tính tổng (BR38.3, BR41.1), độ bền khi rollback (BR41.2), 100% từ chối sau checkout (BR42.1), giới hạn số quyết định (BR40.5), nhật ký (BR41.4).
- Code Generation: thân `KitchenWorkflow.applyCheckoutDecisions`, mở rộng `Checkout.preview`/`confirm`, schema `CheckoutBody`/`CheckoutPreview`, M3 hai bước, test ma trận BR42.1 và test rollback BR41.2.
