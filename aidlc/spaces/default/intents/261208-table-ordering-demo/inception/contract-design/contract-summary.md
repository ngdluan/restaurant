# Contract Summary — Demo đặt món tại bàn

Đầu vào:
- `unit-of-work.md`, `unit-of-work-dependency.md`: 8 Unit, 10 cạnh phụ thuộc;
- `components.md`: 13 khối, ApiLayer, ràng buộc một tiến trình (ADR-011);
- `requirements.md`: NFR2, NFR3, NFR4, NFR5, NFR6, NFR7, NFR12, NFR13;
- `contract-design-questions.md`: Q1–Q4, đã xác nhận tóm tắt.

## Nguyên tắc chung (Q1–Q4)

- **Ai dùng API (Q1):**
  - HTTP API chỉ phục vụ `apps/web` của chính hệ thống. Không có API công khai cho bên ngoài.
  - Mọi schema nằm trong `packages/contracts` (TypeBox). Server dùng schema đó để kiểm đầu vào, web suy kiểu qua Eden Treaty.
  - Trang OpenAPI tự sinh chỉ bật khi `NODE_ENV=development`.
- **Giữa các khối (Q2):**
  - Lệnh cần chung transaction: gọi hàm công khai của khối, truyền `tx` và `actor`.
  - Thông báo "đã xảy ra": khối đăng ký sự kiện vào `tx`, bus phát sau commit ngoài cùng, Realtime đẩy qua SSE (ADR-006, ADR-011).
- **Đổi hợp đồng (Q3):**
  - HTTP không đánh phiên bản; web và server luôn build từ cùng một commit.
  - Sự kiện SSE chỉ thêm trường hoặc thêm loại sự kiện, không sửa hay xóa trường; client bỏ qua trường và loại sự kiện lạ.
  - Server khởi động lại thì epoch đổi, client tải lại toàn bộ.
- **Lỗi và gửi lại (Q4):**
  - Lỗi luôn có dạng `{ code, message, details? }`.
  - Mọi thao tác ghi mà trình duyệt được tự gửi lại đều bắt buộc header `Idempotency-Key`; quy tắc lưu và trả lại kết quả ở mục "Idempotency" bên dưới.
  - Trình duyệt tự gửi lại tối đa 2 lần khi lỗi mạng hoặc 5xx, cùng khóa; không gửi lại khi 4xx; chờ tối đa 10 giây mỗi yêu cầu.
  - Chỉ tự gửi lại các yêu cầu GET và các yêu cầu có `Idempotency-Key`. Thao tác ghi không có khóa (quản trị ở U2, U3) không tự gửi lại; người dùng bấm lại.
  - **Ngoại lệ cho AI (R-01):** `POST /sessions/{sessionId}/assistant` và `POST /admin/dishes/ai-fill` chờ tối đa **35 giây** (15 + 15 giây của hai nhà cung cấp, cộng 5 giây dư) và **không tự gửi lại** trong mọi trường hợp, kể cả 502 `ASSISTANT_UNAVAILABLE`. Mỗi câu hỏi chỉ trừ hạn mức một lần (NFR12).
- **Chung cho mọi hợp đồng:**
  - Tiền là số nguyên VND; thời điểm là chuỗi ISO 8601 UTC (NFR13).
  - Id là chuỗi (ULID).
  - Mọi chuỗi giao diện và `message` lỗi bằng tiếng Anh.

## Bảng hợp đồng

| # | Provider Unit | Consumer | Mechanism | Owner |
|---|---|---|---|---|
| C1 | U1 `u1-walking-skeleton` (ApiLayer + khối lõi) | `apps/web` (mọi màn của U1) | REST/HTTP, Eden Treaty | U1 |
| C2 | U2 `u2-staff-shop-floor` | `apps/web` (A1, M7, M8) | REST/HTTP | U2 |
| C3 | U3 `u3-menu-catalog` | `apps/web` (M4, M5, M6; W1 Sold out ở U5) | REST/HTTP | U3 |
| C4 | U4 `u4-sessions-cart` | `apps/web` (C1w, C3, C4, C7) | REST/HTTP | U4 |
| C5 | U5 `u5-kitchen-waiter` | `apps/web` (K1, W1, W2, đặt hộ) | REST/HTTP | U5 |
| C6 | U6 `u6-checkout-complete` | `apps/web` (M3 bước 2) | REST/HTTP (mở rộng C1) | U6 |
| C7 | U7 `u7-recommendations` | `apps/web` (C1, C3) | REST/HTTP | U7 |
| C8 | U8 `u8-ai-assistant` | `apps/web` (C5, M5) | REST/HTTP | U8 |
| C9 | U1 (Realtime) | `apps/web` (mọi màn realtime) | SSE, AsyncAPI | U1 (khung); Unit phát sự kiện sở hữu payload |
| C10 | U1 (TableSessions, ApiLayer) | U2, U3, U4, U5, U6, U7, U8 | Gọi hàm trong tiến trình | U1 |
| C11 | U1 (SharedCart → Ordering → KitchenWorkflow) | U4, U5, U6, U7 | Gọi hàm trong tiến trình + `tx` | U1 |
| C12 | U1, U4, U5 (hàm hủy của KitchenWorkflow) | U4, U5, U6 | Gọi hàm trong tiến trình + `tx` | U1 (chữ ký); thân theo hàm |
| C13 | U3 (MenuCatalog) | U5, U7, U8 | Gọi hàm trong tiến trình | U3 |
| C14 | U5 (KitchenWorkflow cho checkout) | U6 | Gọi hàm trong tiến trình + `tx` | U5 |
| C15 | U8 (AiAssistant) | External: DeepSeek API, Google AI Studio API | HTTPS ra ngoài qua Google ADK | U8 |

U7 dùng C11 của U1 (`orderedQuantities`, `coOccurrence`) qua phụ thuộc bắc cầu U7 → U3 → U1: U3 chỉ bắt đầu sau khi U1 được xác nhận, nên C11 luôn có trước U7. Không cần thêm cạnh trực tiếp (R-08).

Cạnh U1 → U2 trong đồ thị Unit được phủ bởi C1 và C10: U2 mở rộng StaffAccess, ShopProfile, FloorPlan do U1 tạo. Các cạnh còn lại ứng với các hợp đồng như sau:
- U1 → U3: C1, C10;
- U1 → U4: C11, C12;
- U1 → U5: C11, C12;
- U3 → U5: C13;
- U4 → U5: C12;
- U4 → U6: C12;
- U5 → U6: C14;
- U3 → U7: C13;
- U3 → U8: C13.

## Mã lỗi chung (C1–C8)

