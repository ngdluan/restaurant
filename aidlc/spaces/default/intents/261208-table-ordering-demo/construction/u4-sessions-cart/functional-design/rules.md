# Business Rules — U4 `u4-sessions-cart`

Quy tắc của U4 đánh số từ BR19 để không trùng BR1–BR9 của U1, BR11–BR14 của U2 và BR15–BR18 của U3. Chỉ ghi phần **U4 thêm hoặc đổi**; hành vi U1 đã có và U4 giữ nguyên được dẫn bằng số quy tắc U1 (ví dụ BR3.3, BR4.2, BR6.2, BR9.1). Nguồn là `stories.md` (US2.2, US2.3, US3.1–US3.4), `requirements.md` (FR3, FR4, FR5.6, FR5.7, FR7.5), ADR-003, ADR-004, `contract-summary.md` và câu trả lời Q1–Q6 trong `functional-design-questions.md`.

Thứ tự kiểm tra chung của mọi thao tác ghi của khách và nhân viên trên một phiên (từ U1, không đổi): xác thực (401) → quyền thô theo `x-roles` (403) → thiết bị thuộc đúng phiên (403, BR3.6) → phiên đang mở (409 SESSION_CLOSED, BR8.5) → quy tắc riêng của thao tác. Mọi lệnh ghi có `Idempotency-Key` (BR9.1); bản trả lời 4xx được lưu cùng khóa.

