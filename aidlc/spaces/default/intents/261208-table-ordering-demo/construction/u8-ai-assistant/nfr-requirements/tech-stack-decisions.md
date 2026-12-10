# Quyết định công nghệ — U8 `u8-ai-assistant`

Nguồn: stack đã chọn từ đầu (Bun, Elysia, TanStack Start, Drizzle, SQLite, TypeBox, Biome); ADR-007 (Google ADK); NFR7, NFR9–NFR13, NFR15, NFR16 trong `requirements.md`; `spikes/RESULTS.md` (S2, S3); `spikes/s3-adk-fallback/fallback.ts`; `functional-spec.md` và `rules.md` của U8.

U8 là Unit **đầu tiên thêm thư viện và dịch vụ ngoài**. Thư viện duy nhất thêm: `@google/adk` ở `apps/server` (phiên bản ghim `2.5.0`, đúng bản đã nạp được trên Bun ở spike). Không thêm thư viện cho web.

## Điều kiện kỹ thuật chưa kiểm chứng (S2, S3)

Hai spike mới chỉ **nạp được và dựng được đối tượng** trên Bun 1.4.4; **chưa có lần gọi mô hình thật nào** vì chưa có khóa. Do đó, các quyết định dưới đây giữ ADK sau một cổng thay thế được (`LlmProvider`), và Code Generation của U8 có một bước chặn đầu tiên: người làm chạy S2 và S3 với khóa thật (lệnh trong `spikes/RESULTS.md`), ghi kết quả đạt hoặc không đạt, rồi mới viết adapter. Không đạt thì dùng phương án dự phòng ở hàng cuối bảng, không đổi lõi hay route.

| Việc | Chọn | Lý do |
|---|---|---|
| Khung agent | `@google/adk` 2.5.0, `LlmAgent` tên `menuAdvisor` (và `dishFill`, Could) không có tool ghi; chạy bằng `InMemoryRunner.runEphemeral` (mỗi câu hỏi một lần chạy, không phiên ADK lưu lại) | ADR-007; đã nạp được trên Bun (S2); `runEphemeral` không giữ trạng thái giữa các khách (BR31.4) |
| Cổng nhà cung cấp | Giao diện `LlmProvider { id; generate(prompt, signal): Promise<string> }` trong lõi; adapter ở `apps/server/src/ai/` | Test dùng `FakeProvider`, không bao giờ gọi dịch vụ thật; thay ADK bằng HTTP trực tiếp nếu S2/S3 không đạt mà không đổi nghiệp vụ |
| DeepSeek | Lớp con `BaseLlm` gọi `POST https://api.deepseek.com/chat/completions` (tương thích OpenAI, không streaming) bằng `fetch` có `signal`, mô hình từ `DEEPSEEK_MODEL` (mặc định `deepseek-chat`, tên dùng ở spike S3) | Đã viết và nạp được ở spike S3; không cần SDK thứ hai |
| Google AI Studio | Lớp `Gemini` của ADK với `apiKey` truyền tường minh, mô hình từ `GOOGLE_MODEL` (mặc định `gemini-2.5-flash`, tên dùng ở spike) | Truyền khóa tường minh để không phụ thuộc biến môi trường mặc định của ADK; không để thư viện tự đọc `.env` |
| Chuỗi dự phòng và hạn giờ | Mã của ta: vòng lặp qua `providers`, `AbortSignal.timeout(15 s)` kết hợp hạn tổng 30 s bằng `AbortSignal.any`; bọc `generate` bằng `Promise.race` với tín hiệu hủy | Điều khiển hạn giờ chính xác (FR13.2, NFR12.4); không chắc ADK hủy được yêu cầu Gemini đang bay, nên `race` bảo đảm trần thời gian dù yêu cầu nền có thể chạy nốt (bị chặn bởi đồng thời tối đa 4) |
| `RoutedLlm` của ADK | **Không dùng** cho chuỗi chính (spike S3 dùng để chứng minh khả năng) | Bộ định tuyến không cho kiểm soát hạn 15 giây từng bên và hạn tổng; chuỗi của ta kiểm thử được bằng thời gian ảo |
| Đầu ra có cấu trúc | Yêu cầu mô hình trả JSON `{text, suggestions[]}` bằng chỉ dẫn; phân tích bằng `JSON.parse` sau khi bỏ hàng rào mã, kiểm bằng TypeBox `Value.Check` | Không phụ thuộc chế độ JSON riêng của từng nhà cung cấp; sai cấu trúc suy giảm êm (BR33.1) |
| Hạn mức | Lớp mới `SlidingWindowLimiter` (20 mốc trong 10 phút, theo khóa) trong lõi, dùng `Clock` tiêm vào; không dùng lại `RateLimiter` một phút của U4 | Cửa sổ trượt 10 phút khác cửa sổ cố định một phút; cùng khuôn `Clock` giả để test |
| Đồng thời | Một `Set<sessionId>` và một bộ đếm trong lõi | Đơn giản, một tiến trình |
| Cấu hình công khai | `AppConfig.assistant { enabled, deepseekModel, googleModel }` từ `ASSISTANT_ENABLED`, `DEEPSEEK_MODEL`, `GOOGLE_MODEL`, thêm tên vào `scripts/public-env.txt` và `CONFIG_VARS` | Cùng cách `RECOMMENDATIONS_ENABLED` |
| Khóa bí mật | `DEEPSEEK_API_KEY`, `GOOGLE_AI_STUDIO_API_KEY` đọc trong `server.ts` (cạnh chỗ dựng `Logger`) từ `process.env` (Bun nạp `.env`), đưa thẳng vào adapter và vào danh sách giá trị cần lọc của `Logger`; **không** vào `AppConfig` | `AppConfig` có thể bị in hay serialize; `scan-secrets` coi mọi biến ngoài danh sách công khai là bí mật (`project.md`) |
| Route | `defineRoute` với `auth: "any"` rồi `x-roles` chặn (hoặc `staff` cho ai-fill), `handle` bất đồng bộ, đặt ở `apps/server/src/api/ai-routes.ts` theo khuôn `menu-routes.ts`; không `write`, không `Idempotency-Key` | Route đọc dài; `handle` chấp nhận `Promise` (đã có ở `pipeline.ts`); hợp đồng cấm tự gửi lại |
| Thời gian chờ HTTP | Bun `idleTimeout` 60 giây (`IDLE_TIMEOUT_SECONDS`, đã có) lớn hơn trần 35 giây của route | Kết nối đang chờ không bị cắt giữa chừng |
| Máy khách | `fetch` có `AbortController`; `api()` thêm `retry` và `timeoutMs`; không thêm dependency; `AssistantPanel` tải theo yêu cầu qua `React.lazy` | NFR2.42; không SDK AI ở trình duyệt, khóa không bao giờ ở trình duyệt |
| Giọng nói (Could) | Web Speech API của trình duyệt (`SpeechRecognition`/`webkitSpeechRecognition`), phát hiện tính năng | Không thư viện, không gửi âm thanh lên máy chủ (NFR7.12) |
| Nhật ký | `Logger` và `opLog` hiện có | NFR14.30 |
| Phương án dự phòng nếu S2/S3 không đạt | Bỏ `@google/adk`: adapter HTTP trực tiếp cho Gemini (`generativelanguage.googleapis.com`, tiêu đề `x-goog-api-key`) và cho DeepSeek; agent thành hàm dựng lời nhắc; cổng `LlmProvider` giữ nguyên | Rủi ro kỹ thuật của NFR16; ADR-007 ghi lại là ngoại lệ có chủ ý |