| HTTP | `code` | `message` (hiện cho người dùng) | Ghi chú |
|---|---|---|---|
| 400 | `VALIDATION_FAILED` | theo trường, trong `details.fields` | Schema TypeBox từ chối |
| 401 | `UNAUTHENTICATED` | "Please sign in" | Không có hoặc sai cookie / token |
| 401 | `SESSION_EXPIRED` | "Session expired — sign in again" | Phiên đăng nhập quá 12 giờ (U2 hiện hộp thoại) |
| 401 | `WRONG_CREDENTIALS` | "Wrong username or password" | Không cho biết ô nào sai |
| 403 | `FORBIDDEN` | "You don't have access" | Kiểm quyền thô hoặc vai trò × trạng thái |
| 404 | `NOT_FOUND` | "Not found" | |
| 409 | `SESSION_CLOSED` | "This session is closed" | Mọi thao tác ghi sau checkout (NFR5) |
| 409 | `CART_CHANGED` | "Cart changed, please review" | `details.cart` là giỏ hiện tại |
| 409 | `CART_LINE_REMOVED` | "This item was removed by another device" | |
| 409 | `DISH_UNAVAILABLE` | "<dish> is no longer available" | `details.dishIds` |
| 409 | `STATUS_CONFLICT` | "This item was updated by someone else" | `details.item` là trạng thái hiện tại (FR5.6) |
| 409 | `ORDER_CHANGED` | "Order changed, please review" | Fingerprint checkout khác |
| 409 | `JOIN_CODE_USED` | "This QR code has already been used" | |
| 410 | `JOIN_CODE_EXPIRED` | "This QR code has expired" | |
| 409 | `CONFLICT_IN_USE` | ví dụ "Close all sessions on this table first" | Xóa bàn, nhóm, nguyên liệu |
| 422 | `CHECKOUT_WAIT` | "Checkout cancelled. Some items are set to Wait." | Có món chọn Wait. Checkout (U6) tự kiểm tra trước khi gọi C14 và không thay đổi gì (R-06) |
| 409 | `USERNAME_TAKEN` | "This username is taken." (U2, AC1.5.3) | Tạo tài khoản trùng tên (R-05) |
| 409 | `TABLE_NAME_TAKEN` | "A table with this name already exists" | U2: tạo hoặc đổi tên bàn trùng tên (không phân biệt hoa thường) |
| 409 | `NAME_TAKEN` | "This name is taken." (mỗi thực thể một thông điệp: "This dish name is taken.", "This category name is taken.", "This ingredient name is taken.") | U3: tạo hoặc đổi tên món, nhóm, nguyên liệu trùng tên (BR15.2, BR16.1, BR17.1); gắn với ô `name` |
| 422 | `IDEMPOTENCY_KEY_REUSED` | "Something went wrong, please try again" | Cùng khóa nhưng nội dung khác |
| 429 | `RATE_LIMITED` | "Please try again in a few minutes" | Giới hạn AI (NFR12) |
| 500 | `CHECKOUT_FAILED` | "Checkout failed. Nothing was changed." | Rollback toàn bộ |
| 502 | `ASSISTANT_UNAVAILABLE` | "The assistant is unavailable right now. You can still order from the menu." | Cả hai nhà cung cấp lỗi |
| 500 | `INTERNAL` | "Something went wrong" | Log có thời điểm và loại lỗi, không ghi bí mật (NFR14) |

Unit thêm mã mới chỉ bằng cách thêm dòng vào enum `ErrorCode` trong `packages/contracts`; không đổi nghĩa mã đã có.

## C1–C8 — HTTP API (OpenAPI)

Một tài liệu OpenAPI chung; mỗi path có `x-owner` là Unit sở hữu. Unit sau mở rộng path của U1 chỉ bằng trường tùy chọn mới.

