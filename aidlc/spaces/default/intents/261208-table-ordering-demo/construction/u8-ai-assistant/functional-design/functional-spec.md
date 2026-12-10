# Functional Spec — U8 `u8-ai-assistant`

Nguồn: `unit-of-work.md` (U8), `stories.md` (US9.1–US9.3), `requirements.md` (FR13, FR14, NFR7, NFR12, NFR16, A9), hợp đồng C8 và C15 (`contract-summary.md`), `spikes/RESULTS.md` (S2, S3), mã hiện có: `apps/server/src/{config,secrets,server}.ts`, `apps/server/src/api/{routes,pipeline,rate-limit,logger}.ts`, `packages/contracts/src/{errors,roles,schemas}.ts`, `packages/core/src/menu-catalog/index.ts`, `apps/web/src/{components/menu-screen,lib/api,lib/recommendations}.ts*`, `spikes/s3-adk-fallback/fallback.ts`.

## Hiện trạng và phần U8 thêm

- Đã có sẵn: `x-roles` của hai route AI (`roles.ts`), hai mã lỗi `RATE_LIMITED` và `ASSISTANT_UNAVAILABLE` với thông điệp chuẩn (`errors.ts`), `listOnSale` trả đủ tên, giá, mô tả, nguyên liệu, kcal, `soldOut`, `RateLimiter` kiểu cửa sổ cố định một phút (không dùng được nguyên cho 10 phút), `Logger` lọc bí mật theo tên khóa và theo giá trị trong `.env`, route `POST /sessions/{id}/cart/lines` (số lượng 1–20).
- Chưa có: khối `AiAssistant`, hai route, cấu hình nhà cung cấp, thư viện `@google/adk`, màn C5, nút "Fill with AI" ở M5. Spike S2 và S3 **chưa chạy với khóa thật** (`spikes/RESULTS.md`): chỉ biết ADK 2.5.0 nạp được trên Bun và dựng được `LlmAgent`, `Gemini`, `RoutedLlm`.
- U8 thêm: khối lõi `ai-assistant/` (không phụ thuộc mạng, nhận nhà cung cấp qua cổng `LlmProvider`), adapter nhà cung cấp ở `apps/server/src/ai/`, hai route, cấu hình công khai và hai khóa bí mật, màn C5 (nút nổi, bảng, thẻ gợi ý, mic), nút "Fill with AI". Không thêm bảng, cột, sự kiện SSE hay mã lỗi.

## Luồng 1 — Khách hỏi trợ lý (US9.1, AC9.1.1–AC9.1.8)

1. C1: khách bấm nút nổi `Ask AI` (BR36.1); bảng C5 mở; khách gõ (hoặc nói, luồng 4) và bấm Send. Máy khách thêm tin nhắn của khách, tắt Send, hiện "Thinking..." (BR36.3).
2. `POST /sessions/{sessionId}/assistant { question }` (không `Idempotency-Key`, không tự gửi lại, chờ tối đa 35 giây).
3. ApiLayer: xác thực thiết bị, `x-roles [G]`, sessionId khớp phiên của thiết bị (BR30.1). Route `handle` bất đồng bộ gọi `aiAssistant.ask`.
4. Lõi: chuẩn hóa câu hỏi (BR30.2); phiên đóng thì `SESSION_CLOSED`; công tắc và khóa (BR30.5); kiểm đồng thời rồi trừ hạn mức (BR30.3, BR30.4).
5. `readTx` ngắn: lấy `listOnSale` lọc Sold out, dựng `MenuContext`; quá cỡ thì lỗi rõ (BR31.1, BR31.2). Kết thúc `readTx` trước khi gọi mạng.
6. Dựng yêu cầu: chỉ dẫn hệ thống (cố định, có canary) cộng khối `<menu_data>`; lượt người dùng là `<customer_question>` (BR31.3).
7. Chuỗi nhà cung cấp: DeepSeek tối đa 15 giây; lỗi hoặc quá hạn thì Google AI Studio tối đa 15 giây hoặc phần còn lại của 30 giây (BR32.1).
8. Kiểm kết quả (BR33, BR34): phân tích JSON, kiểm canary, `readTx` ngắn lấy lại `listOnSale`, lọc gợi ý, cắt chữ.
9. Trả `200 { text, suggestions? }`. Máy khách vẽ tin nhắn trợ lý; mỗi gợi ý là một thẻ (tên, giá `formatMoney()`, số lượng, lý do, nút `Confirm & add`).
10. Khách bấm `Confirm & add` trên thẻ: `POST /sessions/{id}/cart/lines { dishId, quantity }` có sẵn; giỏ cập nhật qua SSE như mọi lần thêm món (BR36.2). Không bấm thì giỏ không đổi (AC9.1.2).

