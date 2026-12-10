# Frontend Components — U8 `u8-ai-assistant`

Nguồn: `functional-spec.md` và `rules.md` (BR36), mã hiện có `apps/web/src/components/{menu-screen,dish-card,dish-form-view,dish-form-screen}.tsx`, `lib/{api,guest,menu-view,recommendations}.ts`, `@app/ui` (`Banner`, `Button`, `Input`, `Badge`, `Card`). Thêm màn C5 (bảng trợ lý trên C1) và nút "Fill with AI" ở M5. Chuỗi giao diện bằng tiếng Anh (team.md); tiền bằng `formatMoney()`.

## Cây thành phần

```text
MenuScreen (C1, C1w; không có staff prop)           [đổi]
└─ AssistantFab                                       [mới]  nút nổi "Ask AI", góc dưới phải, trên thanh giỏ
    └─ AssistantPanel (C5)                            [mới]  bảng trượt lên (hẹp) / thẻ nổi bên phải (≥ 768 px)
        ├─ MessageList (role="log", aria-live="polite")
        │   ├─ UserMessage / AssistantMessage / SystemMessage
        │   └─ SuggestionCard × ≤ 5                    [mới]  tên, giá, số lượng, lý do, nút `Confirm & add`
        ├─ ThinkingRow                                 [mới]  "Thinking..." khi chờ
        └─ Composer
            ├─ Input (≤ 500 ký tự, bộ đếm ký tự)
            ├─ VoiceButton                             [mới, Could]  mic + dòng "Voice input is not supported on this device"
            └─ Button Send
DishFormView (M5)                                      [đổi, Could]
├─ FillWithAiButton                                    [mới]  "Fill with AI"
└─ AiSuggestedTag × n                                  [mới]  nhãn "AI suggested" cạnh ô được AI điền
lib/assistant.ts                                       [mới]  useAssistant(), askAssistant(), acceptAnswer(), speechSupport()
lib/api.ts                                             [đổi]  ApiOptions thêm retry:false, timeoutMs
```

## Trạng thái và thao tác

| Thành phần | Trạng thái | Thao tác |
|---|---|---|
| `AssistantFab` | `open: boolean` | bấm mở bảng; `aria-expanded`, `aria-controls`; ≥ 44 px (NFR9) |
| `useAssistant(sessionId)` | `messages[]`, `pending`, `error` | `send(text)`: thêm tin của khách, đặt `pending`, gọi `POST /sessions/{id}/assistant` với `retry:false`, `timeoutMs:35000`; kết quả đi qua `acceptAnswer` (TypeBox) trước khi dùng |
| `SuggestionCard` | `adding`, `added`, `error?` | `Confirm & add` gọi `POST /sessions/{id}/cart/lines { dishId, quantity }`; tắt khi `adding` hoặc `added`; tên, giá, Sold out lấy từ `useLiveMenu`, dishId không còn bán thì thẻ bị bỏ |
| `Composer` | `text` | Send tắt khi rỗng, quá 500 ký tự hoặc `pending`; Enter gửi, Shift+Enter xuống dòng |
| `VoiceButton` | `unsupported`, `idle`, `listening` | `speechSupport()` phát hiện một lần; điền kết quả vào ô nhập, không tự gửi |
| `FillWithAiButton` | `loading`, `error?` | bật khi tên món không rỗng; gọi `POST /admin/dishes/ai-fill`; điền ô qua các hàm đặt giá trị của form có sẵn |
| `AiSuggestedTag` | theo ô | hiện cho `description`, `categoryId`, `kcal`, `ingredientIds` khi do AI điền; biến mất khi người dùng sửa ô |

## Hiển thị theo trạng thái

| Trạng thái | C5 |
|---|---|
| Mở lần đầu | lời chào cố định của trợ lý và ba câu mẫu bấm để điền ô nhập (ví dụ "Something light, not spicy, for 2 people") |
| Đang chờ | "Thinking..." có `role="status"`; Send và mic bị tắt; ô nhập giữ chữ |
| Trả lời có thẻ | tin nhắn chữ và các thẻ gợi ý bên dưới; thẻ có nhãn rõ "Confirm & add" (chữ, không chỉ biểu tượng) |
| Trả lời chỉ chữ (JSON hỏng, từ chối, ngoài chủ đề) | chỉ tin nhắn chữ |
| 502 hoặc hết 35 giây hoặc mạng lỗi | SystemMessage "The assistant is unavailable right now. You can still order from the menu." ; Send bật lại |
| 429 | SystemMessage "Please try again in a few minutes"; Send bật lại |
| 409 SESSION_CLOSED | chuyển sang C6 như U4 |
| Trình duyệt không hỗ trợ nhận dạng giọng nói | mic `disabled` và dòng "Voice input is not supported on this device" |

- Nội dung tin nhắn là văn bản thuần trong nút React, `whitespace-pre-wrap`; không `dangerouslySetInnerHTML`, không liên kết (BR33.3).
- Đóng bảng giữ tin nhắn trong phiên trang hiện tại; tải lại trang thì mất (không lưu ở `localStorage`: tránh lưu câu hỏi của khách).
- Giỏ ở C1/C3 cập nhật bằng cơ chế SSE có sẵn; C5 không tự đọc giỏ.
- Mobile: bảng cao tối đa 80% khung nhìn, danh sách tin nhắn cuộn; bàn phím ảo không che ô nhập (`visualViewport` hoặc đặt ô nhập cố định dưới bảng). Chrome Android 13+ và Safari iOS 17+ (NFR11).
- M5: sau khi AI điền, chữ "AI suggested" nằm cạnh nhãn của từng ô, kèm `aria-label`; lỗi hiện `Banner` ở đầu form; ô giá không bao giờ có nhãn này.

## Thay đổi dùng chung

- `lib/api.ts`: `ApiOptions.retry?: boolean` (mặc định true; `false` bỏ lần thử lại khi mạng lỗi) và `timeoutMs?: number` (gắn `AbortSignal.timeout`). Với hai route AI truyền `key: null, retry: false, timeoutMs: 35000`. Hành vi mặc định của mọi route khác không đổi.
- `menu-screen.tsx`: thêm `AssistantFab` khi không có `staff`; không đổi luồng thêm món hay gợi ý U7.
- `dish-form-view.tsx`: thêm nút và các nhãn; không đổi luồng Save.