```yaml
openapi: 3.1.0
info:
  title: Table Ordering Demo API
  version: "0"            # không đánh phiên bản (Q3)
servers:
  - url: /api
security:                 # mặc định cho mọi path: phải là nhân viên đăng nhập hoặc thiết bị đã vào phiên (R-04)
  - staffCookie: []
  - deviceCookie: []
# Path công khai ghi `security: []`: GET /shop, POST /auth/login, GET /join/{code}, POST /join/{code}, (U2) GET /uploads/{file}.
# Vai trò được phép theo từng thao tác nằm ở `x-roles` cuối tài liệu; ApiLayer kiểm bảng này (401 khi chưa xác thực, 403 khi sai vai trò).
components:
  securitySchemes:
    staffCookie: { type: apiKey, in: cookie, name: staff_session }    # HttpOnly, Secure, SameSite=Lax (NFR6)
    deviceCookie: { type: apiKey, in: cookie, name: guest_device }    # token thiết bị, chỉ lưu băm ở server
  parameters:
    IdempotencyKey:
      name: Idempotency-Key
      in: header
      required: true
      schema: { type: string, format: uuid }
  schemas:
    Error:
      type: object
      required: [code, message]
      properties:
        code: { $ref: '#/components/schemas/ErrorCode' }
        message: { type: string }
        details: { type: object, additionalProperties: true }
    ErrorCode:
      type: string
      enum: [VALIDATION_FAILED, UNAUTHENTICATED, SESSION_EXPIRED, WRONG_CREDENTIALS, FORBIDDEN, NOT_FOUND,
             SESSION_CLOSED, CART_CHANGED, CART_LINE_REMOVED, DISH_UNAVAILABLE, STATUS_CONFLICT, ORDER_CHANGED,
             JOIN_CODE_USED, JOIN_CODE_EXPIRED, CONFLICT_IN_USE, CHECKOUT_WAIT, RATE_LIMITED, CHECKOUT_FAILED,
             ASSISTANT_UNAVAILABLE, INTERNAL, USERNAME_TAKEN, IDEMPOTENCY_KEY_REUSED, TABLE_NAME_TAKEN, NAME_TAKEN]
    Role: { type: string, enum: [SuperAdmin, Manager, Waiter, Kitchen] }
    Money: { type: integer, minimum: 0, description: VND nguyên }
    ItemStatus: { type: string, enum: [New, Cooking, Ready, Served, Cancelled] }
    ShopProfile:
      type: object
      properties:
        name: { type: string }
        logoUrl: { type: [string, 'null'] }
        phone: { type: [string, 'null'] }
        address: { type: [string, 'null'] }
        primaryColor: { type: string, pattern: '^#[0-9a-fA-F]{6}$' }
    Session:
      type: object
      properties:
        sessionId: { type: string }
        tableId: { type: string }
        label: { type: string, examples: ['1-A'] }
        status: { type: string, enum: [open, closed] }
        openedAt: { type: string, format: date-time }
    Dish:
      type: object
      properties:
        dishId: { type: string }
        categoryId: { type: string }
        name: { type: string, maxLength: 80 }
        description: { type: string, maxLength: 500 }
        sellingPrice: { $ref: '#/components/schemas/Money' }
        originalPrice: { $ref: '#/components/schemas/Money' }      # U3, tùy chọn
        discountPct: { type: integer, minimum: 0, maximum: 100 }  # U3: chỉ ra, không vào; máy chủ tính (làm tròn gần nhất, nửa làm tròn lên), không có trần 90%
        kcal: { type: [integer, 'null'] }                         # U3, tùy chọn
        bestPick: { type: boolean }                               # U3, tùy chọn
        soldOut: { type: boolean }
        imageUrl: { type: [string, 'null'] }
        ingredients: { type: array, items: { type: string } }     # U3, tùy chọn
    Cart:
      type: object
      properties:
        sessionId: { type: string }
        version: { type: integer }
        lines:
          type: array
          items:
            type: object
            properties:
              cartLineId: { type: string }
              dishId: { type: string }
              dishName: { type: string }
              unitPrice: { $ref: '#/components/schemas/Money' }
              quantity: { type: integer, minimum: 1, maximum: 20 }
              note: { type: string, maxLength: 200 }
              addedBy: { type: object, properties: { kind: { enum: [device, staff] }, label: { type: string } } }  # U4
    OrderItemView:
      type: object
      properties:
        orderItemId: { type: string }
        dishName: { type: string }
        unitPrice: { $ref: '#/components/schemas/Money' }
        quantity: { type: integer }
        note: { type: string }
        status: { $ref: '#/components/schemas/ItemStatus' }
        version: { type: integer }
        cancelRequested: { type: boolean }
        takeAway: { type: boolean }          # U6
        remakeCount: { type: integer }       # U5
        placedByLabel: { type: string }
        orderedAt: { type: string, format: date-time }
    ItemCommand:
      type: object
      required: [expectedStatus, version]
      properties:
        expectedStatus: { $ref: '#/components/schemas/ItemStatus' }
        version: { type: integer }
    KitchenTicket:
      type: object
      properties:
        orderId: { type: string }
        sessionId: { type: string }
        ticketLabel: { type: string }
        column: { type: string, enum: [New, Cooking, Ready, Served] }
        items: { type: array, items: { $ref: '#/components/schemas/OrderItemView' } }
    SessionSummary:
      type: object
      properties:
        session: { $ref: '#/components/schemas/Session' }
        tableName: { type: string }
        itemCounts: { type: object, properties: { New: { type: integer }, Cooking: { type: integer }, Ready: { type: integer }, Served: { type: integer } } }
        pendingCancelRequests: { type: integer }
    ChannelState:                       # R-03: trạng thái của từng loại kênh trong ảnh chụp
      oneOf:
        - title: session
          type: object
          required: [session, cart, items, subtotal]
          properties:
            session: { $ref: '#/components/schemas/Session' }
            cart: { $ref: '#/components/schemas/Cart' }
            items: { type: array, items: { $ref: '#/components/schemas/OrderItemView' } }
            subtotal: { $ref: '#/components/schemas/Money' }
        - title: kitchen
          type: object
          required: [tickets]
          properties:
            tickets: { type: array, items: { $ref: '#/components/schemas/KitchenTicket' } }
        - title: staff
          type: object
          required: [sessions, readyItems]
          properties:
            sessions: { type: array, items: { $ref: '#/components/schemas/SessionSummary' } }
            readyItems: { type: array, items: { $ref: '#/components/schemas/OrderItemView' } }
    Snapshot:
      type: object
      required: [epoch, channels]
      properties:
        epoch: { type: string, description: 'Một epoch cho cả tiến trình, dùng chung mọi kênh' }
        channels:
          type: object
          description: 'Khóa là tên kênh (session:<id>, kitchen, staff); seq tính riêng từng kênh'
          additionalProperties:
            type: object
            required: [seq, state]
            properties:
              seq: { type: integer }
              state: { $ref: '#/components/schemas/ChannelState' }
paths:
  # ---------- U1 (C1) ----------
  /auth/login:
    post:
      x-owner: U1
      security: []
      requestBody: { content: { application/json: { schema: { type: object, required: [username, password], properties: { username: { type: string }, password: { type: string } } } } } }
      responses:
        '200': { description: Đặt cookie staff_session; trả màn đích, content: { application/json: { schema: { type: object, properties: { displayName: { type: string }, role: { $ref: '#/components/schemas/Role' }, home: { enum: [K1, M1, W1, A1] } } } } } }
        '401': { description: WRONG_CREDENTIALS }
  /auth/logout: { post: { x-owner: U1, security: [{ staffCookie: [] }], responses: { '204': { description: Xóa phiên đăng nhập } } } }
  /auth/me: { get: { x-owner: U1, security: [{ staffCookie: [] }], responses: { '200': { description: displayName, role, home } } } }
  /shop:
    get: { x-owner: U1, security: [], responses: { '200': { content: { application/json: { schema: { $ref: '#/components/schemas/ShopProfile' } } } } } }
  /tables:
    get: { x-owner: U1, security: [{ staffCookie: [] }], responses: { '200': { description: Bàn kèm phiên đang mở } } }
  /sessions:
    get: { x-owner: U1, security: [{ staffCookie: [] }], parameters: [{ name: status, in: query, schema: { enum: [open] } }], responses: { '200': { description: Danh sách Session } } }
    post:
      x-owner: U1
      security: [{ staffCookie: [] }]   # Manager, SuperAdmin
      parameters: [{ $ref: '#/components/parameters/IdempotencyKey' }]
      requestBody: { content: { application/json: { schema: { type: object, required: [tableId], properties: { tableId: { type: string } } } } } }
      responses: { '201': { content: { application/json: { schema: { $ref: '#/components/schemas/Session' } } } } }
  /sessions/{sessionId}/join-codes:
    post:
      x-owner: U1                       # U4 mở cho thiết bị khách (C7)
      security: [{ staffCookie: [] }, { deviceCookie: [] }]
      parameters: [{ $ref: '#/components/parameters/IdempotencyKey' }]
      responses: { '201': { description: '{ joinUrl, expiresAt }; mã ≥128 bit, hết hạn 15 phút' }, '409': { description: SESSION_CLOSED } }
  /join/{code}:
    get: { x-owner: U1, security: [], description: 'Trang "Start ordering"; KHÔNG dùng mã (trình xem trước liên kết an toàn)', responses: { '200': { description: label phiên, tên quán } } }
    post:
      x-owner: U1
      security: []
      description: 'Dùng mã (usedAt IS NULL có điều kiện); đặt cookie guest_device. Gửi lại sau khi thành công: thiết bị được nhận ra qua token và trả lại kết quả cũ'
      parameters: [{ $ref: '#/components/parameters/IdempotencyKey' }]
      responses:
        '200': { description: '{ sessionId, label }' }
        '409': { description: JOIN_CODE_USED hoặc SESSION_CLOSED }
        '410': { description: JOIN_CODE_EXPIRED }
  /menu:
    get:
      x-owner: U1                       # U3 thêm trường món; U4 thêm tham số q
      security: [{ deviceCookie: [] }, { staffCookie: [] }]
      parameters: [{ name: q, in: query, required: false, schema: { type: string } }]
      responses: { '200': { description: '{ categories: [...], dishes: Dish[] } chỉ món đang bán' } }
  /sessions/{sessionId}/cart:
    get: { x-owner: U1, security: [{ deviceCookie: [] }, { staffCookie: [] }], responses: { '200': { content: { application/json: { schema: { $ref: '#/components/schemas/Cart' } } } } } }
  /sessions/{sessionId}/cart/lines:
    post:
      x-owner: U1
      security: [{ deviceCookie: [] }, { staffCookie: [] }]
      parameters: [{ $ref: '#/components/parameters/IdempotencyKey' }]
      requestBody: { content: { application/json: { schema: { type: object, required: [dishId, quantity], properties: { dishId: { type: string }, quantity: { type: integer, minimum: 1, maximum: 20 }, note: { type: string, maxLength: 200 } } } } } }
      responses: { '200': { description: Cart mới }, '409': { description: SESSION_CLOSED, DISH_UNAVAILABLE } }
  /sessions/{sessionId}/cart/lines/{cartLineId}:
    patch: { x-owner: U1, parameters: [{ $ref: '#/components/parameters/IdempotencyKey' }], description: 'Sửa quantity/note; giá trị tới sau cùng được giữ', responses: { '200': { description: Cart mới }, '409': { description: CART_LINE_REMOVED, SESSION_CLOSED } } }
    delete: { x-owner: U4, parameters: [{ $ref: '#/components/parameters/IdempotencyKey' }], responses: { '200': { description: Cart mới }, '409': { description: CART_LINE_REMOVED } } }
  /sessions/{sessionId}/orders:
    post:
      x-owner: U1                       # U5 dùng lại cho đặt hộ (actor là staff)
      security: [{ deviceCookie: [] }, { staffCookie: [] }]
      parameters: [{ $ref: '#/components/parameters/IdempotencyKey' }]
      requestBody: { content: { application/json: { schema: { type: object, required: [cartVersion], properties: { cartVersion: { type: integer } } } } } }
      responses:
        '201': { description: '{ orderId, items: OrderItemView[] }; gửi lại cùng khóa trả cùng kết quả (NFR4)' }
        '409': { description: CART_CHANGED, DISH_UNAVAILABLE, SESSION_CLOSED }
  /sessions/{sessionId}/history:
    get: { x-owner: U1, responses: { '200': { description: '{ items: OrderItemView[], subtotal: Money } — subtotal không tính Cancelled' } } }
  /kitchen/board:
    get: { x-owner: U1, security: [{ staffCookie: [] }], responses: { '200': { description: 'Thẻ theo cột trạng thái thấp nhất; cột Served từ 00:00 giờ VN' } } }
  /items/{orderItemId}/advance:
    post:
      x-owner: U1
      security: [{ staffCookie: [] }]
      parameters: [{ $ref: '#/components/parameters/IdempotencyKey' }]
      requestBody: { content: { application/json: { schema: { $ref: '#/components/schemas/ItemCommand' } } } }
      responses: { '200': { description: OrderItemView }, '409': { description: STATUS_CONFLICT } }
  /items/{orderItemId}/cancel:
    post:
      x-owner: U1                       # cancelItem: chỉ món New; khách của phiên, Waiter, Manager
      security: [{ deviceCookie: [] }, { staffCookie: [] }]
      parameters: [{ $ref: '#/components/parameters/IdempotencyKey' }]
      requestBody: { content: { application/json: { schema: { $ref: '#/components/schemas/ItemCommand' } } } }
      responses: { '200': { description: OrderItemView (Cancelled) }, '409': { description: STATUS_CONFLICT, SESSION_CLOSED } }
  /sessions/{sessionId}/checkout-preview:
    get: { x-owner: U1, security: [{ staffCookie: [] }], responses: { '200': { description: '{ items: OrderItemView[], total: Money, fingerprint: string }' } } }
  /sessions/{sessionId}/checkout:
    post:
      x-owner: U1                       # U6 thêm decisions
      security: [{ staffCookie: [] }]   # Manager, SuperAdmin
      parameters: [{ $ref: '#/components/parameters/IdempotencyKey' }]
      requestBody:
        content:
          application/json:
            schema:
              type: object
              required: [fingerprint]
              properties:
                fingerprint: { type: string }
                decisions:                        # U6; vắng mặt khi mọi món chưa hủy đã Served
                  type: array
                  items: { type: object, required: [orderItemId, choice], properties: { orderItemId: { type: string }, choice: { enum: [takeAway, cancel, wait] } } }
      responses:
        '200': { description: '{ checkoutId, total, paymentMethod: "Cash at counter" }' }
        '409': { description: ORDER_CHANGED, SESSION_CLOSED }
        '422': { description: CHECKOUT_WAIT }
        '500': { description: CHECKOUT_FAILED }
  /realtime/snapshot:
    get:
      x-owner: U1
      description: Cùng danh sách kênh với /realtime/stream; mọi kênh đọc trong một bước đồng bộ (R-03)
      parameters: [{ name: channels, in: query, required: true, description: 'Danh sách cách nhau bởi dấu phẩy, ví dụ session:01H...,kitchen', schema: { type: string } }]
      responses:
        '200': { content: { application/json: { schema: { $ref: '#/components/schemas/Snapshot' } } } }
        '401': { description: UNAUTHENTICATED }
        '403': { description: 'FORBIDDEN (canSubscribe từ chối một kênh bất kỳ)' }
  /realtime/stream:
    get:
      x-owner: U1
      description: 'text/event-stream; mỗi sự kiện là Envelope của C9, mang channel và seq của kênh đó'
      parameters: [{ name: channels, in: query, required: true, schema: { type: string } }]
      responses:
        '200': { description: text/event-stream (C9) }
        '401': { description: UNAUTHENTICATED }
        '403': { description: FORBIDDEN }
  # ---------- U2 (C2) ----------
  /admin/accounts:
    get: { x-owner: U2, security: [{ staffCookie: [] }], responses: { '200': { description: Tài khoản theo phạm vi quyền } } }
    post: { x-owner: U2, security: [{ staffCookie: [] }], description: 'SuperAdmin tạo Manager; Manager tạo Waiter/Kitchen', responses: { '201': { description: tạo xong }, '409': { description: USERNAME_TAKEN } } }
  /admin/accounts/{staffAccountId}:
    patch: { x-owner: U2, description: 'Đúng một trong role | status | newPassword (U2); có hiệu lực ở yêu cầu kế tiếp', responses: { '200': { description: OK }, '400': { description: VALIDATION_FAILED }, '403': { description: FORBIDDEN }, '404': { description: NOT_FOUND } } }
  /admin/shop:
    put: { x-owner: U2, description: 'U2: JSON thay thế bốn trường name, phone, address, primaryColor', responses: { '200': { description: ShopProfile } } }
  /admin/shop/logo:
    put: { x-owner: U2, description: 'U2: multipart, một phần tên logo; JPEG/PNG/WebP/SVG ≤ 2 MB; thân tối đa 2 MB + 64 KB; lỗi logo là 400 trên fields.logo; không cần Idempotency-Key', responses: { '200': { description: ShopProfile }, '400': { description: VALIDATION_FAILED } } }
    delete: { x-owner: U2, description: 'U2: bỏ logo (idempotent)', responses: { '200': { description: ShopProfile } } }
  /uploads/{file}:
    get: { x-owner: U2, security: [], description: 'U2: file logo, công khai; U3: cả ảnh món (tiền tố dish-, không bao giờ SVG); tên khớp UPLOAD_PREFIXES và UPLOAD_EXTENSIONS', responses: { '200': { description: file }, '404': { description: NOT_FOUND } } }
  /admin/tables:
    get: { x-owner: U2, description: 'U2: bàn chưa lưu trữ kèm openSessionCount cho M7', responses: { '200': { description: AdminTable[] } } }
    post: { x-owner: U2, responses: { '201': { description: bàn mới }, '409': { description: TABLE_NAME_TAKEN } } }
  /admin/tables/{tableId}:
    patch: { x-owner: U2, responses: { '200': { description: OK } } }
    delete: { x-owner: U2, responses: { '200': { description: '{ result: deleted | archived }' }, '409': { description: CONFLICT_IN_USE } } }
  # ---------- U3 (C3) ----------
  /admin/categories: { get: { x-owner: U3 }, post: { x-owner: U3 } }
  /admin/categories/{categoryId}: { patch: { x-owner: U3 }, delete: { x-owner: U3, responses: { '409': { description: CONFLICT_IN_USE } } } }
  /admin/dishes: { get: { x-owner: U3 }, post: { x-owner: U3, description: 'JSON (không multipart); ảnh tải lên route riêng /image; % giảm do máy chủ tính, trường discountPct của máy khách bị bỏ qua' } }
  /admin/dishes/{dishId}: { patch: { x-owner: U3 }, delete: { x-owner: U3, description: 'everOrdered hoặc còn trong giỏ thì lưu trữ, ngược lại xóa hẳn; trả { result: deleted | archived }' } }
  /admin/dishes/{dishId}/image:
    put: { x-owner: U3, description: 'U3: thân là byte ảnh thô (không multipart), JPEG/PNG/WebP ≤ 5 MB, thân tối đa 5 MB + 64 KB; lỗi ảnh là 400 trên fields.image (kể cả quá lớn); không cần Idempotency-Key; món đã lưu trữ thì 404', responses: { '200': { description: AdminDishView }, '400': { description: VALIDATION_FAILED }, '404': { description: NOT_FOUND } } }
    delete: { x-owner: U3, description: 'U3: bỏ ảnh món (idempotent)', responses: { '200': { description: AdminDishView } } }
  /admin/ingredients: { get: { x-owner: U3 }, post: { x-owner: U3 } }
  /admin/ingredients/{ingredientId}: { patch: { x-owner: U3 }, delete: { x-owner: U3, responses: { '409': { description: CONFLICT_IN_USE } } } }
  /dishes/{dishId}/availability:
    patch: { x-owner: U3, security: [{ staffCookie: [] }], description: 'soldOut (Waiter, Manager); hidden (Manager)', responses: { '200': { description: Dish } } }
  # ---------- U4 (C4) ----------
  /items/{orderItemId}/cancel-requests:
    post:
      x-owner: U4                       # requestCancel: món Cooking/Ready; khách, Waiter, Manager
      security: [{ deviceCookie: [] }, { staffCookie: [] }]
      parameters: [{ $ref: '#/components/parameters/IdempotencyKey' }]
      requestBody: { content: { application/json: { schema: { $ref: '#/components/schemas/ItemCommand' } } } }
      responses: { '201': { description: '{ cancelRequestId }; món có cancelRequested=true. U4: thân ItemCommand có thêm note tùy chọn (≤ 200); 409 thêm CANCEL_ALREADY_REQUESTED' }, '409': { description: STATUS_CONFLICT, SESSION_CLOSED, CANCEL_ALREADY_REQUESTED } }
  /cancel-requests/{cancelRequestId}/withdraw:
    post:
      x-owner: U4                       # U4 (BR21.8): người gửi hoặc nhân viên rút yêu cầu đang chờ; Kitchen không rút
      security: [{ deviceCookie: [] }, { staffCookie: [] }]
      parameters: [{ $ref: '#/components/parameters/IdempotencyKey' }]
      responses: { '200': { description: '{ decision: withdrawn, item: OrderItemView }' }, '409': { description: 'CANCEL_REQUEST_CLOSED (details.decision, details.item)' } }
  # U4 contract additions (optional fields, codes, limits): ErrorCode CANCEL_ALREADY_REQUESTED, CANCEL_REQUEST_CLOSED (409);
  #   CartLine.addedBy { kind, label }; OrderItemView.{cancelRequest, lastCancelDecision, cancelRevision}; Session.pendingCancelRequests (GET /tables);
  #   JoinResult/JoinInfo.deviceLabel; cancel.decided.decision += withdrawn; BODY_LIMITS 8 KB for cart lines, orders, cancel-requests, withdraw.
  # ---------- U5 (C5) ----------
  /items/{orderItemId}/revert:
    post: { x-owner: U5, security: [{ staffCookie: [] }], parameters: [{ $ref: '#/components/parameters/IdempotencyKey' }], requestBody: { content: { application/json: { schema: { $ref: '#/components/schemas/ItemCommand' } } } }, responses: { '200': { description: OrderItemView }, '400': { description: 'VALIDATION_FAILED (món New: Nothing to go back to)' }, '409': { description: STATUS_CONFLICT }, '403': { description: 'FORBIDDEN (Waiter ngoài Served → Ready)' } } }
  /items/{orderItemId}/remake:
    post: { x-owner: U5, security: [{ staffCookie: [] }], parameters: [{ $ref: '#/components/parameters/IdempotencyKey' }], requestBody: { content: { application/json: { schema: { $ref: '#/components/schemas/ItemCommand' } } } }, responses: { '200': { description: OrderItemView }, '409': { description: STATUS_CONFLICT } } }
  /cancel-requests/{cancelRequestId}/decision:
    post:
      x-owner: U5                       # decideCancel: chỉ Kitchen
      security: [{ staffCookie: [] }]
      parameters: [{ $ref: '#/components/parameters/IdempotencyKey' }]
      requestBody: { content: { application/json: { schema: { type: object, required: [decision, version], properties: { decision: { enum: [approved, rejected] }, version: { type: integer } } } } } }
      responses: { '200': { description: '{ decision: approved | rejected | expired, item: OrderItemView }' }, '409': { description: 'CANCEL_REQUEST_CLOSED (details.decision, details.item)' } }
  /waiter/ready:   # U5: không dùng (W1 lấy readyItems từ kênh staff); giữ lại để không đổi hợp đồng đã duyệt
    get: { x-owner: U5, security: [{ staffCookie: [] }], responses: { '200': { description: Món Ready chờ phục vụ } } }
  # ---------- U7 (C7) ----------
  /recommendations/most-ordered:
    get: { x-owner: U7, responses: { '200': { description: '{ dishIds: string[] } tối đa 5' } } }
  /sessions/{sessionId}/recommendations/together:
    get: { x-owner: U7, responses: { '200': { description: '{ dishIds: string[], source: history | bestPick } tối đa 3' } } }
  # ---------- U8 (C8) ----------
  /sessions/{sessionId}/assistant:
    post:
      x-owner: U8
      x-client-timeout-seconds: 35      # R-01: ngoại lệ, không tự gửi lại
      x-client-retry: false
      security: [{ deviceCookie: [] }]
      requestBody: { content: { application/json: { schema: { type: object, required: [question], properties: { question: { type: string, maxLength: 500 } } } } } }
      responses:
        '200': { description: '{ text: string, suggestions?: { dishId, quantity, reason }[] } — chỉ món đang bán' }
        '429': { description: RATE_LIMITED }
        '502': { description: ASSISTANT_UNAVAILABLE }
  /admin/dishes/ai-fill:
    post: { x-owner: U8, x-client-timeout-seconds: 35, x-client-retry: false, security: [{ staffCookie: [] }], description: 'Manager; trả gợi ý trường, không lưu món', responses: { '200': { description: '{ description, ingredientIds, categoryId, kcal } kèm cờ aiSuggested' }, '502': { description: ASSISTANT_UNAVAILABLE } } }
# ---------- Vai trò được phép theo thao tác (R-04) ----------
# Nguồn: bảng phân quyền trong requirements.md, đã áp dụng ADR-003 (xem Open questions, C12).
# SA = SuperAdmin, M = Manager, W = Waiter, K = Kitchen, G = khách (thiết bị đã vào đúng phiên đang mở).
# Mọi ô không liệt kê là "–": ApiLayer trả 403 FORBIDDEN. Test phân quyền sinh từ bảng này.
x-roles:
  'GET /auth/me': [SA, M, W, K]
  'POST /auth/logout': [SA, M, W, K]
  'GET /tables': [SA, M, W]
  'GET /sessions': [SA, M, W]
  'POST /sessions': [SA, M]
  'POST /sessions/{sessionId}/join-codes': [SA, M, W, G]          # G từ U4 (FR3.6)
  'GET /menu': [SA, M, W, G]
  'GET /sessions/{sessionId}/cart': [SA, M, W, G]
  'POST /sessions/{sessionId}/cart/lines': [SA, M, W, G]
  'PATCH /sessions/{sessionId}/cart/lines/{cartLineId}': [SA, M, W, G]
  'DELETE /sessions/{sessionId}/cart/lines/{cartLineId}': [SA, M, W, G]
  'POST /sessions/{sessionId}/orders': [SA, M, W, G]
  'GET /sessions/{sessionId}/history': [SA, M, W, G]
  'GET /kitchen/board': [SA, M, K]
  'POST /items/{orderItemId}/advance': [W, K]                     # W chỉ Ready → Served; New → Cooking → Ready chỉ K
  'POST /items/{orderItemId}/cancel': [SA, M, W, G]               # chỉ món New
  'POST /items/{orderItemId}/cancel-requests': [SA, M, W, G]      # ADR-003: món Cooking/Ready
  'POST /cancel-requests/{cancelRequestId}/decision': [K]         # ADR-003
  'POST /cancel-requests/{cancelRequestId}/withdraw': [SA, M, W, G]  # U4 (BR21.8): khách chỉ rút yêu cầu của mình
  'POST /items/{orderItemId}/revert': [W, K]                      # W chỉ Served → Ready
  'POST /items/{orderItemId}/remake': [W, K]
  'GET /waiter/ready': [SA, M, W]
  'GET /sessions/{sessionId}/checkout-preview': [SA, M]
  'POST /sessions/{sessionId}/checkout': [SA, M]
  'GET /realtime/snapshot': [SA, M, W, K, G]                      # từng kênh kiểm thêm bằng canSubscribe
  'GET /realtime/stream': [SA, M, W, K, G]
  'GET /admin/accounts': [SA, M]
  'POST /admin/accounts': [SA, M]                                 # M chỉ tạo W/K (kiểm trong StaffAccess)
  'PATCH /admin/accounts/{staffAccountId}': [SA, M]
  'PUT /admin/shop': [SA, M]
  'PUT /admin/shop/logo': [SA, M]                                 # U2
  'DELETE /admin/shop/logo': [SA, M]                              # U2
  'GET /admin/tables': [SA, M]                                    # U2
  'POST /admin/tables': [SA, M]
  'PATCH /admin/tables/{tableId}': [SA, M]
  'DELETE /admin/tables/{tableId}': [SA, M]
  'GET /admin/categories': [SA, M]
  'POST /admin/categories': [SA, M]
  'PATCH /admin/categories/{categoryId}': [SA, M]
  'DELETE /admin/categories/{categoryId}': [SA, M]
  'GET /admin/dishes': [SA, M]
  'POST /admin/dishes': [SA, M]
  'PATCH /admin/dishes/{dishId}': [SA, M]
  'DELETE /admin/dishes/{dishId}': [SA, M]
  'PUT /admin/dishes/{dishId}/image': [SA, M]                     # U3
  'DELETE /admin/dishes/{dishId}/image': [SA, M]                  # U3
  'GET /admin/ingredients': [SA, M]
  'POST /admin/ingredients': [SA, M]
  'PATCH /admin/ingredients/{ingredientId}': [SA, M]
  'DELETE /admin/ingredients/{ingredientId}': [SA, M]
  'PATCH /dishes/{dishId}/availability': [SA, M, W]               # trường hidden chỉ SA, M
  'GET /recommendations/most-ordered': [SA, M, W, G]
  'GET /sessions/{sessionId}/recommendations/together': [SA, M, W, G]
  'POST /sessions/{sessionId}/assistant': [G]
  'POST /admin/dishes/ai-fill': [SA, M]
```