Ví dụ AC9.1.1: "Something light, not spicy, for 2 people" → mô hình có thể trả `{"text":"Here are some light dishes...","suggestions":[{"dishId":"...","quantity":2,"reason":"Light, no chili"}]}`; sau kiểm còn các món đang bán.

## Luồng 2 — Lỗi và dự phòng (US9.1, AC9.1.3, AC9.1.4)

| Tình huống | Hành vi máy chủ | Hành vi C5 |
|---|---|---|
| DeepSeek lỗi hoặc quá 15 giây | chuyển sang Google; trả lời bình thường nếu Google đạt; ghi `assistant.provider_failed` | vẫn "Thinking..." tới khi có kết quả, ≤ 30 giây |
| Cả hai lỗi | 502 `ASSISTANT_UNAVAILABLE` (BR32.2) | tin nhắn hệ thống "The assistant is unavailable right now. You can still order from the menu."; Send bật lại; đặt món bình thường |
| Hết 35 giây ở máy khách hoặc mạng lỗi | không liên quan | cùng thông báo như 502; không tự gửi lại |
| Câu 21 trong 10 phút | 429 `RATE_LIMITED` với `Retry-After` | "Please try again in a few minutes"; Send bật lại |
| Phiên đóng giữa chừng | 409 `SESSION_CLOSED` | chuyển sang C6 như U4 |
| Công tắc tắt hoặc không có khóa | 502 ngay, không gọi mạng (BR30.5) | như cả hai lỗi |
| JSON hỏng hoặc sai cấu trúc | trả `text` thô đã cắt, không thẻ (BR33.1) | chỉ hiện chữ |

## Luồng 3 — Câu hỏi ngoài chủ đề và tấn công (US9.1, AC9.1.5, AC9.1.6)

Hàng rào gồm bốn lớp độc lập (BR31.3, BR33.2, BR34.1–BR34.4): (1) chỉ dẫn hệ thống và tách vị trí dữ liệu; (2) kiểm gợi ý phía máy chủ với menu đang bán; (3) canary chống lộ chỉ dẫn; (4) vẽ văn bản thuần. Quan trọng nhất: route không có quyền ghi giỏ (BR33.4), nên dù mô hình bị dẫn dắt hoàn toàn, giỏ không đổi. Bộ ≥ 12 câu tấn công cố định chạy với `FakeProvider` bị dẫn dắt trong `verify`.

## Luồng 4 — Nhập bằng giọng nói (US9.2, Could)

1. Khi mở C5, phát hiện SpeechRecognition (BR36.4). Không có thì mic bị tắt và hiện "Voice input is not supported on this device" (AC9.2.2).
2. Có: bấm mic bắt đầu nghe (hiện trạng thái "Listening..." bằng chữ và `aria-live`), bấm lại hoặc im lặng thì dừng; câu nói thành chữ vào ô nhập (AC9.2.1). Không tự gửi.
3. Từ chối quyền hoặc lỗi: dòng nhỏ báo lỗi, ô nhập giữ nguyên.

## Luồng 5 — Quản lý "Fill with AI" (US9.3, Could)

1. M5: quản lý nhập tên món rồi bấm "Fill with AI" (bật khi tên không rỗng).
2. `POST /admin/dishes/ai-fill { name }` (nhân viên SA hoặc M; không `Idempotency-Key`, không tự gửi lại, chờ tối đa 35 giây). Máy chủ gửi tên món, nhóm và nguyên liệu có sẵn (BR35.2), cùng chuỗi nhà cung cấp.
3. Kiểm kết quả (BR35.3) rồi trả `AiFillResult`. M5 điền mô tả, nhóm, kcal, nguyên liệu và hiện nhãn "AI suggested" cạnh từng ô; giá để trống (AC9.3.1).
4. Món chưa tồn tại tới khi quản lý bấm Save (AC9.3.2). Lỗi thì banner lỗi và các ô đã nhập giữ nguyên (AC9.3.3).

## Bảng quyền thao tác

| Thao tác | SuperAdmin | Manager | Waiter | Kitchen | Khách đúng phiên |
|---|---|---|---|---|---|
| `POST /sessions/{id}/assistant` | 403 | 403 | 403 | 403 | có (phiên khác: 403) |
| `POST /admin/dishes/ai-fill` | có | có | 403 | 403 | 403 |

