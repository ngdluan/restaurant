# Entities — U8 `u8-ai-assistant`

U8 thêm khối AiAssistant: **không có bảng, không thêm cột, không migration**. Mọi dữ liệu là tạm trong tiến trình (bộ đếm hạn mức, khóa đang chờ) hoặc suy từ dữ liệu có sẵn của MenuCatalog (U3) và TableSessions (U1, U4). Cột `dish.embedding` (FR12.3) vẫn để trống: U8 dùng cả menu trong ngữ cảnh, không tìm kiếm vector. Chủ sở hữu theo `components.md`: AiAssistant không sở hữu bảng nào; nó chỉ đọc.

```yaml
entities:
  - name: AiAssistant
    owner: AiAssistant
    description: Khối điều phối không lưu gì; mỗi lần gọi dựng ngữ cảnh từ menu hiện tại, chạy chuỗi nhà cung cấp, kiểm kết quả rồi trả lời. Giữ trạng thái tạm trong tiến trình cho hạn mức và khóa đang chờ.
    attributes: []
  - name: AssistantRequest (giá trị)
    owner: AiAssistant
    description: Đầu vào đã chuẩn hóa của một câu hỏi khách.
    attributes:
      - { name: question, type: string, required: true, constraints: "1–500 ký tự sau cắt; không ký tự điều khiển (BR30.2)" }
      - { name: sessionId, type: id, required: true, constraints: "chỉ dùng cho hạn mức và khóa; không gửi cho mô hình (BR31.1)" }
  - name: MenuContext (giá trị)
    owner: AiAssistant
    description: Ảnh chụp menu đang bán gửi cho mô hình, dựng từ `menuCatalog.listOnSale` lọc `soldOut = false` (BR31.1).
    attributes:
      - { name: dishes, type: "{ dishId, name, category, price, description, ingredients[], kcal|null }[]", required: true, constraints: "description ≤ 200 ký tự; price là VND nguyên; tối đa khoảng 200 món (NFR8)" }
      - { name: sizeChars, type: integer, required: true, constraints: "≤ MENU_CONTEXT_MAX_CHARS = 120000, nếu không thì lỗi rõ ràng (BR31.2)" }
  - name: LlmProvider (cổng)
    owner: AiAssistant
    description: Hợp đồng nhà cung cấp mô hình; adapter DeepSeek và Google nằm ở apps/server, nhà cung cấp giả nằm ở test (BR32.3).
    attributes:
      - { name: id, type: enum, required: true, allowed: [deepseek, google, fake], constraints: "tên nội bộ, chỉ vào nhật ký" }
      - { name: generate, type: "(prompt, signal) -> Promise<string>", required: true, constraints: "văn bản thô; hủy được bằng AbortSignal; không ném thông tin nhạy cảm" }
  - name: AssistantAnswer
    owner: AiAssistant
    description: Phản hồi 200 của route trợ lý sau khi kiểm (BR33).
    attributes:
      - { name: text, type: string, required: true, constraints: "≤ 1000 ký tự, văn bản thuần (BR33.3)" }
      - { name: suggestions, type: "{ dishId, quantity, reason }[]", required: false, constraints: "≤ 5; dishId có trong menu đang bán, không Sold out; quantity 1–10; reason ≤ 200 ký tự; không trùng dishId (BR33.2)" }
  - name: RateWindow (tạm)
    owner: AiAssistant
    description: Mốc thời gian các câu hỏi gần đây theo khóa; trong bộ nhớ, mất khi khởi động lại.
    attributes:
      - { name: key, type: string, required: true, constraints: "`assistant:<sessionId>` hoặc `aifill:<accountId>`" }
      - { name: stamps, type: "integer[] (ms UTC)", required: true, constraints: "tối đa 20 phần tử; bỏ mốc cũ hơn 10 phút (BR30.3, BR35.4)" }
  - name: DishFillSuggestion
    owner: AiAssistant
    description: Gợi ý trường cho form món (FR14), không lưu (BR35).
    attributes:
      - { name: description, type: string, required: true, constraints: "≤ 500 ký tự" }
      - { name: categoryId, type: id, required: true, nullable: true, constraints: "phải là nhóm chưa lưu trữ, nếu không thì null" }
      - { name: ingredientIds, type: "id[]", required: true, constraints: "chỉ id có thật, không trùng, ≤ 12" }
      - { name: kcal, type: integer, required: true, nullable: true, constraints: "0–5000 hoặc null" }
      - { name: newIngredientNames, type: "string[]", required: true, constraints: "≤ 5 tên, mỗi tên ≤ 40 ký tự; chưa tạo" }
      - { name: aiSuggested, type: boolean, required: true, constraints: "luôn true" }
  - name: Dish (đọc)
    owner: MenuCatalog
    description: Qua `listOnSale` và, cho "Fill with AI", `listAdminCategories` và danh sách nguyên liệu (U3). U8 chỉ đọc.
    attributes:
      - { name: soldOut, type: boolean, required: true, constraints: "món Sold out không vào ngữ cảnh và bị loại khỏi gợi ý (BR31.1, BR33.2)" }
  - name: GuestDevice (đọc)
    owner: TableSessions
    description: ApiLayer đã xác thực thiết bị và kiểm sessionId; AiAssistant chỉ nhận `sessionId` đã hợp lệ (components.md: "kiểm thiết bị và phiên trước khi trả lời").
    attributes: []
```