## Idempotency (R-02)

- **Nơi lưu:** bảng kỹ thuật `IdempotencyRecord` do ApiLayer (U1) sở hữu. Bảng này không chứa dữ liệu nghiệp vụ, chỉ chứa:
  - khóa chính `(actorKind, actorId, method, routeTemplate, key)`;
  - `requestHash` là SHA-256 của body chuẩn hóa cùng tham số path;
  - `status` và `responseBody` của lần đầu;
  - `createdAt`.
- **Vào phiên bằng QR, `POST /join/{code}` (R-10):**
  - Thao tác này chưa có người thao tác, nên dùng `actorKind = joinCode` và `actorId` là mã băm của mã QR.
  - Bản ghi lưu thêm `guestDeviceId`.
  - Gửi lại cùng khóa thì máy chủ trả lại kết quả 200 cũ và **cấp lại cookie `guest_device`** cho đúng thiết bị đã vào phiên: tạo token mới, cập nhật `deviceTokenHash` của GuestDevice đó. Bản ghi không lưu token thô.
  - Gửi lại sau khi phiên đã đóng thì trả `SESSION_CLOSED`, không cấp cookie.
- **Phạm vi khóa:** theo người thao tác và thao tác. Cùng một khóa ở hai thao tác khác nhau, hoặc của hai người thao tác khác nhau, là hai khóa độc lập.
- **Cách chạy:**
  1. Với path có `Idempotency-Key`, ApiLayer mở transaction ngoài cùng.
  2. Trong transaction đó, ApiLayer chèn bản ghi khóa, gọi khối nghiệp vụ với cùng `tx`, lưu `status` và `responseBody`, rồi commit.
  3. Sự kiện vẫn chỉ phát sau commit ngoài cùng (ADR-011). SharedCart và Checkout vẫn điều phối phần nghiệp vụ bên trong `tx` đó.