```yaml
rules:
  # ---- BR19: Phiên và QR mời (TableSessions) ----
  - id: BR19.1
    statement: Thiết bị của phiên và nhân viên tạo được mã QR mời cho một phiên đang mở; không ai tạo được mã cho phiên đã đóng hay phiên khác.
    category: authorization
    applies_to: JoinCode
    trigger: POST /sessions/{sessionId}/join-codes (C7 của khách; M2 và W1 của nhân viên)
    logic: >-
      Vai trò được gọi (x-roles): SuperAdmin, Manager, Waiter và khách (thiết bị đã vào đúng phiên đó); Kitchen bị từ chối.
      IF thiết bị khách có sessionId khác sessionId trong đường dẫn THEN từ chối.
      IF phiên đã closed THEN từ chối, kể cả khi phiên vừa checkout giữa lúc khách bấm; phép kiểm phiên nằm trong cùng giao dịch ghi với việc tạo mã (BR8.5).
      Mã có ít nhất 128 bit ngẫu nhiên, chỉ lưu băm, hết hạn đúng 15 phút sau khi tạo (BR3.3); createdByKind = device khi khách tạo, staff khi nhân viên tạo.
      Mã mời theo đúng quy tắc của mã đầu tiên: một thiết bị, một lần dùng.
      Gửi lại cùng Idempotency-Key thì trả một mã MỚI cho cùng thiết bị (U1 đã làm bằng replayWithNewCode), vì mã thô không được lưu.
    violation: 403 FORBIDDEN; 409 SESSION_CLOSED (thiết bị chuyển C6, AC2.3.3)
    source: FR3.5, FR3.6, AC2.3.1, AC2.3.3

  - id: BR19.2
    statement: Mã mới không làm mất hiệu lực mã cũ và không đẩy thiết bị nào ra khỏi phiên.
    category: policy
    applies_to: JoinCode, GuestDevice
    trigger: tạo mã mời (bất kỳ ai)
    logic: >-
      Tạo mã chỉ thêm một dòng JoinCode; không cập nhật dòng nào khác, không đặt invalidatedAt, không đặt leftAt của GuestDevice nào.
      Mỗi mã có hạn 15 phút riêng của nó và dùng được một lần, độc lập với các mã khác của phiên.
      Số mã chưa dùng của một phiên không bị giới hạn (BR19.7).
    violation: Không có
    source: FR3.5, FR3.9, AC2.3.2

  - id: BR19.3
    statement: Hai thiết bị dùng cùng một mã gần như cùng lúc thì đúng một thiết bị vào được; thiết bị thua thấy "This QR code has already been used".
    category: constraint
    applies_to: JoinCode, GuestDevice
    trigger: POST /join/{code}
    logic: >-
      Mọi POST /join chạy trong giao dịch ghi tuần tự (BEGIN IMMEDIATE), nên hai yêu cầu không xen kẽ.
      Thiết bị đến trước đặt usedAt bằng cập nhật có điều kiện usedAt IS NULL và nhận GuestDevice, cookie guest_device.
      Thiết bị đến sau thấy usedAt đã có và không phải thành viên của phiên: từ chối với JOIN_CODE_USED.
      Bên thua không để lại GuestDevice nào và không nhận cookie; bản trả lời 409 được lưu theo Idempotency-Key của nó, nên bấm lại cùng khóa vẫn ra cùng kết quả.
      Khóa idempotency của POST /join tính theo mã băm QR (như U1), nên cùng Idempotency-Key tới từ thiết bị thứ hai KHÔNG được coi là gửi lại của người thắng: cách xử lý replay an toàn nằm ở BR19.8; thiết bị thứ hai không bao giờ nhận token hay cookie của người thắng.
      Client: lỗi JOIN_CODE_USED ở POST đưa thiết bị tới C6 với tiêu đề "QR code not valid" và mô tả "This QR code has already been used. Please ask for a new one." (BR22.6).
    violation: 409 JOIN_CODE_USED "This QR code has already been used"
    source: FR3.3, FR3.9, AC2.2.5

  - id: BR19.8
    statement: Gửi lại POST /join cùng Idempotency-Key không xoay token của người thắng và không cấp token cho thiết bị khác.
    category: constraint
    applies_to: GuestDevice, IdempotencyRecord
    trigger: POST /join/{code} có Idempotency-Key đã lưu với kết quả thành công
    logic: >-
      U1 hiện làm onReplay bằng reissueDeviceToken(stored.guestDeviceId): thiết bị gửi lại nào cũng nhận cookie MỚI của người thắng và token cũ của người thắng bị vô hiệu. U4 đổi như sau.
      Replay mang cookie guest_device khớp đúng thiết bị đã lưu: trả { sessionId, label } đã lưu, KHÔNG xoay token, KHÔNG đặt cookie mới.
      Replay không mang cookie khớp (mất phản hồi nên cookie chưa tới, hoặc thiết bị khác dùng lại khóa): chỉ cấp lại token khi cả ba điều kiện cùng đúng: thiết bị chưa từng gọi API nào sau lúc vào (lastSeenAt bằng joinedAt), lần vào cách đây không quá 60 giây, và yêu cầu không mang cookie của một phiên khác; ngược lại trả 409 JOIN_CODE_USED, thiết bị thua thấy "already been used".
      Mọi lần cấp lại token ghi nhật ký an ninh (không ghi token).
      Phần cấp lại token vẫn tồn tại để người thắng mất phản hồi vẫn vào được (R-10 của U1) trong khi khóa idempotency là UUID ngẫu nhiên 122 bit nên hai thiết bị thật không trùng khóa; điều kiện ở trên chỉ giới hạn kẻ biết khóa.
    violation: 409 JOIN_CODE_USED
    source: FR3.9, NFR6, AC2.2.5

  - id: BR19.4
    statement: Thiết bị đã vào phiên mở lại đường dẫn QR của chính phiên đó (mã cũ đã dùng hoặc đã hết hạn) thì được nhận ra và vào lại, không thấy C6.
    category: policy
    applies_to: GuestDevice, JoinCode
    trigger: GET /join/{code} và POST /join/{code} có cookie guest_device
    logic: >-
      Nhận ra bằng băm của cookie guest_device so với GuestDevice chưa rời (leftAt rỗng).
      IF thiết bị là thành viên của phiên mà mã thuộc về, và phiên còn mở THEN GET trả alreadyInSession = true (nút "Continue ordering") và POST trả { sessionId, label } mà không đụng tới JoinCode: không đặt usedAt, không tạo GuestDevice mới, không đổi cookie.
      Việc nhận ra đứng TRƯỚC kiểm trạng thái mã, nên mã đã dùng hoặc hết hạn vẫn cho thiết bị đang là thành viên vào lại.
      IF thiết bị ở một phiên mở KHÁC thì áp dụng BR3.7 (hỏi chuyển phiên), không áp dụng quy tắc này.
      IF phiên của thiết bị đã closed THEN coi như thiết bị không có phiên (BR3.5) và xét mã như người mới.
      Thiết bị mất cookie (xóa dữ liệu trình duyệt, đổi trình duyệt) không được nhận ra và cần mã mới (A3, A11); đây là hành vi đúng.
    violation: Không có (mã không hợp lệ và không phải thành viên thì C6 theo BR22.6)
    source: FR3.4, FR3.9, AC2.2.6

  - id: BR19.5
    statement: Trình xem trước liên kết không làm mất mã.
    category: constraint
    applies_to: JoinCode
    trigger: GET hoặc HEAD /join/{code}; mọi trình duyệt hay ứng dụng nhắn tin chỉ mở đường dẫn
    logic: >-
      GET và HEAD /join/{code} chỉ đọc: không đặt usedAt, không tạo GuestDevice, không ghi lastSeenAt, không đặt cookie, không ghi IdempotencyRecord.
      Trang chỉ gửi POST khi người dùng bấm nút "Start ordering" (hoặc "Continue ordering"); trang KHÔNG tự gửi POST sau khi tải (chủ ý: một số trình xem trước chạy JavaScript).
      Bản trả lời GET có Cache-Control: no-store để trạng thái mã không bị bản sao cũ che đi.
      Mã không có trong hệ thống: 404 NOT_FOUND; client chuyển C6 như mã không hợp lệ (BR22.6).
    violation: Không có
    source: FR3.9, AC2.2.4

  - id: BR19.6
    statement: Tên phiên sau Z là AA, AB, ...; chữ nhỏ nhất chưa dùng trong các phiên đang mở của bàn.
    category: calculation
    applies_to: TableSession.label
    trigger: mở phiên (POST /sessions)
    logic: >-
      Giữ nguyên BR3.2 của U1 (hàm letterFor và smallestFreeLetter đã đúng); U4 chỉ thêm kiểm chứng.
      Dãy: A..Z, AA..AZ, BA..BZ, ..., ZZ, AAA.
      Chữ đã dùng lấy từ phần sau dấu "-" cuối cùng của nhãn phiên đang mở, nên đổi tên bàn giữa chừng không làm lệch.
      Phiên đã đóng nhả chữ của nó; phiên mở tiếp theo lấy chữ nhỏ nhất đang trống.
    violation: Không có
    source: FR3.1, AC2.1.2

  - id: BR19.7
    statement: Không giới hạn số thiết bị trong một phiên và không giới hạn số mã chưa dùng.
    category: policy
    applies_to: GuestDevice, JoinCode
    trigger: POST /join/{code}; POST /sessions/{sessionId}/join-codes
    logic: >-
      Không có trần số GuestDevice của một phiên và không có trần số JoinCode chưa dùng của một phiên (Q6).
      Rủi ro đã được chặn bởi mã dùng một lần, hết hạn 15 phút, và phiên đóng thì mọi mã bị vô hiệu (BR8.4).
      Hệ quả chấp nhận: một thiết bị trong phiên có thể tạo nhiều mã; mỗi mã tự hết hạn.
      Không có trần nghiệp vụ, nhưng vẫn cần trần KỸ THUẬT chống lạm dụng ở tầng route (kích thước thân, số yêu cầu ghi mỗi thiết bị mỗi phút); trần này không đổi quyết định Q6 và được bàn giao cho NFR Requirements (xem functional-spec, "Bàn giao cho NFR Requirements").
    violation: Không có
    source: Q6

  # ---- BR20: Giỏ chung (SharedCart) ----
  - id: BR20.1
    statement: Mọi thay đổi nội dung giỏ tăng version đúng 1 trong cùng giao dịch; sửa mà không đổi giá trị thì không tăng.
    category: policy
    applies_to: Cart.version
    trigger: thêm dòng, PATCH dòng, xóa dòng, làm trống giỏ khi gửi đơn thành công
    logic: >-
      version += 1 một lần cho mỗi thao tác thành công, cùng giao dịch với thay đổi dòng; sau commit phát cart.changed lên kênh session:<id> kèm toàn bộ giỏ (version mới).
      PATCH có quantity và note bằng đúng giá trị đang lưu (sau khi cắt khoảng trắng) là thao tác không thay đổi: trả 200 với giỏ hiện tại, không tăng version, không phát sự kiện. Đây là thay đổi so với U1 (U1 luôn tăng), để việc bấm lại cùng giá trị không làm "Cart changed" khi gửi đơn.
      Thao tác bị từ chối (4xx) không đổi version.
      version bắt đầu từ 0 khi mở phiên và không giảm.
      Nhận sự kiện: client chỉ nhận giỏ có version lớn hơn hoặc bằng version đang giữ (U1).
    violation: Không có
    source: FR4.10, AC3.2.3, AC3.3.5

  - id: BR20.2
    statement: Gửi đơn mang cartVersion; version khác với version hiện tại thì từ chối "Cart changed, please review" kèm giỏ mới nhất.
    category: constraint
    applies_to: Cart, Order
    trigger: POST /sessions/{sessionId}/orders
    logic: >-
      Trong cùng giao dịch ghi với việc tạo đơn: đọc version hiện tại của giỏ, so với cartVersion của yêu cầu.
      IF khác THEN không tạo đơn, không đổi giỏ, trả CART_CHANGED với details.cart = giỏ hiện tại (đủ dòng, addedBy và version).
      IF bằng THEN tiếp tục tạo đơn (BR5.1 của U1: một đơn, làm trống giỏ, version += 1).
      Cùng cartVersion do hai thiết bị gửi cùng lúc: giao dịch ghi tuần tự, thiết bị đến trước tạo đơn và tăng version; thiết bị sau thấy version đã đổi nên nhận CART_CHANGED với giỏ trống. Kết quả: đúng một đơn, không bao giờ hai đơn từ một giỏ.
      Nhân viên đặt hộ (U5) gọi cùng route nên chịu cùng quy tắc.
    violation: 409 CART_CHANGED "Cart changed, please review", details.cart
    source: FR4.10, ADR-004, AC3.3.5

  - id: BR20.3
    statement: Thứ tự kiểm khi gửi đơn, và khóa idempotency khi gửi lại sau khi xem lại giỏ.
    category: constraint
    applies_to: Cart, Order
    trigger: POST /sessions/{sessionId}/orders
    logic: >-
      Thứ tự: (1) tra Idempotency-Key: cùng khóa và cùng nội dung thì trả kết quả đã lưu (BR9.1), kể cả khi giỏ đã đổi sau đó; (2) phiên còn mở (SESSION_CLOSED); (3) cartVersion (CART_CHANGED, BR20.2); (4) giỏ không rỗng (400 VALIDATION_FAILED "Your cart is empty"); (5) mọi món còn bán (DISH_UNAVAILABLE, BR20.10).
      cartVersion đứng trước phép kiểm giỏ rỗng, để thiết bị gửi chậm sau khi thiết bị khác đã gửi nhận "Cart changed" (giỏ nay trống) thay vì một lỗi mơ hồ.
      Bản trả lời 4xx được lưu theo Idempotency-Key (BR9.1), nên gửi lại với CÙNG khóa sau một 409 vẫn nhận 409 cũ. Vì vậy client sinh khóa MỚI cho mỗi lần xác nhận Send, và chỉ giữ khóa cũ khi lỗi là lỗi mạng (không có phản hồi), để gửi lại không tạo đơn thứ hai (NFR4, AC3.3.2).
      Cùng khóa nhưng cartVersion khác: 422 IDEMPOTENCY_KEY_REUSED.
    violation: theo từng bước ở trên
    source: FR4.10, FR4.5, NFR4, AC3.3.5

  - id: BR20.4
    statement: Mọi người trong phiên đều xóa được một dòng giỏ; xóa tăng version và phát cart.changed.
    category: policy
    applies_to: CartLine
    trigger: DELETE /sessions/{sessionId}/cart/lines/{cartLineId}
    logic: >-
      Vai trò: SuperAdmin, Manager, Waiter và thiết bị của phiên (x-roles). Không chỉ người thêm dòng mới xóa được: giỏ là giỏ chung (FR4.4); người thêm vẫn nằm trong addedBy của dòng cho tới khi dòng bị xóa.
      Trong giao dịch ghi: kiểm phiên mở, tìm dòng theo (cartLineId, cartId của phiên), xóa, version += 1, phát cart.changed.
      Xóa không cần xác nhận ở máy chủ. Nút xóa ở C3 xóa ngay; riêng bấm "-" khi số lượng là 1 thì hỏi xác nhận (interaction-spec, SharedCart).
      Trả 200 với giỏ mới.
    violation: 409 CART_LINE_REMOVED nếu dòng không còn (BR20.5); 409 SESSION_CLOSED
    source: FR4.4, unit-of-work U4 (xóa dòng)

  - id: BR20.5
    statement: Khi sửa và xóa một dòng tranh chấp nhau, thao tác tới máy chủ trước có hiệu lực và bên sau nhận CART_LINE_REMOVED kèm giỏ hiện tại.
    category: constraint
    applies_to: CartLine
    trigger: PATCH hoặc DELETE một dòng đã bị xóa, hoặc đã bị gửi đi cùng đơn
    logic: >-
      IF dòng không còn trong giỏ của phiên (đã xóa, hoặc giỏ đã được làm trống khi gửi đơn, hoặc cartLineId thuộc giỏ khác) THEN từ chối với CART_LINE_REMOVED "This item was removed by another device"; details.cart = giỏ hiện tại để client vẽ lại ngay.
      Áp dụng cho PATCH sau DELETE, DELETE sau DELETE (hai máy cùng xóa một dòng: máy sau nhận lỗi này) và PATCH hay DELETE sau khi đơn đã gửi.
      cartLineId không bao giờ được dùng lại, nên PATCH muộn không thể rơi vào dòng khác.
      Lỗi này không đổi version và không phát sự kiện.
      Client coi đây là thông tin, không phải sự cố: hiện thông báo tại dòng rồi hiển thị giỏ mới (BR22.3).
    violation: 409 CART_LINE_REMOVED, details.cart
    source: FR4.4, components.md (SharedCart), interaction-spec (SharedCart, quy tắc 3)

  - id: BR20.6
    statement: Hai thiết bị sửa cùng một dòng gần như cùng lúc thì giá trị tới máy chủ sau cùng được giữ, và mọi thiết bị thấy cùng một giá trị.
    category: policy
    applies_to: CartLine
    trigger: PATCH /sessions/{sessionId}/cart/lines/{cartLineId}
    logic: >-
      PATCH không có phép kiểm phiên bản (không có version dòng hay expectedVersion): ghi đè, "sau cùng" tính theo thứ tự giao dịch ghi hoàn tất ở máy chủ, không theo đồng hồ máy khách.
      PATCH mang giá trị tuyệt đối (quantity là số mới, không phải mức tăng). Hai máy cùng bấm "+" trên số lượng 2 thì cả hai gửi 3 và kết quả là 3: chủ ý, theo AC3.2.3.
      PATCH chỉ đổi những trường có trong yêu cầu: máy A đổi quantity, máy B đổi note thì cả hai thay đổi được giữ.
      Mỗi PATCH có thay đổi tăng version (BR20.1) và phát cart.changed; client nhận theo version, nên cả hai máy hội tụ về trạng thái của PATCH hoàn tất sau cùng.
      Kiểm giá trị theo BR4.2 (quantity 1–20, note tối đa 200); vi phạm là 400 VALIDATION_FAILED.
    violation: 400 VALIDATION_FAILED; 409 CART_LINE_REMOVED (BR20.5); 409 SESSION_CLOSED
    source: FR4.4, A4, AC3.2.3

  - id: BR20.7
    statement: Mỗi dòng giỏ ghi thiết bị hoặc nhân viên đã thêm, không đổi về sau, và hiện ra thành nhãn "Guest N" hoặc tên nhân viên.
    category: policy
    applies_to: CartLine.addedBy
    trigger: thêm dòng; đọc giỏ (GET cart, cart.changed, snapshot, details.cart)
    logic: >-
      Lúc thêm dòng, ghi addedByKind và addedById theo actor (device hoặc staff). PATCH không đổi hai trường này.
      Mỗi dòng của Cart trả về có addedBy = { kind, label }: kind device thì label = "Guest N" với N là thứ tự của thiết bị trong phiên theo (joinedAt, guestDeviceId) (từ 1); kind staff thì label là tên vai trò chung ("Waiter", "Manager"; SuperAdmin hiện là "Manager"), KHÔNG phải displayName, vì giỏ được phát cho mọi thiết bị khách của phiên và tên riêng của nhân viên không được lộ.
      Không bao giờ trả guestDeviceId hay staffAccountId ra client.
      Nhãn dùng chung cho cả C3 và yêu cầu hủy ("Requested by Guest 2", BR21.5), nên người trong bàn đối chiếu được ai làm gì mà không lộ định danh.
      Client biết nhãn của mình nhờ trường `deviceLabel` trong kết quả POST /join (và GET /join khi alreadyInSession), được lưu cùng sessionId trong join-store của trình duyệt; nhờ đó C3 hiện "You" ở dòng của mình (BR22.3). Không đưa nhãn vào ảnh chụp kênh: RealtimeHub.snapshot(channels) và views.channelState không nhận actor, nên làm vậy phải đổi cả hai chữ ký; cách này không đụng tới. Nếu join-store mất nhãn thì chỉ mất chữ "You" (nhãn "Guest N" vẫn hiện), không ảnh hưởng quyền.
      Dữ liệu này cũng là nền cho chia hóa đơn theo thiết bị về sau (BL-09), nên giữ nguyên khi thiết bị rời phiên.
    violation: Không có
    source: FR4.4, ADR-004, AC3.2.2

  - id: BR20.8
    statement: Cùng một món thêm hai lần là hai dòng riêng, mỗi dòng giữ thiết bị của nó.
    category: policy
    applies_to: CartLine
    trigger: POST /sessions/{sessionId}/cart/lines
    logic: >-
      Mỗi lần thêm tạo một CartLine mới (cartLineId mới), kể cả khi cùng dishId và cùng note với dòng đang có, kể cả khi hai lần thêm tới từ hai thiết bị khác nhau (Q5).
      Đây là thay đổi so với U1, nơi addLine gộp dòng cùng món và cùng ghi chú bằng cách cộng số lượng; U4 bỏ việc gộp. Hệ quả: giới hạn số lượng 20 chỉ áp cho từng dòng, không có lỗi "vượt 20 khi cộng dồn".
      Chống bấm đôi dựa vào Idempotency-Key của từng lần bấm (BR9.1): hai lần thử lại cùng khóa chỉ tạo một dòng; hai lần bấm riêng là hai dòng.
      Mỗi lần thêm tăng version (BR20.1).
    violation: Không có
    source: Q5, FR4.4

  - id: BR20.9
    statement: Giỏ không giới hạn số dòng; mỗi dòng vẫn 1–20 và ghi chú tối đa 200 ký tự.
    category: policy
    applies_to: Cart, CartLine
    trigger: thêm dòng
    logic: >-
      Không có trần số dòng (Q4); danh sách ở C3 cuộn khi dài. Giới hạn vẫn áp ở từng dòng (BR4.2) và ở kích thước thân yêu cầu của ApiLayer.
      Hệ quả chấp nhận: sự kiện cart.changed mang toàn bộ giỏ, nên kích thước sự kiện tăng theo số dòng; ở quy mô một bàn là không đáng kể, và bài kiểm tra hiệu năng của NFR2 vẫn dùng giỏ vài chục dòng. Trần kỹ thuật chống lạm dụng (giới hạn kích thước thân và số yêu cầu ghi mỗi thiết bị mỗi phút ở ApiLayer) được bàn giao cho NFR Requirements và không phải giới hạn số dòng.
    violation: Không có
    source: Q4, FR4.3

  - id: BR20.10
    statement: Món vừa Sold out hoặc bị ẩn bị từ chối khi thêm vào giỏ và khi gửi đơn; giỏ giữ nguyên và các món đó được chỉ ra.
    category: constraint
    applies_to: CartLine, Dish
    trigger: POST /sessions/{sessionId}/cart/lines; POST /sessions/{sessionId}/orders
    logic: >-
      Món "không bán được" là món có hidden, archived hoặc soldOut, hoặc có nhóm đã lưu trữ (MenuCatalog getSellable, C13).
      Thêm dòng: IF món không bán được THEN 409 DISH_UNAVAILABLE, details.dishIds = [dishId]; không tạo dòng, không tăng version.
      Gửi đơn (bước 5 của BR20.3): kiểm MỌI dòng một lần; IF có dòng không bán được THEN 409 DISH_UNAVAILABLE với details.dishIds = TẤT CẢ món không bán được, không tạo đơn, không đổi giỏ, không tăng version. Thông điệp nêu tên món: một món "<tên> is no longer available", nhiều món "<A>, <B> are no longer available". `getSellable` của U3 hiện chỉ đặt thông điệp riêng khi có đúng một món (nhiều món rơi về thông điệp chung): U4 đổi hàm này để dựng thông điệp cho nhiều món (thay đổi nhỏ ở MenuCatalog, ghi ở "Thay đổi hợp đồng và mã dùng chung").
      Máy chủ KHÔNG tự xóa dòng khỏi giỏ. Khách xóa dòng đó (BR20.4) hoặc chờ bật bán lại, rồi gửi lại; phép kiểm chạy lại ở mỗi lần gửi.
      Món đổi trạng thái bán KHÔNG tăng version của giỏ (version chỉ theo nội dung giỏ); client nghe dish.availability_changed để tô dòng sớm (BR22.3), nhưng máy chủ vẫn là nơi quyết định.
      Món Sold out đã nằm trong History (đã đặt) không bị ảnh hưởng.
    violation: 409 DISH_UNAVAILABLE, details.dishIds
    source: FR4.1, FR4.7, AC3.3.4

  - id: BR20.11
    statement: Giỏ chỉ thuộc một phiên; thao tác ở phiên này không đụng tới giỏ của phiên khác trên cùng bàn.
    category: constraint
    applies_to: Cart, CartLine
    trigger: mọi thao tác và mọi sự kiện của giỏ
    logic: >-
      Mỗi phiên có đúng một Cart. Mọi thao tác tìm giỏ theo sessionId của đường dẫn và tìm dòng theo cả cartLineId lẫn cartId của giỏ đó; cartLineId của phiên khác coi như không tồn tại (CART_LINE_REMOVED, không lộ dữ liệu).
      Sự kiện cart.changed chỉ phát lên kênh session:<id> của phiên đó (BR7.2); phiên 1-B không nhận sự kiện của 1-A.
      Thiết bị khách chỉ thao tác trên phiên của mình (BR3.6).
    violation: 403 FORBIDDEN (thiết bị khác phiên); 409 CART_LINE_REMOVED (dòng không thuộc giỏ)
    source: FR4.4, AC3.2.4

  # ---- BR21: Yêu cầu hủy món Cooking hoặc Ready (KitchenWorkflow: requestCancel, withdrawCancel) ----
  - id: BR21.1
    statement: Khách của phiên, Waiter, Manager và SuperAdmin gửi được yêu cầu hủy; khách chỉ cho món của phiên mình; Kitchen không gửi.
    category: authorization
    applies_to: CancelRequest
    trigger: requestCancel (POST /items/{orderItemId}/cancel-requests)
    logic: >-
      Vai trò (x-roles): SuperAdmin, Manager, Waiter, khách. Kitchen và người chưa xác thực bị từ chối.
      IF actor là thiết bị khách AND sessionId của thiết bị khác sessionId của món THEN trả 404 NOT_FOUND như món không tồn tại (ADR-003: khách chỉ tạo yêu cầu cho món thuộc phiên của mình, kiểm qua TableSessions).
      Nhân viên gửi cho món của bất kỳ phiên đang mở nào.
      Cùng một thân hàm requestCancel (C12) dùng cho mọi vai trò: HTTP (khách ở C4) và lời gọi trong tiến trình (U5: W1 của Waiter, M1 của Manager); không ai viết lại.
      Món không có: 404 NOT_FOUND.
    violation: 403 FORBIDDEN "You don't have access" (vai trò không được phép); 404 NOT_FOUND (món không có, hoặc thiết bị khách hỏi món của phiên khác, để che việc món tồn tại, thống nhất với BR20.11)
    source: FR7.5, ADR-003, AC3.4.4, AC5.2.3

  - id: BR21.2
    statement: Chỉ món Cooking hoặc Ready nhận yêu cầu hủy, và chỉ khi người bấm thấy đúng trạng thái và phiên bản hiện tại.
    category: constraint
    applies_to: ItemProgress, CancelRequest
    trigger: requestCancel
    logic: >-
      Thân yêu cầu là ItemCommand { expectedStatus, version } cộng note tùy chọn (BR21.7). expectedStatus phải là Cooking hoặc Ready; giá trị khác (New, Served, Cancelled) là 400 VALIDATION_FAILED ở expectedStatus (món New hủy thẳng bằng cancelItem, BR6.6).
      Thứ tự: món tồn tại → quyền (BR21.1) → phiên còn mở (BR21.6) → khớp trạng thái.
      IF status hiện tại khác expectedStatus OR version hiện tại khác version của yêu cầu THEN 409 STATUS_CONFLICT với details.item = món hiện tại, theo cách FR5.6 và BR6.2: thông điệp "This item is already Served", "This item was cancelled", "This item is already Ready" (món đã sang trạng thái khác).
      Vì thế bếp chuyển món Cooking sang Ready đúng lúc khách bấm thì khách thấy "This item is already Ready", C4 vẽ lại món với nút "Request cancel" đúng trạng thái mới, và khách gửi lại được. Món đã sang Served hoặc Cancelled thì không còn nút.
      Cờ cancelRequested không nằm trong phép so (BR21.5): chỉ status và version.
      Hủy món New đúng lúc bếp chuyển sang Cooking vẫn theo BR6.2 của U1: thao tác tới trước thắng; bên thua thấy trạng thái hiện tại (AC3.4.5).
    violation: 400 VALIDATION_FAILED; 409 STATUS_CONFLICT (details.item)
    source: FR5.6, FR7.5, ADR-003, AC3.4.4, AC3.4.5

  - id: BR21.3
    statement: Mỗi món có tối đa một yêu cầu hủy đang chờ; yêu cầu thứ hai bị từ chối bằng thông điệp rõ ràng.
    category: constraint
    applies_to: CancelRequest
    trigger: requestCancel
    logic: >-
      Sau khi khớp trạng thái (BR21.2): IF món đã có CancelRequest với decision rỗng THEN từ chối với CANCEL_ALREADY_REQUESTED "A cancel request is already pending for this item", details.item = món hiện tại (cancelRequested = true) để client vẽ lại.
      Hai yêu cầu tới cùng lúc từ hai người (hai khóa idempotency khác nhau): giao dịch ghi tuần tự nên yêu cầu sau gặp yêu cầu chờ của yêu cầu trước và nhận lỗi trên. Chỉ mục duy nhất từng phần cancel_request_one_pending là chốt cuối; nếu nó báo vi phạm thì cũng đổi thành CANCEL_ALREADY_REQUESTED, không bao giờ trả 500.
      Không phụ thuộc ai gửi: khách và Waiter cùng gửi cho một món thì người đến sau thấy lỗi này.
    violation: 409 CANCEL_ALREADY_REQUESTED (mã mới)
    source: FR7.5, ADR-003, AC3.4.4

  - id: BR21.4
    statement: Gửi lại cùng Idempotency-Key không tạo hai yêu cầu; sau khi một yêu cầu đóng, món được gửi yêu cầu mới.
    category: constraint
    applies_to: CancelRequest, IdempotencyRecord
    trigger: requestCancel
    logic: >-
      Theo BR9.1: cùng khóa và cùng nội dung thì trả đúng kết quả lần đầu (201 { cancelRequestId }), kể cả khi yêu cầu đó đã được quyết định hoặc rút lại sau đó; cùng khóa nhưng khác nội dung (ví dụ note khác) thì 422 IDEMPOTENCY_KEY_REUSED.
      Khóa khác sau khi lần đầu còn chờ thì rơi vào BR21.3, không phải tạo trùng.
      Yêu cầu đã đóng (approved, rejected, expired, superseded, withdrawn) không mở lại. Khi món còn Cooking hoặc Ready (sau rejected hoặc withdrawn), người gửi tạo một CancelRequest mới bằng khóa mới; không có giới hạn số lần.
      Hệ quả chấp nhận: bếp có thể bị gửi lại sau mỗi lần Reject; bếp thấy cả lịch sử qua lastCancelDecision và ghi chú, và đây là quyết định về cách làm việc, không phải quy tắc hệ thống.
    violation: 422 IDEMPOTENCY_KEY_REUSED
    source: NFR4, BR9.1

  - id: BR21.5
    statement: Yêu cầu hợp lệ tạo CancelRequest và bật cờ "Cancel requested" mà không đổi trạng thái hay version của món, rồi báo cho K1, W1, M1 và C4.
    category: policy
    applies_to: CancelRequest, ItemProgress
    trigger: requestCancel thành công
    logic: >-
      Trong một giao dịch ghi: thêm CancelRequest (requestedByKind, requestedById, requestedAt, note), đặt ItemProgress.cancelRequested = true.
      status, version và statusChangedAt của món KHÔNG đổi: cờ là thông tin phụ, không phải bước trạng thái. Nhờ đó bếp đang chuyển món (Cooking sang Ready) bằng version mình thấy không bị STATUS_CONFLICT chỉ vì có người vừa gửi yêu cầu (ADR-003: bếp vẫn chuyển trạng thái trong lúc chờ, yêu cầu còn hiệu lực).
      Sau commit phát cancel.requested { cancelRequestId, item } lên các kênh kitchen, staff và session:<id> của món; item mang cancelRequested = true và cancelRequest (PendingCancelInfo: cancelRequestId, requestedByLabel, requestedAt, note) và cancelRevision đã tăng (xem bên dưới), nên K1 hiện "Cancel requested" kèm ghi chú, W1 và M1 hiện cờ, C4 hiện nhãn, trong ≤ 2 giây (NFR2).
      Trả 201 { cancelRequestId } (hợp đồng). Món vẫn tính tiền cho tới khi bếp Approve (BR5.3).
      Để hai trạng thái cùng version vẫn so sánh được, OrderItemView có trường tùy chọn cancelRevision (số nguyên, mặc định 0) dẫn xuất từ CancelRequest, không có cột: cancelRevision = số yêu cầu đã tạo của món + số yêu cầu đã đóng của món. Tạo yêu cầu tăng 1, đóng yêu cầu tăng thêm 1, nên mỗi lần cờ hay lastCancelDecision đổi thì cancelRevision tăng. Mọi đường ghép món ở client so cặp (version, cancelRevision) theo thứ tự từ điển (BR22.7).
    violation: Không có
    source: FR7.5, ADR-003, AC3.4.4

  - id: BR21.6
    statement: Phiên đã đóng thì không gửi và không rút yêu cầu hủy; món của phiên đã checkout không hủy được.
    category: constraint
    applies_to: CancelRequest
    trigger: requestCancel; withdrawCancel
    logic: >-
      Phép kiểm phiên mở nằm trong cùng giao dịch ghi với việc tạo yêu cầu (BR8.5), nên một yêu cầu hoặc nằm trước checkout (khi đó checkout thấy nó và đóng "superseded by checkout", do U5 và U6) hoặc bị từ chối sau checkout.
      Phiên closed: 409 SESSION_CLOSED, khách chuyển C6. Áp cho khách và nhân viên như nhau (FR5.7, ADR-003: món của phiên đã checkout vẫn được chuyển trạng thái nhưng không hủy được).
      Rút lại sau checkout: thiết bị khách đã bị authenticateDevice chặn ở lớp API bằng SESSION_CLOSED trước khi tới hàm (khách nhận SESSION_CLOSED, không nhận CANCEL_REQUEST_CLOSED); nhân viên tới được hàm và nhận CANCEL_REQUEST_CLOSED với decision = superseded vì yêu cầu chờ đã bị checkout đóng. Không cần phép kiểm phiên riêng ở withdrawCancel.
    violation: 409 SESSION_CLOSED
    source: FR5.7, FR7.5, ADR-003

  - id: BR21.7
    statement: Yêu cầu hủy có ghi chú tùy chọn tối đa 200 ký tự; bếp và những người liên quan đều thấy.
    category: validation
    applies_to: CancelRequest.note
    trigger: requestCancel
    logic: >-
      note là chuỗi tùy chọn; máy chủ cắt khoảng trắng đầu cuối; rỗng hoặc chỉ có khoảng trắng thì lưu null.
      IF dài hơn 200 ký tự (đếm như BR4.2) THEN 400 VALIDATION_FAILED, details.fields.note.
      Không bắt buộc chọn lý do (Q2); không có danh sách lý do.
      Ghi chú hiện ở K1 (dòng món có yêu cầu), W1, M1 và ở C4 của chính phiên đó; không bao giờ ra ngoài phiên (kênh session:<id> của phiên khác không nhận).
      Nội dung do người dùng gõ, nên mọi nơi hiển thị coi là văn bản thuần, thoát ký tự đặc biệt.
    violation: 400 VALIDATION_FAILED, details.fields.note
    source: Q2

  - id: BR21.8
    statement: Yêu cầu đang chờ rút lại được bởi người gửi hoặc nhân viên (Waiter, Manager, SuperAdmin); yêu cầu đóng với quyết định "withdrawn", cờ tắt, bếp thấy ngay.
    category: policy
    applies_to: CancelRequest, ItemProgress
    trigger: withdrawCancel (POST /cancel-requests/{cancelRequestId}/withdraw)
    logic: >-
      Quyền: nhân viên Waiter, Manager, SuperAdmin rút mọi yêu cầu; thiết bị khách chỉ rút yêu cầu có requestedByKind = device và requestedById = thiết bị đó (thiết bị khác cùng phiên không rút được). Kitchen không rút (bếp dùng Reject của U5).
      Thứ tự: yêu cầu tồn tại (404; thiết bị khách hỏi yêu cầu của phiên khác cũng 404, che sự tồn tại) → quyền (403; thiết bị cùng phiên nhưng không phải người gửi) → còn chờ.
      IF decision đã có giá trị (approved, rejected, expired, superseded, withdrawn) THEN từ chối CANCEL_REQUEST_CLOSED "This cancel request is already closed", details = { decision, item } để client vẽ lại; rút lại hai lần, hay rút sau khi bếp đã quyết, đều rơi vào đây.
      IF còn chờ THEN trong một giao dịch: decision = withdrawn, decidedBy = actor, decidedAt = now, ItemProgress.cancelRequested = false; status và version của món không đổi. Sau commit phát cancel.decided { cancelRequestId, decision: withdrawn, item } lên kitchen, staff và session:<id>; K1 bỏ hai nút Approve và Reject ngay.
      Tranh chấp với Approve hoặc Reject của bếp (U5): giao dịch ghi tuần tự; bên tới trước thắng; bên sau nhận CANCEL_REQUEST_CLOSED. Nếu bếp Approve trước, món đã Cancelled và người rút nhận lỗi kèm decision = approved.
      Trả 200 { decision: withdrawn, item }. Có Idempotency-Key (BR9.1): gửi lại cùng khóa trả cùng kết quả.
      Sau khi rút, món được gửi yêu cầu mới (BR21.4).
    violation: 403 FORBIDDEN; 404 NOT_FOUND; 409 CANCEL_REQUEST_CLOSED (mã mới)
    source: Q3, ADR-003

  - id: BR21.9
    statement: Cờ "Cancel requested" bật khi và chỉ khi món có đúng một yêu cầu chờ; yêu cầu đã quyết định không đổi; U4 chốt các giá trị hiển thị sau quyết định.
    category: constraint
    applies_to: CancelRequest, ItemProgress, OrderItemView
    trigger: mọi lần một yêu cầu được tạo hoặc đóng
    logic: >-
      Bất biến: ItemProgress.cancelRequested = true ⇔ tồn tại CancelRequest của món có decision rỗng. Người tạo hoặc đóng yêu cầu đổi hai vế trong cùng giao dịch.
      U4 viết MỘT hàm trợ giúp đóng yêu cầu `closeCancelRequest(tx, requestId, decision, actor)` (cập nhật có điều kiện decision IS NULL, tắt cờ, tăng cancelRevision, phát cancel.decided) và dùng cho withdrawCancel; U5 dùng lại cho decideCancel (approved, rejected) và C14 ("superseded"); U6 chỉ gọi C14. Nhờ vậy bất biến nằm một chỗ.
      Hạn "expired": hàm `transition` của U1 hiện không đóng yêu cầu khi món sang Served, nên bất biến vỡ nếu bếp phục vụ món có yêu cầu chờ. U4 làm phần này luôn (thêm vào `transition`: khi `to` là Served mà món có yêu cầu chờ thì gọi closeCancelRequest với "expired" trong cùng giao dịch), để U4 tự chứng minh được bất biến mà không phụ thuộc U5; U5 chỉ bổ sung các đường mới (Remake giữ yêu cầu, lùi trạng thái) và không viết lại.
      decision đã có giá trị thì không bao giờ đổi (mọi UPDATE có điều kiện decision IS NULL).
      Hiển thị sau khi đóng, tính ở máy chủ cho OrderItemView.lastCancelDecision: "rejected" hoặc "withdrawn" nếu yêu cầu mới nhất của món (theo requestedAt, cancelRequestId) đã đóng với giá trị đó; ngược lại null. Khi người dùng gửi yêu cầu mới, yêu cầu mới nhất là yêu cầu đang chờ nên lastCancelDecision về null ngay (thông báo cũ biến đi, cancelRevision tăng nên client nhận được thay đổi); khi yêu cầu mới đóng lại, giá trị mới thay giá trị cũ. C4 hiện "Cancel rejected by kitchen" khi lastCancelDecision = rejected (AC3.4.6) và "Cancel request withdrawn" khi withdrawn; các giá trị approved (món Cancelled), expired (món Served) và superseded (phiên đóng) tự thể hiện qua trạng thái món nên lastCancelDecision là null.
      Vì lastCancelDecision nằm trong OrderItemView lấy từ History và snapshot, thông báo "rejected" còn nguyên khi khách tải lại trang hoặc nối lại sau mất kết nối, không chỉ lúc nhận sự kiện.
    violation: Không có
    source: ADR-003, AC3.4.6, AC4.1.7, AC4.1.8

  - id: BR21.10
    statement: Số yêu cầu chờ của phiên được tính thật ở kênh staff, để M1 và W1 báo "Cancel requested".
    category: calculation
    applies_to: SessionSummary.pendingCancelRequests
    trigger: dựng trạng thái kênh staff (snapshot) và mỗi lần số này đổi
    logic: >-
      pendingCancelRequests = số CancelRequest có decision rỗng của các món thuộc phiên (U1 đang để cứng 0).
      Số này đổi khi tạo yêu cầu và khi đóng (withdrawn bởi U4; approved, rejected, expired, superseded bởi U5 và U6); người đóng yêu cầu phát kèm cập nhật kênh staff, theo cách đang dùng cho item.changed và cancel.requested.
      GET /tables (U1) thêm trường tùy chọn pendingCancelRequests cho từng phiên mở, cùng giá trị này, để M1 vẽ (BR22.8). W1 (U5) đọc cùng con số từ kênh staff.
    violation: Không có
    source: FR7.5, AC3.4.4

  # ---- BR22: Màn của khách (C1w, tìm món, C3, C4, C6, C7) ----
  - id: BR22.1
    statement: Ô tìm món lọc theo tên, không phân biệt hoa thường và dấu tiếng Việt, ngay trên menu đã tải ở máy khách.
    category: policy
    applies_to: C1, C1w
    trigger: khách gõ vào ô tìm
    logic: >-
      Chuẩn hóa cả truy vấn và tên món bằng cùng một hàm: chuẩn hóa NFD, bỏ dấu kết hợp, đổi "đ" và "Đ" thành "d", chữ thường, cắt khoảng trắng đầu cuối, gộp khoảng trắng liên tiếp thành một.
      Món khớp khi tên đã chuẩn hóa chứa truy vấn đã chuẩn hóa như một chuỗi con (so sánh chuỗi, không dùng biểu thức chính quy, nên "(" hay "." không gây lỗi).
      Chỉ tìm theo tên món (Q1), không tìm theo mô tả hay nguyên liệu.
      Lọc trên danh sách món GET /menu đã có (món bán và món Sold out; món Hidden không bao giờ có trong danh sách, nên không bao giờ hiện); không có lời gọi máy chủ và không có tham số q ở GET /menu.
      Kết quả gồm cả món Sold out (mờ, nhãn "Sold out", nút thêm tắt, theo BR18.2), vì Sold out vẫn hiện (FR4.1).
      Khi truy vấn không rỗng, tìm trên MỌI nhóm (bỏ lọc nhóm đang chọn); xóa truy vấn thì quay về nhóm đang chọn. Không có kết quả: hiện "No dishes found". Lọc sau khi dừng gõ 150 ms (mockup C1).
      Menu cập nhật theo dish.availability_changed: món ẩn biến khỏi kết quả, món Sold out mờ đi, không cần gõ lại.
      Ví dụ: "pho" khớp "Phở Bò (Beef Pho)"; "PHỞ" khớp "Pho Ga".
    violation: Không có (chỉ hiển thị)
    source: FR4.1, Q1, AC3.1.4

  - id: BR22.2
    statement: Từ 768 px trở lên C1 thành hai cột, carousel món có phân trang bên trái, giỏ và History bên phải.
    category: policy
    applies_to: C1w
    trigger: chiều rộng viewport ≥ 768 px (breakpoint md); thay đổi khi xoay màn
    logic: >-
      Cùng tuyến /c1; chỉ bố cục đổi theo chiều rộng, giỏ và History là chính các thành phần C3 và C4 nhúng vào cột phải (cùng hành vi, cùng dữ liệu), không phải hai bản.
      Cột phải rộng 360 px, từ 1280 px là 400 px; khi giỏ rỗng History chiếm cả cột.
      Carousel: mỗi trang 2 hàng, 2 cột ở 768–1023 px và 3 cột từ 1024 px (4 hoặc 6 thẻ mỗi trang). Món xếp theo thứ tự nhóm rồi tên (BR18.1); lọc nhóm và tìm món (BR22.1) tạo danh sách mới và đưa về trang 1.
      Chuyển trang bằng: nút "<" và ">" (tắt ở trang đầu và cuối, không vòng), vuốt ngang trên màn cảm ứng (nhả sau ≥ 50 px), phím mũi tên trái và phải khi tiêu điểm nằm trong carousel, và các số trang.
      Có số trang hiện tại và tổng ("Page 2 of 5"), đọc được bằng trình đọc màn hình (aria-live polite). Danh sách thu lại sau thay đổi realtime thì trang hiện tại bị kẹp vào trang cuối còn tồn tại.
      Dưới 768 px: một cột, danh sách cuộn, có nút History ở thanh điều hướng (như U1).
    violation: Không có (chỉ hiển thị)
    source: FR4.2, AC3.1.5, NFR10

  - id: BR22.3
    statement: C3 đầy đủ gồm sửa, xóa, hiện người thêm, hộp xác nhận gửi đóng băng phiên bản, và xử lý các lỗi gửi đơn tại chỗ.
    category: policy
    applies_to: C3
    trigger: khách thao tác trên giỏ và bấm Send
    logic: >-
      Dòng: tên món, "[-] n [+]" (1–20), ô ghi chú, nút xóa "Remove <dish>", thành tiền, nhãn người thêm ("Added by Guest 2"; "You" khi trùng deviceLabel của mình; "Added by Waiter" hoặc "Added by Manager" với dòng nhân viên, không tên riêng). Bấm "-" khi số lượng là 1 hỏi xác nhận xóa dòng; không có số lượng 0. Danh sách cuộn, không giới hạn dòng (BR20.9).
      Dòng vừa đổi bởi máy khác sáng lên 2 giây (interaction-spec); thay đổi tới trong ≤ 2 giây (AC3.2.1).
      Send mở hộp xác nhận "Send N items to the kitchen?" với N là TỔNG số lượng của giỏ (cùng số mà thanh điều hướng "Cart (N)" đã dùng ở U1). Hộp ĐÓNG BĂNG cartVersion và nội dung giỏ lúc mở; bấm Send gửi cartVersion đó, không phải version đến sau đó, để máy chủ phát hiện giỏ đã đổi giữa lúc xem hộp (AC3.3.5). Trong lúc gửi nút ghi "Sending..." và tắt (AC3.3.2).
      Mỗi lần xác nhận dùng Idempotency-Key mới; giữ khóa cũ chỉ khi lỗi mạng (BR20.3).
      CART_CHANGED: đóng hộp, thay giỏ bằng details.cart, hiện cảnh báo ngay trên nút Send "Cart changed, please review"; khách xem lại và bấm Send lần nữa (hộp mới, version mới).
      DISH_UNAVAILABLE (trạng thái Partial, FR4.7): viền đỏ và chữ "No longer available — remove to send" ở đúng các dòng trong details.dishIds, giỏ giữ nguyên; nút Send tắt cho tới khi các dòng đó được xóa (nút "Remove unavailable items" xóa từng dòng bằng DELETE). Client cũng tô trước các dòng này khi nghe dish.availability_changed, nhưng máy chủ vẫn quyết định.
      SESSION_CLOSED: chuyển C6 (BR7.6). CART_LINE_REMOVED khi sửa hoặc xóa: thông báo tại dòng "This item was removed by another device" rồi hiện giỏ mới.
      Thành công: toast "Order sent", chuyển C4 (hoặc cột History ở C1w); giỏ trống ở mọi máy của phiên (AC3.3.1).
    violation: Không có (chỉ hiển thị; lỗi do máy chủ trả)
    source: FR4.5, FR4.7, FR4.10, AC3.3.4, AC3.3.5, AC3.2.1

  - id: BR22.4
    statement: C4 đầy đủ gồm nút theo trạng thái món (Cancel, Request cancel, Withdraw), nhãn "Cancel requested" và thông báo sau quyết định của bếp.
    category: policy
    applies_to: C4
    trigger: khách mở History hoặc món đổi trạng thái
    logic: >-
      Món New: nút "Cancel" mở hộp xác nhận ("Cancel <dish> x<n>?") rồi gọi cancelItem (BR6.6). Cooking hoặc Ready không có yêu cầu chờ: KHÔNG có nút hủy thẳng mà có nút "Request cancel" (AC3.4.4); bấm mở hộp xác nhận có ô ghi chú tùy chọn (≤ 200, có bộ đếm, Q2) và hai nút "Send request" và "Keep item". Served và Cancelled: không có nút.
      Món có cancelRequested = true: hiện nhãn "Cancel requested" (có chữ, không chỉ màu) kèm ghi chú nếu có và "Requested by <nhãn>"; nút "Withdraw cancel request" chỉ hiện cho thiết bị đã gửi (so requestedByLabel với deviceLabel của mình) và gọi withdrawCancel (BR21.8). Thiết bị khác cùng phiên chỉ thấy nhãn.
      Sau quyết định của bếp: lastCancelDecision = rejected hiện "Cancel rejected by kitchen" ngay dưới món (AC3.4.6), withdrawn hiện "Cancel request withdrawn"; thông báo biến đi khi có yêu cầu mới. Approve: món thành Cancelled, nhãn "Cancelled" và không tính vào tổng (BR5.3).
      Lỗi tại dòng: STATUS_CONFLICT hiện thông điệp của máy chủ trên đúng dòng ("This item is already Cooking", "This item was cancelled", "This item is already Served") và vẽ lại món bằng details.item (AC3.4.5); CANCEL_ALREADY_REQUESTED hiện "A cancel request is already pending for this item" và vẽ lại món (đã có nhãn); CANCEL_REQUEST_CLOSED vẽ lại món theo details.item; SESSION_CLOSED chuyển C6.
      Nút chính bị tắt và ghi "...ing" trong lúc gửi; mỗi lần xác nhận dùng Idempotency-Key riêng (BR21.4).
      Trạng thái đổi: dòng sáng 2 giây và đọc qua aria-live polite (mockup C4). Thứ tự và tổng tạm tính theo BR5.3.
    violation: Không có (chỉ hiển thị; lỗi do máy chủ trả)
    source: FR4.8, FR4.9, FR7.5, ADR-003, Q2, Q3, AC3.4.2, AC3.4.4, AC3.4.5, AC3.4.6

  - id: BR22.5
    statement: C7 cho khách đã vào phiên tạo QR mời, có đếm ngược 15 phút và tạo mã mới được.
    category: policy
    applies_to: C7
    trigger: khách chọn "Invite someone" trong menu "..." của header khách
    logic: >-
      Mở C7 gọi ngay POST /sessions/{sessionId}/join-codes (BR19.1) với Idempotency-Key mới và vẽ QR ở máy khách từ joinUrl (cùng thành phần QR của M2).
      Hiện "Scan to join this session", "One-time code · expires in mm:ss" đếm ngược từ expiresAt do máy chủ trả (không dùng đồng hồ máy khách để quyết định hết hạn, BR3.8); đọc ở mốc 5 phút, 1 phút và lúc hết hạn qua vùng live riêng (accessibility-checklist). Về 0:00: QR mờ, hiện "Expired".
      Nút "New code" tạo mã mới; mã cũ chưa dùng vẫn còn hiệu lực (BR19.2). Thoát C7 không vô hiệu mã.
      Phiên đã đóng: "This session is closed" và chuyển C6. Lỗi mạng: "Could not create the QR code." và "Try again".
      Khi mã vừa tạo đã được người khác dùng: hiện "Used — create a new code to invite someone else" (mockup); client biết nhờ sự kiện hoặc lần tải lại; nếu chưa có sự kiện nào cho việc dùng mã, bước này chỉ chạy khi khách mở lại C7 (quyết định trong frontend-components).
    violation: 409 SESSION_CLOSED
    source: FR3.6, US2.3, AC2.3.1, AC2.3.3

  - id: BR22.6
    statement: C6 phân biệt ba lý do là phiên đã đóng, mã không hợp lệ, và mã vừa bị thiết bị khác dùng.
    category: policy
    applies_to: C6, trang "Start ordering"
    trigger: GET /join/{code} trả codeState khác valid, POST /join trả lỗi, hoặc phiên đóng
    logic: >-
      Phiên đã checkout (SESSION_CLOSED, hoặc GET codeState = invalidated, là trạng thái U1 trả khi phiên đã đóng): h1 "Session closed", mô tả "This table session has ended. Please ask staff for help." (U1). Lý do "closed" ưu tiên hơn "invalid" khi cả hai cùng đúng.
      Mã đã dùng, hết hạn, bị vô hiệu hoặc không có (GET codeState ∈ used, expired; hay 404; hay POST 410 JOIN_CODE_EXPIRED): h1 "QR code not valid", mô tả "This QR code is not valid. Please ask staff or a friend at your table for a new one." (AC2.2.2).
      Thua khi hai máy cùng dùng một mã (POST 409 JOIN_CODE_USED): h1 "QR code not valid", mô tả "This QR code has already been used. Please ask for a new one." (FR3.9).
      Lý do truyền cho C6 qua tham số tìm kiếm của tuyến (/c6?reason=invalid|used|closed); không có tham số thì như closed (U1). Trang "Start ordering" của U1 hiện biểu ngữ tại chỗ cho các trạng thái này; U4 đổi thành chuyển sang C6 để khớp với đặc tả (FR3.3).
      Ngoại lệ BR19.4: thiết bị đã là thành viên thì không tới C6.
      Khi màn hiện, tiêu điểm vào h1.
    violation: Không có (chỉ hiển thị)
    source: FR3.3, FR3.9, AC2.2.2, AC2.2.5

  - id: BR22.7
    statement: Mọi đường ghép món ở client so cặp (version, cancelRevision), nên trạng thái cùng version vẫn phân biệt được.
    category: policy
    applies_to: client realtime và các nơi dùng OrderItemView
    trigger: nhận món từ bất kỳ nguồn nào (sự kiện, History, details.item của lỗi 409, bản dựng K1)
    logic: >-
      Quy tắc chung của hàm mergeItem (U1, apps/web/src/realtime/merge.ts): món đến thay món đang giữ khi version lớn hơn, hoặc khi version bằng và cancelRevision lớn hơn (cancelRevision thiếu coi là 0); ngược lại bị bỏ. Một quy tắc duy nhất cho mọi đường, không có ngoại lệ riêng cho sự kiện cancel.
      Các đường phải dùng hàm này: reduceSession cho item.changed, order.placed, cancel.requested và cancel.decided; regroup của K1 và W1 (U5 dùng lại); áp details.item của STATUS_CONFLICT, CANCEL_ALREADY_REQUESTED và CANCEL_REQUEST_CLOSED; nạp GET /sessions/{id}/history. Ảnh chụp lúc nối lại thay toàn bộ trạng thái, nên không qua hàm này.
      Sau khi áp, tính lại tổng tạm tính (món Cancelled không tính) và, ở K1, xếp lại thẻ.
      Hệ quả của cách này (chọn thay vì ngoại lệ lớn hơn hoặc bằng chỉ cho cancel.*): cờ và thông báo hủy không cần tăng version của món, nhưng không đường nào ghi đè được một món mới hơn bằng bản cũ hơn.
    violation: Không có
    source: BR7.3, FR7.5, AC3.4.4

  - id: BR22.8
    statement: M1 báo số yêu cầu hủy đang chờ của từng phiên mở.
    category: policy
    applies_to: M1
    trigger: Manager hoặc SuperAdmin mở M1, và khi kênh staff báo số này đổi
    logic: >-
      Quyết định giao việc: M1 là màn của U1 và U2 nhưng không Unit nào khác được giao vẽ "Cancel requested" trên M1, nên U4 làm phần nhỏ này để AC3.4.4 không rơi khe. K1 và W1 do U5 vẽ (AC4.1.7, AC5.2.3).
      Mỗi thẻ phiên mở trên M1 hiện huy hiệu "Cancel requested (N)" khi pendingCancelRequests lớn hơn 0 (có chữ, không chỉ màu); ẩn khi 0.
      Dữ liệu: GET /tables thêm trường tùy chọn pendingCancelRequests cho mỗi phiên mở (BR21.10). M1 đăng ký kênh staff (Manager và SuperAdmin có quyền, BR7.2) và nạp lại danh sách khi nhận cancel.requested hoặc cancel.decided, trong ≤ 2 giây (NFR2).
      Bấm huy hiệu mở m3 của phiên (màn của phiên, có từ U1); nếu m3 cần nút gửi hay rút yêu cầu cho Manager thì thuộc phạm vi U5 và dùng cùng route (BR21.1, BR21.8).
    violation: Không có (chỉ hiển thị)
    source: FR7.5, AC3.4.4
```