## Kiểu hợp đồng U8 thêm (`packages/contracts/src/schemas.ts`)

| Kiểu | Hình dạng | Dùng ở |
|---|---|---|
| `AssistantAskBody` | `{ question: string (1–500) }` | `POST /sessions/{sessionId}/assistant` |
| `AssistantAnswer` | `{ text: string, suggestions?: { dishId, quantity: 1–10, reason }[] }` | phản hồi 200 của route trên (khớp C8) |
| `AiFillBody` | `{ name: string (1–80) }` | `POST /admin/dishes/ai-fill` |
| `AiFillResult` | `{ description, ingredientIds[], categoryId \| null, kcal \| null, newIngredientNames[], aiSuggested: true }` | phản hồi 200 của route ai-fill |

Mã lỗi `RATE_LIMITED` (429) và `ASSISTANT_UNAVAILABLE` (502) đã có trong `packages/contracts/src/errors.ts`; không thêm mã lỗi hay sự kiện SSE. Hai dòng `x-roles` đã có trong `roles.ts`.

## Trạng thái chỉ có ở máy khách (không lưu)

| Trạng thái | Nơi | Nghĩa |
|---|---|---|
| `messages` | `AssistantPanel` (C5) | danh sách `{ role, text, suggestions?, added? }` trong bộ nhớ, mất khi tải lại |
| `pending` | `AssistantPanel` | đang chờ câu trả lời: hiện "Thinking...", tắt Send |
| `voice` | `VoiceButton` | `unsupported`, `idle`, `listening` |
| `aiFilled` | form M5 | tập tên ô đang mang nhãn "AI suggested" |

## Hàm liên khối

| Hàm | Chủ | Ghi chú |
|---|---|---|
| `menuCatalog.listOnSale` | MenuCatalog | ngữ cảnh menu và kiểm lại gợi ý |
| `menuCatalog.listAdminCategories`, đọc nguyên liệu (U3) | MenuCatalog | ngữ cảnh "Fill with AI" |
| `AiAssistant.ask(db, sessionId, question)` | AiAssistant | mới (U8) |
| `AiAssistant.fillDish(db, accountId, name)` | AiAssistant | mới (U8, Could) |

AiAssistant **không** gọi `sharedCart`, `ordering`, `kitchenWorkflow`, `checkout` hay hàm ghi nào.

## Sơ đồ

```mermaid
flowchart LR
  C5[C5 Trợ lý] -->|POST assistant| A[AiAssistant]
  M5[M5 Form món] -->|POST ai-fill| A
  A -->|listOnSale, nhóm, nguyên liệu| M[MenuCatalog]
  A -->|chuỗi nhà cung cấp, 15s + 15s| P1[DeepSeek]
  A -.dự phòng.-> P2[Google AI Studio]
  C5 -->|Confirm and add| S[SharedCart: POST cart/lines có sẵn]
```

Văn bản thay thế: C5 và M5 gọi AiAssistant; AiAssistant đọc menu từ MenuCatalog và gọi DeepSeek, nếu lỗi thì Google AI Studio. Giỏ chỉ đổi khi khách bấm Confirm & add, qua route thêm món có sẵn của SharedCart.

## Migration của U8

Không có.