- **Gửi lại cùng khóa, cùng nội dung:** trả đúng `status` và `responseBody` đã lưu, không chạy lại nghiệp vụ. Ví dụ: checkout đã thành công trả lại 200 cũ chứ không trả `SESSION_CLOSED`; lệnh chuyển món trả lại `OrderItemView` cũ chứ không trả `STATUS_CONFLICT`.
- **Cùng khóa, nội dung khác:** 422 `IDEMPOTENCY_KEY_REUSED`, không chạy nghiệp vụ.
- **Hai yêu cầu cùng khóa tới đồng thời:**
  - SQLite chỉ cho một transaction ghi tại một thời điểm, nên yêu cầu thứ hai chờ.
  - Sau đó yêu cầu thứ hai gặp ràng buộc khóa chính, đọc bản ghi đã commit và trả kết quả của yêu cầu đầu.
- **Lần đầu thất bại (R-09):**
  - ApiLayer gọi khối nghiệp vụ bên trong một **savepoint** của transaction ngoài cùng. Sự kiện mà khối đăng ký vào `tx` gắn với savepoint đó.
  - Khi gặp `DomainError` (lỗi 4xx nghiệp vụ), ApiLayer quay về savepoint: bỏ mọi phần ghi dở và sự kiện đã đăng ký. Sau đó ApiLayer lưu bản ghi khóa với status 4xx và commit; transaction này chỉ còn bản ghi khóa.
  - Lần gửi lại nhận đúng lỗi 4xx đó.
  - Lỗi 5xx làm rollback cả bản ghi khóa, nên lần gửi lại chạy lại từ đầu.
