# Business Rules — U5 `u5-kitchen-waiter`

Quy tắc của U5 đánh số từ BR23 để không trùng BR1–BR9 (U1), BR11–BR14 (U2), BR15–BR18 (U3), BR19–BR22 (U4). Chỉ ghi phần **U5 thêm hoặc đổi**; hành vi đã có được dẫn bằng số quy tắc cũ (BR6.1–BR6.6, BR8.5, BR9.1, BR21.x, BR22.7). Nguồn: `stories.md` (US4.1 phần duyệt hủy và kéo thả, US4.2, US4.3, US5.1, US5.2, US5.3), `requirements.md` (FR5.4–FR5.7, FR7.1–FR7.6, bảng phân quyền), ADR-003, mục "U5 nhận gì từ U4" của U4 và `mockups.md` (K1, W1).

Thứ tự kiểm tra chung của lệnh ghi lên món (từ U1, không đổi): xác thực (401) → vai trò theo `x-roles` (403) → món tồn tại (404) → quy tắc riêng → so (status, version) (409). Mọi lệnh ghi có `Idempotency-Key` (BR9.1).

```yaml
rules:
  # ---- BR23: lùi trạng thái và Remake (KitchenWorkflow) ----
  - id: BR23.1
    statement: Lùi trạng thái từng bước; Bếp lùi được ba bước, Phục vụ chỉ lùi Served về Ready.
    category: authorization
    applies_to: ItemProgress
    trigger: POST /items/{orderItemId}/revert với { expectedStatus, version } (K1 menu `..`, W1 menu `...`)
    logic: >-
      Bảng cạnh lùi: Served -> Ready (Kitchen, Waiter); Ready -> Cooking (Kitchen); Cooking -> New (Kitchen).
      Mỗi lần lùi đúng một bước; không lùi nhiều bước trong một lệnh (AC4.2.1).
      IF vai trò không phải Kitchen hoặc Waiter THEN FORBIDDEN (Manager, SuperAdmin, khách; BR6.5).
      IF Waiter mà expectedStatus khác Served THEN FORBIDDEN (AC4.2.2).
      Thành công: status = trạng thái trước, version + 1, statusChangedAt = bây giờ, phát item.changed.
    violation: 403 FORBIDDEN
    source: FR5.4, AC4.2.1, AC4.2.2

  - id: BR23.2
    statement: Món không có bước lùi thì lệnh bị từ chối rõ ràng.
    category: validation
    applies_to: ItemProgress
    trigger: revert khi expectedStatus là New hoặc Cancelled
    logic: >-
      Kiểm tra sau khi so (status, version) khớp.
      IF món đang New (khớp expectedStatus) THEN 400 VALIDATION_FAILED, fields.expectedStatus = "Nothing to go back to".
      IF món đã Cancelled THEN 409 STATUS_CONFLICT "This item was cancelled" (hàm `conflict` của U1).
      Không thay đổi dữ liệu.
    violation: 400 VALIDATION_FAILED; 409 STATUS_CONFLICT
    source: FR5.4, FR5.6

  - id: BR23.3
    statement: Remake đưa món Ready hoặc Served về Cooking, tăng remakeCount, không đổi tiền.
    category: calculation
    applies_to: ItemProgress
    trigger: POST /items/{orderItemId}/remake với { expectedStatus, version }
    logic: >-
      Vai trò được gọi: Kitchen và Waiter (bảng phân quyền); Manager, SuperAdmin, khách bị FORBIDDEN.
      expectedStatus phải là Ready hoặc Served; khác thì 400 VALIDATION_FAILED (New, Cooking) hoặc 409 STATUS_CONFLICT (Cancelled).
      Một cập nhật có điều kiện (status, version): status = Cooking, version + 1, remakeCount + 1, statusChangedAt = bây giờ.
      Giá chốt, số lượng và tổng tạm tính không đổi (AC4.2.3). Phát item.changed.
    violation: 403 FORBIDDEN; 400 VALIDATION_FAILED; 409 STATUS_CONFLICT
    source: FR5.5, AC4.2.3

  - id: BR23.4
    statement: Hai người cùng đổi một món thì chỉ thao tác tới trước được áp dụng; người sau nhận trạng thái hiện tại.
    category: constraint
    applies_to: ItemProgress
    trigger: advance, revert, remake, và decideCancel (Approve) đồng thời trên một món
    logic: >-
      Mọi lệnh dùng cập nhật có điều kiện `status = expectedStatus AND version = cmd.version` trong writeTx (BR6.2).
      Lệch thì STATUS_CONFLICT với `details.item` là món hiện tại và thông điệp "This item is already <Status>" hoặc "This item was cancelled" (FR5.6).
      Máy khách ghép `details.item` bằng `mergeItem` (BR22.7) nên mọi màn hiển thị cùng một kết quả (AC4.2.4).
    violation: 409 STATUS_CONFLICT
    source: FR5.6, AC4.2.4

  - id: BR23.5
    statement: Phiên đã checkout không chặn chuyển, lùi và Remake món Take away.
    category: policy
    applies_to: ItemProgress
    trigger: advance, revert, remake trên món của phiên đã đóng
    logic: >-
      Ba lệnh này KHÔNG gọi `assertSessionOpen` (khác cancelItem, requestCancel, BR21.6).
      Chỉ các lệnh hủy bị chặn sau checkout (U6, NFR5).
    violation: Không có
    source: FR5.7, AC4.2.5

  - id: BR23.6
    statement: Yêu cầu hủy đang chờ còn hiệu lực khi món chỉ lùi hoặc Remake giữa Cooking và Ready; lùi về New thì yêu cầu hết hiệu lực.
    category: derivation
    applies_to: CancelRequest, ItemProgress
    trigger: revert hoặc remake trên món có cancelRequested = true
    logic: >-
      Ready -> Cooking, Remake (Ready -> Cooking): yêu cầu giữ nguyên, cờ giữ nguyên (ADR-003, AC4.1.8).
      Cooking -> New: món không còn ở Cooking hoặc Ready nên BR21.2 không cho yêu cầu tồn tại; trong cùng giao dịch gọi `closeCancelRequest(tx, id, "expired", null)` (hook trong `transition`, cùng chỗ với hook Served của U4, BR21.9).
      Served -> Ready, Remake từ Served: món Served không có yêu cầu chờ (đã expired khi sang Served), nên không có gì phải đóng.
      Sự kiện cancel.decided phát sau commit; K1 mất nút Approve và Reject.
    violation: Không có
    source: ADR-003, AC4.1.8, mục "U5 nhận gì từ U4" điểm 3

  - id: BR23.7
    statement: Món Take away đã lùi về New vẫn hiện trên K1 dù phiên đã đóng.
    category: derivation
    applies_to: KitchenTicket
    trigger: dựng bảng bếp (`board`)
    logic: >-
      Điều kiện chọn món của `board` thêm nhánh: `takeAway = true AND status IN (New, Cooking, Ready)`, ngoài hai nhánh hiện có (phiên đang mở; trạng thái khác New đổi hôm nay).
      Thiếu nhánh này thì món Take away lùi về New của phiên đã đóng biến mất khỏi K1 và không ai làm tiếp.
    violation: Không có
    source: FR5.7, AC4.2.5, FR8.6

  # ---- BR24: Bếp quyết định yêu cầu hủy (decideCancel) ----
  - id: BR24.1
    statement: Chỉ Bếp duyệt hoặc từ chối yêu cầu hủy.
    category: authorization
    applies_to: CancelRequest
    trigger: POST /cancel-requests/{cancelRequestId}/decision với { decision, version }
    logic: >-
      x-roles: [K]. Thứ tự: xác thực → vai trò Kitchen (khác thì 403 FORBIDDEN, kể cả Manager, SuperAdmin) → yêu cầu tồn tại (404) → còn chờ → trạng thái món.
      Không kiểm phiên đang mở (BR24.6).
    violation: 403 FORBIDDEN; 404 NOT_FOUND
    source: FR7.5, bảng phân quyền, AC4.1.7

  - id: BR24.2
    statement: Approve đưa món Cooking hoặc Ready sang Cancelled và không tính tiền.
    category: calculation
    applies_to: ItemProgress, CancelRequest
    trigger: decideCancel với decision = approved khi yêu cầu đang chờ và món đang Cooking hoặc Ready
    logic: >-
      Chấp nhận khi trạng thái hiện tại là Cooking hoặc Ready, KHÔNG cần version bằng version người bấm thấy: bếp chuyển Cooking sang Ready giữa lúc xem và bấm không làm yêu cầu mất hiệu lực (U4 bàn giao điểm 5, ADR-003).
      Trong một giao dịch: cập nhật có điều kiện `status IN (Cooking, Ready)` -> Cancelled, version + 1, statusChangedAt = bây giờ, rồi `closeCancelRequest(tx, id, "approved", actor)` (tắt cờ, ghi decidedBy, decidedAt, cancelRevision tăng).
      Món Cancelled không tính vào tổng tạm tính và tổng checkout (BR5.3, FR8.2) và rời K1 (BR6.3); thẻ có mọi món Cancelled biến mất (AC4.1.4).
      Phát item.changed (status Cancelled) rồi cancel.decided { decision: approved, item } sau commit.
    violation: Không có
    source: AC4.1.7, FR7.5

  - id: BR24.3
    statement: Reject tắt cờ và giữ nguyên món; người gửi thấy "Cancel rejected by kitchen".
    category: policy
    applies_to: CancelRequest
    trigger: decideCancel với decision = rejected khi yêu cầu đang chờ và món đang Cooking hoặc Ready
    logic: >-
      `closeCancelRequest(tx, id, "rejected", actor)`; status, version, statusChangedAt của món không đổi (BR21.5).
      lastCancelDecision của món là rejected (BR21.9) nên C4 hiện "Cancel rejected by kitchen" (AC3.4.6) và nút "Request cancel" xuất hiện lại.
      Phát cancel.decided { decision: rejected, item }.
    violation: Không có
    source: AC4.1.7, AC3.4.6

  - id: BR24.4
    statement: Món không còn ở Cooking hoặc Ready lúc bếp bấm thì yêu cầu đóng "expired" và Approve không có tác dụng.
    category: constraint
    applies_to: CancelRequest
    trigger: decideCancel khi yêu cầu còn chờ nhưng status món không thuộc {Cooking, Ready}
    logic: >-
      Đường phòng thủ (BR21.9 và BR23.6 đã đóng yêu cầu ngay khi món sang Served hoặc về New): `closeCancelRequest(tx, id, "expired", null)`, trả 200 { decision: "expired", item } và KHÔNG đổi món (AC4.1.8). Áp cho cả approved lẫn rejected.
    violation: Không có
    source: AC4.1.8

  - id: BR24.5
    statement: Quyết định một yêu cầu đã đóng trả CANCEL_REQUEST_CLOSED để K1 vẽ lại.
    category: constraint
    applies_to: CancelRequest
    trigger: decideCancel khi decision đã khác null (rút lại, bếp khác đã quyết, expired, superseded, closed)
    logic: >-
      `closeCancelRequest` cập nhật có điều kiện `decision IS NULL`; 0 dòng thì 409 CANCEL_REQUEST_CLOSED với details { decision, item }.
      K1 ghép `details.item` bằng mergeItem, bỏ nút Approve và Reject; không báo lỗi đỏ, chỉ dòng thông tin "Request already <decision>" (BR26.4). Hai Bếp bấm cùng lúc: một thắng, một nhận lỗi này.
    violation: 409 CANCEL_REQUEST_CLOSED
    source: U4 BR21.8 và điểm 4 mục bàn giao

  - id: BR24.6
    statement: Không có yêu cầu hủy đang chờ nào sau khi phiên đóng, nên quyết định luôn rơi vào BR24.5.
    category: constraint
    applies_to: CancelRequest
    trigger: checkout đóng phiên
    logic: >-
      Checkout (U6) đóng mọi yêu cầu chờ ("superseded" hoặc "closed", BR22.6 của U4) trong cùng giao dịch. decideCancel không gọi assertSessionOpen; yêu cầu đã đóng thì rơi vào BR24.5.
    violation: 409 CANCEL_REQUEST_CLOSED
    source: FR7.5, FR8.5

  - id: BR24.7
    statement: Thân lệnh quyết định có `decision` thuộc {approved, rejected} và `version` là số nguyên.
    category: validation
    applies_to: CancelRequest
    trigger: POST .../decision
    logic: >-
      `CancelDecisionBody` kiểm ở ApiLayer; thiếu hoặc sai kiểu thì 400 VALIDATION_FAILED. `version` mang theo để ghi vết và để phát hiện món đã sang Served hoặc Cancelled (BR24.4); không dùng để từ chối khi món vẫn Cooking hoặc Ready (BR24.2).
    violation: 400 VALIDATION_FAILED
    source: contract-summary.md (C5, decision)

  # ---- BR25: nhân viên hủy món và gửi yêu cầu hủy từ W1 ----
  - id: BR25.1
    statement: W1 chọn hành động hủy theo trạng thái món và dùng lại hàm U1 và U4, không viết lại.
    category: policy
    applies_to: ItemProgress
    trigger: Phục vụ mở menu `...` của món trong danh sách món của phiên (W1)
    logic: >-
      New: nút "Cancel item" -> `POST /items/{id}/cancel` (cancelItem, U1, BR6.6) sau hộp xác nhận.
      Cooking hoặc Ready chưa có yêu cầu chờ: "Request cancel" -> `POST /items/{id}/cancel-requests` (requestCancel, U4) với ô ghi chú tùy chọn ≤ 200 ký tự.
      Cooking hoặc Ready có yêu cầu chờ: nhãn "Cancel requested" và nút "Withdraw cancel request" -> `POST /cancel-requests/{id}/withdraw` (withdrawCancel, U4).
      Served, Cancelled: không có nút hủy (AC5.2.3).
      Món vẫn giữ trạng thái trong lúc chờ; chỉ Bếp quyết định (BR24).
    violation: Không có
    source: AC5.2.3, FR7.5

  - id: BR25.2
    statement: Phiên đã đóng thì W1 không hiện nút hủy, và lỗi SESSION_CLOSED hiện tại chỗ.
    category: constraint
    applies_to: ItemProgress
    trigger: Phục vụ gửi hủy hoặc yêu cầu hủy đúng lúc phiên vừa checkout
    logic: >-
      Máy chủ trả 409 SESSION_CLOSED (BR21.6, BR6.6); W1 hiện "This session is closed" trên dòng món và bỏ phiên khỏi danh sách khi `staff` tải lại. Không chuyển sang C6 (C6 dành cho khách).
    violation: 409 SESSION_CLOSED
    source: FR7.5, AC5.1.4

  - id: BR25.3
    statement: Bếp không gửi hay rút yêu cầu hủy; K1 chỉ có Approve và Reject.
    category: authorization
    applies_to: CancelRequest
    trigger: Bếp xem món có yêu cầu hủy chờ
    logic: >-
      Server: `requestCancel`, `withdrawCancel` đã chặn Kitchen (FORBIDDEN, U4). K1 không vẽ nút "Request cancel" hay "Withdraw". Quản lý xem K1 thấy nhãn "Cancel requested" và ghi chú nhưng không có Approve, Reject (AC4.1.6).
    violation: 403 FORBIDDEN
    source: bảng phân quyền, AC4.1.6, AC4.1.7

  # ---- BR26: K1, W1, đặt hộ ----
  - id: BR26.1
    statement: Nút "All → <bước kế>" của thẻ chuyển mọi món ở trạng thái của cột lên một bước, từng món một lệnh `advance`.
    category: derivation
    applies_to: KitchenTicket
    trigger: Bếp bấm "All →" trên thẻ ở cột New, Cooking hoặc Ready
    logic: >-
      Tập món = món của thẻ có status bằng cột của thẻ (trạng thái thấp nhất, BR6.3), không tính Cancelled; món đã ở trạng thái cao hơn không bị chạm.
      Với mỗi món, máy khách gọi `POST /items/{id}/advance` với (status, version) của chính món đó và một Idempotency-Key riêng, tuần tự. Không có route gộp mới: mỗi món là một giao dịch nguyên tử (NFR4.14).
      Lệnh lỗi giữa chừng (STATUS_CONFLICT) không hoàn tác các món đã chuyển; K1 hiện "N of M items updated" trên thẻ và các món còn lại giữ nguyên.
      Món có yêu cầu hủy chờ vẫn chuyển được (ADR-003). Cột Served không có "All →". Chỉ vai trò Kitchen thấy nút (AC4.1.6).
    violation: Không có
    source: mockups K1, AC4.1.2

  - id: BR26.2
    statement: Kéo thả chỉ đi tới cột kế tiếp và tương đương "All →" (kéo thẻ) hoặc `advance` (kéo một món); có đường bằng bàn phím.
    category: policy
    applies_to: KitchenTicket
    trigger: Bếp kéo thẻ hoặc dòng món bằng chuột, cảm ứng hoặc bàn phím (`@dnd-kit`)
    logic: >-
      Chỉ cột kế tiếp sáng làm vùng thả; thả vào cột khác hoặc ngoài cột thì thẻ quay về chỗ cũ và không gọi máy chủ. Không kéo lùi; lùi chỉ qua menu `..` (BR23.1).
      Kéo thẻ = BR26.1 cho mọi món ở cột đó; kéo một món = một lệnh `advance` cho món đó. Món Ready không kéo sang Served bởi Waiter ở K1 vì Waiter không vào K1; Bếp được kéo Ready -> Served.
      Bàn phím: phím Space nhấc, mũi tên chọn cột kế, Space thả, Esc hủy; "All →" và nút trên dòng món là đường thay thế đầy đủ (NFR10.5).
      Quản lý, Super admin: không kéo được (AC4.1.6).
      Thao tác bị từ chối: thẻ về vị trí đúng và hiện lỗi tại chỗ (BR26.4).
    violation: Không có
    source: Q3 mockups (kéo thả), AC4.1.6

  - id: BR26.3
    statement: Cột Served của K1 là "Served today" thu gọn, chỉ đọc, tính theo 00:00 giờ Việt Nam.
    category: derivation
    applies_to: KitchenTicket
    trigger: dựng cột Served
    logic: >-
      Đã có ở `board` của U1 (BR6.4, `vnDayStart`). U5 chỉ vẽ: thu gọn, không kéo, không "All →"; món Served vẫn có menu `..` cho "Back one step" và "Remake" với Bếp (AC4.2.2, AC4.2.3). Lúc 00:00 giờ Việt Nam, K1 loại thẻ ngày cũ khỏi cột ở lần tải lại kế tiếp và bằng đồng hồ máy khách mỗi phút (AC4.1.5).
    violation: Không có
    source: FR5.1, AC4.1.5

  - id: BR26.4
    statement: Thao tác bị từ chối vì tranh chấp hiện lỗi tại chỗ trên dòng món và màn tự ghép trạng thái đúng.
    category: policy
    applies_to: ItemProgress, CancelRequest
    trigger: STATUS_CONFLICT hoặc CANCEL_REQUEST_CLOSED ở K1 hay W1
    logic: >-
      Thông điệp theo FR5.6: "This item is already <Status>", "This item was cancelled", hoặc "Request already <decision>"; hiện trên dòng món 5 giây (`ItemActionState`).
      `details.item` đi qua `mergeItem` (BR22.7) và `regroup`; không cần tải lại cả bảng.
    violation: Không có
    source: FR5.6, AC4.2.4

  - id: BR26.5
    statement: K1 hiện "Cancel requested", ghi chú, người gửi và hai nút Approve, Reject chỉ cho Bếp.
    category: derivation
    applies_to: KitchenTicket
    trigger: món có cancelRequested = true và `cancelRequest` trong OrderItemView
    logic: >-
      Dòng món hiện nhãn "Cancel requested", `requestedByLabel`, ghi chú (nếu có), giờ gửi; nút Approve và Reject cao 44 px, chỉ khi vai trò là Kitchen. Approve và Reject đều qua hộp xác nhận ngắn (chống bấm nhầm).
      Dòng cũng hiện `lastCancelDecision = rejected` hoặc `withdrawn` nếu có, để Bếp thấy lịch sử gần nhất khi khách gửi lại.
      Cập nhật trong ≤ 2 giây khi khách gửi hoặc rút (AC3.4.4).
    violation: Không có
    source: AC4.1.7, AC3.4.4

  - id: BR26.6
    statement: Tab "Ready to serve" của W1 là danh sách món Ready của các phiên đang mở; "Mark served" chuyển món sang Served.
    category: derivation
    applies_to: ItemProgress
    trigger: Phục vụ mở W1
    logic: >-
      Nguồn: `readyItems` của kênh `staff` (đã có, U1); mỗi dòng ghi bàn/phiên, giờ, tên món × số lượng. Số món Ready hiện trên tab và cập nhật realtime ≤ 2 giây.
      "Mark served" = `POST /items/{id}/advance` (Waiter được Ready -> Served, BR6.1); món rời danh sách khi nhận sự kiện. Lỗi tranh chấp theo BR26.4. Mặc định mở tab này.
      Món có yêu cầu hủy chờ vẫn hiện trong danh sách, kèm nhãn "Cancel requested".
    violation: Không có
    source: FR7.3, AC5.2.1

  - id: BR26.7
    statement: Tab "Sessions" của W1 liệt kê phiên mở kèm số đơn và menu `...` với Order for guest, Invite QR, Mark sold out; mở một phiên thấy danh sách món để hủy, lùi, Remake.
    category: derivation
    applies_to: TableSession
    trigger: Phục vụ mở tab Sessions
    logic: >-
      Danh sách phiên từ kênh `staff` (số đơn, số món theo trạng thái, `pendingCancelRequests` làm huy hiệu, BR21.10). Mở một phiên: đăng ký kênh `session:{sessionId}` (Waiter được phép, BR7.2) để có món trực tiếp, hoặc `GET /sessions/{id}/history` khi mất kết nối.
      Mỗi món có hành động theo BR25.1; món Served có "Back to Ready" và "Remake"; Phục vụ không lùi món Ready hoặc Cooking (BR23.1, nút ẩn). Invite QR gọi `POST /sessions/{id}/join-codes` (U1, đã có) và hiện thành phần QR của M2.
    violation: Không có
    source: FR7.1, FR7.3, FR7.5, AC5.1.1

  - id: BR26.8
    statement: Phục vụ bật hoặc tắt Sold out ngay từ W1; Bếp bị từ chối.
    category: authorization
    applies_to: Dish
    trigger: Phục vụ bật `Switch` Sold out cho một món
    logic: >-
      Gọi `PATCH /dishes/{dishId}/availability` { soldOut } của U3; vai trò SA, M, W được, Kitchen thì 403 (AC5.2.4, kiểm ở máy chủ; Bếp không vào W1). Danh sách món lấy từ `GET /menu` (có `soldOut`) và cập nhật bằng sự kiện `dish.availability_changed` (đã có ở merge.ts).
      Món Sold out vẫn hiện mờ trên menu khách và không thêm được; khác với món bị ẩn (AC5.2.2, do U3).
    violation: 403 FORBIDDEN
    source: FR7.4, AC5.2.2, AC5.2.4

  - id: BR26.9
    statement: Đặt hộ dùng lại C1 và C3 ở chế độ nhân viên với dải "Ordering for <bàn - phiên>" và `[Change]`.
    category: policy
    applies_to: Order, SharedCart
    trigger: Phục vụ hoặc Quản lý chọn "Order for guest" ở một phiên
    logic: >-
      Máy khách đặt `OrderingFor` và dùng giỏ và route của phiên đó bằng cookie nhân viên (`/sessions/{id}/cart/*`, `/orders`; đã cho SA, M, W). Mọi món vào giỏ của phiên đang chọn; `[Change]` đổi phiên thì món sau đó vào giỏ phiên mới, giỏ phiên cũ giữ nguyên (AC5.1.3).
      Đơn tạo ra ghi tên nhân viên (`placedByLabel = displayName`, AC5.1.2); K1 hiện tên đó.
      Phiên đóng giữa lúc đặt: SESSION_CLOSED, hiện "This session is closed" tại chỗ và vẫn ở màn nhân viên, không chuyển C6 (AC5.1.4). Quản lý đặt hộ như Phục vụ (AC5.1.5); Bếp không có đường vào.
      Hộp xác nhận gửi đơn và so `cartVersion` như khách (BR20.2, BR22.3).
    violation: 409 SESSION_CLOSED
    source: FR7.2, AC5.1.1, AC5.1.2, AC5.1.3, AC5.1.4, AC5.1.5

  - id: BR26.10
    statement: K1 và W1 dùng chung bộ ghép realtime của U1 và U4, không có đường ghép riêng.
    category: constraint
    applies_to: KitchenTicket
    trigger: sự kiện item.changed, cancel.requested, cancel.decided và nạp lại ảnh chụp
    logic: >-
      `regroup` của K1 và danh sách món của W1 đi qua `mergeItem` (BR22.7). Mất kết nối: hiện "Reconnecting..." và vẫn thao tác được; nối lại thì lấy ảnh chụp và thay trong ≤ 5 giây, không thiếu và không nhân đôi (AC4.3.1, AC4.3.2, đã có ở U1). U5 thêm: lệnh đang kéo bị hủy khi mất kết nối; "All →" dở dang không tự chạy lại.
      Kênh `staff` tải lại ảnh chụp ở mỗi sự kiện (hành vi U1): W1 dựa vào đó và chịu mức NFR2 (NFR2.27).
    violation: Không có
    source: FR6.2, AC4.3.1, AC4.3.2, AC4.3.3

  - id: BR26.11
    statement: W2 (đặt nhanh dạng danh sách) là Could và hoãn.
    category: policy
    applies_to: Order
    trigger: Không áp dụng trong lần giao này
    logic: >-
      Không thiết kế W2. Đặt hộ ở W1 (BR26.9) đáp ứng US5.1. Nếu còn thời gian, W2 dùng lại `OrderingFor` và cùng route; US5.3 ghi Deferred.
    violation: Không có
    source: FR7.6, AC5.3.1, AC5.3.2
```

## Bảng tóm tắt

| Nhóm | Rule | Nội dung ngắn |
|---|---|---|
| Lùi và Remake | BR23.1–BR23.7 | bảng cạnh lùi theo vai trò, món không có bước lùi, Remake, tranh chấp, phiên đóng không chặn, yêu cầu hủy khi lùi, Take away vẫn hiện trên K1 |
| Quyết định yêu cầu hủy | BR24.1–BR24.7 | chỉ Bếp, Approve, Reject, expired, đã đóng, không phụ thuộc phiên, thân lệnh |
| Nhân viên hủy từ W1 | BR25.1–BR25.3 | hành động theo trạng thái món, phiên đóng, Bếp không gửi |
| K1, W1, đặt hộ | BR26.1–BR26.11 | All →, kéo thả, Served today, lỗi tại chỗ, Cancel requested, Ready to serve, Sessions, Sold out, đặt hộ, ghép chung, W2 hoãn |

Tổng: **28 quy tắc** (7 + 7 + 3 + 11).