## Chưa xác nhận (cần kiểm ở Code Generation, đừng coi là sự thật)

- `@google/adk` 2.5.0 gọi được mô hình thật trên Bun và cách nó hủy yêu cầu; danh sách peer dependency cần lúc chạy (spike cài `--omit=peer`).
- `RoutedLlm` và `BaseLlm` còn ở API hiện tại của ADK (chỉ dùng cho spike).
- Tên mô hình `deepseek-chat`, `gemini-2.5-flash` và cửa sổ ngữ cảnh của chúng còn hiệu lực; ngưỡng 120,000 ký tự dựa trên ước lượng.
- Địa chỉ và dạng thân của hai API (chat completions của DeepSeek; `generateContent` của Gemini).

## Ràng buộc thiết bị, giao diện, tiền và thời gian

| ID | Yêu cầu | Đo |
|---|---|---|
| NFR9.7 | Nút nổi, Send, mic và `Confirm & add` cao ≥ 44 px; khách chưa từng dùng hỏi được và thêm một món gợi ý vào giỏ mà không cần hướng dẫn. | Kiểm tay trên điện thoại; test render |
| NFR10.7 | C5 là hộp thoại có `role="dialog"`, `aria-modal`, nhãn, bẫy tiêu điểm, đóng bằng Esc và trả tiêu điểm về nút nổi; danh sách tin nhắn có `aria-live="polite"`; "Thinking..." có `role="status"`; mọi nút có chữ (không chỉ biểu tượng); đọc được bằng bàn phím và trình đọc màn hình. | Kiểm bàn phím trên C1; test render |
| NFR11.7 | C5 và "Fill with AI" đúng trên Safari iOS 17+ và Chrome Android 13+, bố cục hẹp và rộng (từ 768 px); bàn phím ảo không che ô nhập. | Chạy kịch bản NFR1 trên mỗi loại |
| NFR13.7 | Giá trong thẻ gợi ý dùng `formatMoney()` và số nguyên VND; cửa sổ hạn mức dùng thời điểm UTC của `Clock`; mô hình không bao giờ quyết định giá (giá lấy từ menu). | Xem lại mã; test với `Clock` giả |
| NFR15.3 | Test của U8 gia nhập `bun run verify` và **không bao giờ gọi dịch vụ thật** (không mạng, không khóa): dựng prompt, kiểm kết quả, chuỗi dự phòng và hạn giờ (thời gian ảo), hạn mức và đồng thời, ma trận vai trò, kiểm phiên, bộ ≥ 12 câu tấn công, không lộ khóa, không ghi nội dung, test render C5, mic không hỗ trợ, "Fill with AI". Không có mức phủ tối thiểu theo team.md. | `bun test` trong `verify`; `FakeProvider` là nhà cung cấp duy nhất trong test |
| NFR16.2 | Kết quả S2 và S3 với khóa thật được ghi vào `spikes/RESULTS.md` (đạt hoặc không đạt, kèm phương án dự phòng đã chọn) **trước** khi viết adapter nhà cung cấp ở Code Generation. Việc này là bước chặn đầu tiên của U8 và người làm tự chạy (cần khóa của người làm). | Xem bảng trong `spikes/RESULTS.md` |