- **Thời gian giữ:** 24 giờ kể từ `createdAt`. Bản ghi được xóa khi tiến trình khởi động và mỗi giờ một lần.
- **Trình duyệt:**
  - Sinh một UUID cho mỗi lần người dùng bấm, và dùng lại UUID đó cho các lần tự gửi lại.
  - Bấm lại sau khi đã báo lỗi thì sinh khóa mới.
- `Order.idempotencyKey` (C11) vẫn giữ làm lớp bảo vệ thứ hai cho riêng việc tạo đơn.

## C9 — Sự kiện SSE (AsyncAPI)

```yaml
asyncapi: 3.0.0
info:
  title: Table Ordering Realtime
  version: "0"
  description: >
    Một luồng SSE mỗi kết nối, đăng ký nhiều kênh. Mỗi kênh có epoch (ngẫu nhiên, đổi khi tiến trình khởi động)
    và seq tăng dần riêng cho từng kênh. Client: mở luồng với danh sách kênh và đệm → GET /api/realtime/snapshot với
    cùng danh sách kênh (một lần gọi, Snapshot ở C1) → với mỗi kênh, bỏ sự kiện đệm có seq ≤ seq của kênh đó trong ảnh chụp
    → áp dụng phần còn lại. Epoch khác thì tải lại toàn bộ. Dự phòng: chỉ áp dụng khi version món/giỏ lớn hơn bản đang giữ.
    Server gửi comment ":hb" mỗi 15 giây để giữ kết nối qua Cloudflare tunnel (NFR16 S4).
channels:
  session:
    address: 'session:{sessionId}'
    description: Thiết bị thuộc phiên và nhân viên có quyền xem phiên
    messages: [sessionClosed, cartChanged, orderPlaced, itemChanged, cancelRequested, cancelDecided, dishAvailabilityChanged]
  kitchen:
    address: kitchen
    description: Kitchen, Manager, SuperAdmin
    messages: [orderPlaced, itemChanged, cancelRequested, cancelDecided, sessionClosed]
  staff:
    address: staff
    description: Manager, SuperAdmin, Waiter
    messages: [sessionOpened, sessionClosed, orderPlaced, itemChanged, cancelRequested, cancelDecided, dishAvailabilityChanged]
components:
  schemas:
    Envelope:
      type: object
      required: [epoch, seq, channel, type, at, data]
      properties:
        epoch: { type: string }
        seq: { type: integer }
        channel: { type: string }
        type: { type: string }
        at: { type: string, format: date-time }
        data: { type: object }
  messages:
    sessionOpened:
      name: session.opened
      x-owner: U1
      payload: { sessionId: string, tableId: string, label: string }
    sessionClosed:
      name: session.closed
      x-owner: U1
      description: Thiết bị của phiên chuyển sang C6
      payload: { sessionId: string, reason: checkout }
    cartChanged:
      name: cart.changed
      x-owner: U1
      payload: { sessionId: string, cart: Cart }
    orderPlaced:
      name: order.placed
      x-owner: U1
      payload: { sessionId: string, orderId: string, items: "OrderItemView[]" }
    itemChanged:
      name: item.changed
      x-owner: U1
      description: Mọi đổi trạng thái, Remake (U5), Take away (U6), hủy (status Cancelled)
      payload: { item: OrderItemView }
    cancelRequested:
      name: cancel.requested
      x-owner: U4
      payload: { cancelRequestId: string, item: OrderItemView }
    cancelDecided:
      name: cancel.decided
      x-owner: U5
      payload: { cancelRequestId: string, decision: "approved | rejected | expired | superseded", item: OrderItemView }
    dishAvailabilityChanged:
      name: dish.availability_changed
      x-owner: U3
      payload: { dishId: string, soldOut: boolean, hidden: boolean }
```