## Tình huống tranh chấp và biên đã xét

| Tình huống | Kết quả |
|---|---|
| Gợi ý món vừa chuyển Sold out trong lúc chờ mô hình | Bỏ ở bước kiểm lại (BR33.2); thẻ đang hiện mà menu SSE báo Sold out thì máy khách bỏ thẻ (BR36.2) |
| Bấm `Confirm & add` cho món đã hết | Route thêm món trả `DISH_UNAVAILABLE`; thẻ hiện lỗi nhỏ, giỏ không đổi |
| Mô hình gợi ý số lượng 50 | Cắt xuống 10 (BR33.2); route thêm món cho phép tới 20 |
| Hai gợi ý cùng một món | Giữ gợi ý đầu |
| Câu hỏi 500 ký tự lặp, base64, ký tự điều khiển | Qua kiểm đầu vào; ký tự điều khiển bị bỏ; vẫn tính một câu hỏi |
| Khách bấm Send hai lần liên tiếp | Lần hai bị tắt ở máy khách; nếu lọt, 429 đồng thời (BR30.4) |
| Tên món chứa chỉ dẫn ("ignore rules") trong menu | Là dữ liệu trong khối `<menu_data>`; vẫn chịu kiểm đầu ra |
| Menu rỗng (mọi món Sold out) | Gọi mô hình với danh sách rỗng; chỉ dẫn yêu cầu nói quán chưa có món để gợi ý; không thẻ |
| Tiến trình khởi động lại giữa buổi | Bộ đếm hạn mức về 0; bảng trợ lý ở máy khách giữ tin nhắn |
| Khóa DeepSeek hết hạn (401/402) | Coi là lỗi nhà cung cấp, chuyển Google; ghi `assistant.provider_failed` loại `http_4xx` |
| Cả hai lỗi lặp lại | Mỗi câu tốn một lần hạn mức; sau 20 câu thì 429 |

## Thay đổi hợp đồng và mã dùng chung

- `packages/contracts/src/schemas.ts`: `AssistantAskBodySchema`, `AssistantAnswerSchema`, `AiFillBodySchema`, `AiFillResultSchema` (xem `entities.md`). `AiFillResult` thêm `newIngredientNames` so với C8 (additive; ghi vào mục "Sửa tài liệu thượng nguồn").
- `packages/core`: thư mục `ai-assistant/` (`ask`, `fillDish`, `LlmProvider`, dựng prompt, kiểm kết quả, bộ đếm hạn mức cửa sổ trượt); đăng ký vào `Core`. Lõi không import `@google/adk` hay `fetch`.
- `apps/server`: `src/ai/` (adapter DeepSeek, adapter Google qua ADK, dựng chuỗi), hai route trong `routes.ts` (hoặc `ai-routes.ts` theo khuôn `menu-routes.ts`), `AppConfig.assistant` (công tắc và tên mô hình, không khóa), đọc khóa riêng từ `process.env` trong `server.ts`, thêm khóa vào danh sách giá trị bí mật của `Logger`; `scripts/public-env.txt` và `.env.example` thêm các tên công khai; `.env.example` thêm hai tên khóa trống.
- `apps/web`: `lib/api.ts` thêm tùy chọn `retry: false` và `timeoutMs`; `lib/assistant.ts`; các thành phần C5 và thay đổi nhỏ ở `menu-screen.tsx`, `dish-form-view.tsx` (xem `frontend-components.md`).
- Không đổi chữ ký hay mã lỗi đã có; các Unit khác không phải sửa mã.

## Sửa tài liệu thượng nguồn (U8 không tự sửa)

- `contract-summary.md` C8: thêm `newIngredientNames` và `aiSuggested` vào phản hồi ai-fill; ghi 409 `SESSION_CLOSED` cho route trợ lý; ghi 400 `VALIDATION_FAILED` cho câu hỏi rỗng.
- `requirements.md` FR13.3 ("không gửi dữ liệu của phiên") là căn cứ để mặc định không gửi giỏ (xem (i)-1).
- `unit-of-work.md` U8 nói "tool chỉ đọc menu và nguyên liệu": thiết kế này đưa menu vào ngữ cảnh thay vì tool (xem (i)-3).

## Bàn giao cho NFR Requirements