## Bảng tóm tắt

| Nhóm | Rule | Nội dung ngắn |
|---|---|---|
| Phiên và QR mời | BR19.1–BR19.8 (BR19.8: replay an toàn của POST /join) | Ai tạo mã mời, mã mới không vô hiệu mã cũ, hai máy cùng một mã, nhận lại thiết bị, xem trước liên kết, tên phiên sau Z, không giới hạn thiết bị |
| Giỏ chung | BR20.1–BR20.11 | version, gửi kèm cartVersion, thứ tự kiểm và khóa idempotency, xóa dòng, tranh chấp sửa/xóa, ghi đè sau cùng, ghi người thêm, hai dòng cùng món, không giới hạn dòng, món Sold out hoặc ẩn, cô lập theo phiên |
| Yêu cầu hủy | BR21.1–BR21.10 | ai gửi, điều kiện trạng thái, một yêu cầu chờ, idempotency, hiệu lực ghi, phiên đóng, ghi chú, rút lại, bất biến cờ, số đếm kênh staff |
| Màn của khách và M1 | BR22.1–BR22.8 | tìm món, C1w và carousel, C3, C4, C7, C6, ghép món ở client, huy hiệu trên M1 |

Các quyết định của người làm áp vào quy tắc: tìm theo tên không dấu ở máy khách (BR22.1, Q1), ghi chú hủy tùy chọn 200 ký tự (BR21.7, Q2), rút lại yêu cầu (BR21.8, Q3), không giới hạn dòng (BR20.9, Q4), hai dòng riêng cho cùng món (BR20.8, Q5), không giới hạn thiết bị (BR19.7, Q6).