Tên `item.cancelled` ghi trong `unit-of-work.md` U1 được gộp vào `item.changed` với `status: Cancelled`, để client chỉ có một đường cập nhật món. `cancel.requested` và `cancel.decided` giữ như đã ghi.

## C10–C14 — Giao diện giữa các khối trong tiến trình (shared schema)

Mọi hàm ghi nhận `tx?: Tx` (thiếu thì tự mở transaction) và `actor: Actor`. Khối không đọc hay ghi bảng của khối khác. Sự kiện đăng ký vào `tx`, phát sau commit ngoài cùng.

```yaml
shared-schema:
  types:
    Actor: "{ kind: staff | device | system, id, role: SuperAdmin | Manager | Waiter | Kitchen | Guest, sessionId?, displayName? }"
    Tx: "Opaque handle của Drizzle transaction (bun:sqlite), truyền nguyên vẹn"
    DomainError: "{ code: ErrorCode, details?: object } — ApiLayer đổi thành HTTP theo bảng mã lỗi"
  C10_TableSessions:            # owner U1; dùng: SharedCart, Ordering, KitchenWorkflow, Checkout, AiAssistant, Realtime
    assertDeviceInOpenSession: "(deviceToken, sessionId) -> Actor; ném SESSION_CLOSED | FORBIDDEN"
    assertSessionOpen: "(tx?, sessionId) -> Session"
    closeSession: "(tx, actor, sessionId) -> void; vô hiệu mọi JoinCode; phát session.closed"
    canSubscribe: "(actor, channel) -> boolean"
  C10_StaffAccess:              # owner U1; chỉ ApiLayer và DemoSetup gọi
    authenticate: "(cookie) -> Actor; ném UNAUTHENTICATED | SESSION_EXPIRED"
    policyAllows: "(role, operationId) -> boolean"
  C11_Ordering:                 # owner U1; gọi bởi SharedCart (U1), Checkout (U1/U6), Recommendations (U7)
    createOrder: "(tx, actor, { sessionId, idempotencyKey, lines }) -> Order; chốt giá; gọi registerItems và markEverOrdered trong cùng tx"
    listSessionItems: "(tx?, sessionId) -> OrderItemView[]"
    orderedQuantities: "(sinceUtc) -> { dishId, quantity }[]; U7; không tính Cancelled"
    coOccurrence: "(dishIds, sinceUtc) -> { dishId, count }[]; U7"
  C11_KitchenWorkflow_core:     # owner U1
    registerItems: "(tx, items) -> void"
    getItems: "(tx?, orderItemIds) -> ItemProgress[]"
    advance: "(tx?, actor, orderItemId, { expectedStatus, version }) -> ItemProgress"
  C12_KitchenWorkflow_cancel:   # chữ ký owner U1 (packages/contracts); thân theo từng hàm
    cancelItem: "(tx?, actor, orderItemId, { expectedStatus, version }) -> ItemProgress; thân U1; chỉ món New"
    requestCancel: "(tx?, actor, orderItemId, { expectedStatus, version }) -> CancelRequest; thân U4; Cooking/Ready; tối đa 1 yêu cầu đang chờ"
    decideCancel: "(tx?, actor, cancelRequestId, { decision, version }) -> { decision, item }; thân U5; chỉ Kitchen; có thể expired"
  C13_MenuCatalog:              # owner U3 (U1 tạo bản tối thiểu)
    getSellable: "(tx?, dishIds) -> { dishId, name, sellingPrice }[]; ném DISH_UNAVAILABLE"
    listOnSale: "() -> Dish[]; dùng bởi U1 (C1, C3), U7, tool U8"
    listCategories: "() -> Category[]; tool U8"
    listIngredients: "() -> Ingredient[]; tool U8"
    setAvailability: "(tx?, actor, dishId, { soldOut?, hidden? }) -> Dish; U5 W1 gọi; phát dish.availability_changed"
    markEverOrdered: "(tx, dishIds) -> void; chỉ Ordering gọi"
  C14_KitchenWorkflow_checkout: # owner U5 (cần quy tắc lùi, Remake, duyệt hủy)
    checkoutView: "(tx, sessionId) -> { items: ItemProgress[], pendingCancelRequests: CancelRequest[] }"
    applyCheckoutDecisions: "(tx, actor, sessionId, { orderItemId, choice: takeAway | cancel }[]) -> void; cancel bỏ qua duyệt; mọi CancelRequest đang chờ của phiên đóng superseded; phát item.changed, cancel.decided"
```