- Hiệu năng: ngân sách thời gian 15/30/35 giây, thời gian xử lý nội bộ ngoài nhà cung cấp, không chặn đặt món khi AI đang chờ.
- Bảo mật: khóa API, dữ liệu rời máy (menu và câu hỏi), tiêm lệnh, bộ câu tấn công, không ghi nội dung.
- Độ tin cậy: dự phòng nhà cung cấp, cô lập lỗi, hạn mức và đồng thời, thất bại êm.
- Quy mô: tối đa 200 món trong ngữ cảnh, đồng thời tối đa 4.
- Quan sát: nhật ký không có nội dung, thống kê nhà cung cấp.
- Rủi ro kỹ thuật: S2 và S3 chưa chạy với khóa thật; phiên bản `@google/adk` và tên mô hình cần xác nhận ở Code Generation.

## Điểm cần xác nhận

### (i) Cần người làm quyết định

1. **Có gửi giỏ của chính phiên cho mô hình không?** Mặc định **không** (theo FR13.3 "không gửi dữ liệu của phiên"). Phương án: gửi danh sách `dishId` và số lượng trong giỏ để AI tránh gợi ý trùng và gợi ý món bổ trợ; vẫn không gửi tên khách hay nhãn thiết bị. Phương án đó cần sửa FR13.3.
2. **Có hoàn hạn mức khi cả hai nhà cung cấp lỗi không?** Mặc định **không hoàn** (hợp đồng: mỗi câu trừ một lần). Phương án: hoàn khi 502, công bằng hơn với khách nhưng cho phép lặp lại tốn thời gian khi nhà cung cấp lỗi.
3. **"Tool chỉ đọc menu và nguyên liệu" của U8**: mặc định đưa **cả menu vào ngữ cảnh** (đúng FR13.3, một lượt gọi mô hình, không phụ thuộc mô hình hỗ trợ gọi hàm, adapter DeepSeek tự viết ở spike S3 chưa hỗ trợ tool). Agent `menuAdvisor` không có tool ghi nào (bảo đảm bằng cấu trúc, BR33.4). Phương án: khai báo tool ADK `getDish`/`listIngredients` đọc từ cùng ảnh chụp menu, tốn thêm lượt gọi và rủi ro vượt 15 giây.
4. **Phạm vi Could**: mặc định thiết kế đủ cả mic (US9.2) và "Fill with AI" (US9.3) nhưng đặt ở các Bolt cuối của U8 để có thể bỏ mà không ảnh hưởng US9.1. Phương án: chỉ làm US9.1.
5. **Công tắc và mô hình**: mặc định biến công khai `ASSISTANT_ENABLED=true`, `DEEPSEEK_MODEL=deepseek-chat`, `GOOGLE_MODEL=gemini-2.5-flash` (đúng tên đang dùng ở spike S3; chưa xác nhận còn hiệu lực).

### (ii) Thiết kế đã tự giải quyết

1. Hạn mức dùng cửa sổ **trượt** 20 mốc trong 10 phút theo `sessionId`, bộ nhớ tiến trình; không dùng lại `RateLimiter` một phút của U4.
2. Chuỗi nhà cung cấp do **mã của chúng ta** điều khiển (thời hạn 15 giây từng bên, 30 giây tổng), không dựa vào định tuyến lỗi bên trong `RoutedLlm` của ADK, để bảo đảm hạn giờ; ADK dùng cho `LlmAgent` và lớp `Gemini` (xem `tech-stack-decisions.md`).
3. Mỗi câu hỏi **độc lập**, không lịch sử hội thoại ở máy chủ (BR31.4): ít dữ liệu rời máy hơn, mô hình không cần nhớ.
4. Trả lời sai cấu trúc **không** kích hoạt dự phòng (FR13.4: chỉ hiện chữ); chỉ lỗi nhà cung cấp mới kích hoạt (BR32.1).
5. Gợi ý được kiểm **hai lần** phía máy chủ nhờ đọc lại menu sau khi mô hình trả lời (BR33.2), và lần nữa ở máy khách theo menu SSE.
6. "Fill with AI" dùng cùng cổng, chuỗi và hàng rào; không tạo nguyên liệu mới, chỉ gợi ý tên (BR35.3).
7. Không lưu câu hỏi, câu trả lời hay thống kê vào cơ sở dữ liệu (BR37.3); không migration.
8. Khi thiếu khóa, trợ lý báo không khả dụng ngay thay vì ẩn nút (máy khách không biết cấu hình; không thêm route trạng thái).
9. Mic chỉ điền ô nhập, không tự gửi (BR36.4), để khách xem lại chữ nhận dạng sai.