Ghi chú C14: U1 có bản tối thiểu (`checkoutView` không có `pendingCancelRequests`, không có `applyCheckoutDecisions`) đủ cho checkout khi mọi món chưa hủy đã Served. U5 sở hữu bản đầy đủ; U6 là bên dùng. Lựa chọn `wait` không bao giờ tới C14: Checkout (U6) kiểm `decisions` trước, có một `wait` thì trả 422 `CHECKOUT_WAIT` và không mở thay đổi nào (R-06).

## C15 — Hợp đồng ra nhà cung cấp AI

```yaml
external-ai-contract:
  owner: U8
  framework: Google ADK (agent menuAdvisor, agent dishFill)
  providers:
    - name: DeepSeek API
      order: 1
      timeout_seconds: 15
      key_env: DEEPSEEK_API_KEY
    - name: Google AI Studio API
      order: 2
      timeout_seconds: 15
      key_env: GOOGLE_AI_STUDIO_API_KEY
  failover: lỗi mạng, 5xx, 429 hoặc quá thời hạn của nhà cung cấp 1 → gọi nhà cung cấp 2; cả hai lỗi → ASSISTANT_UNAVAILABLE
  retry: không gửi lại cùng nhà cung cấp
  output_schema:            # kiểm ở server; sai cấu trúc thì chỉ trả text
    text: string
    suggestions: [{ dishId: string, quantity: integer 1..20, reason: string }]
  data_sent: chỉ menu đang bán (mô tả cắt 200 ký tự), nguyên liệu, câu hỏi; không gửi dữ liệu phiên hay khách khác
  secrets: khóa chỉ đọc từ .env; không trả về trình duyệt, không ghi log (NFR7)
  rate_limit: 20 câu hỏi mỗi phiên mỗi 10 phút (AiChatQuota)
```

## Quy tắc sở hữu hợp đồng

- Unit ở cột Owner là người duy nhất sửa schema của hợp đồng đó trong `packages/contracts`.
- Unit khác cần thêm trường thì thêm trường **tùy chọn**, và ghi `x-owner` của mình ở đúng trường hoặc path. Ví dụ: U3 thêm trường món, U6 thêm `decisions`.
- **Thay đổi phá vỡ** (đổi tên, xóa trường, đổi nghĩa mã lỗi, đổi tên sự kiện) chỉ làm khi mọi Unit dùng hợp đồng đó cùng sửa trong một commit, và lệnh kiểm tra local xanh. Riêng sự kiện SSE thì không làm thay đổi phá vỡ (Q3).
- Bên nhận bỏ qua trường lạ, và client bỏ qua loại sự kiện lạ.
- Chữ ký của C12 thuộc U1. U4 và U5 chỉ viết thân hàm mình sở hữu, không đổi chữ ký.
- Mỗi hợp đồng HTTP có test ở server: một test đúng, ít nhất hai test lỗi theo bảng mã lỗi. Bảng phân quyền có test cho mọi ô "–" (NFR6, NFR15).

## Open questions

| Contract | Question | Blocks |
|---|---|---|
| C9 | Chu kỳ heartbeat 15 giây có giữ kết nối qua Cloudflare tunnel không, cần spike S4 xác nhận (NFR16) | U1 |
| C15 | ADK trên Bun có gọi được DeepSeek qua lớp model tương thích OpenAI không, cần spike S2, S3 xác nhận; nếu không thì U8 gọi trực tiếp HTTP và bỏ ADK cho riêng nhà cung cấp đó | U8 |
| C12 | `requirements.md` (FR4.9, FR7.5, dòng "Hủy món đang Cooking hoặc Ready" của bảng phân quyền) và `stories.md` (AC3.4.4, AC3.4.5, AC5.2.3) chưa sửa theo ADR-003. Sửa ngay đầu Functional Design, trước khi thiết kế U4 và U5. Cho tới khi sửa xong, `x-roles` ở C1–C8 là chuẩn cho test phân quyền (R-07) | U4, U5 |
