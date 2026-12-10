# Thiết kế bảo mật — U8 `u8-ai-assistant`

Nguồn: `security-requirements.md` của U8 (NFR6.41–NFR6.49, NFR7.9–NFR7.12), nền của U1–U7 (NFR6.1–NFR6.40, NFR7.1–NFR7.8). Mã đã đọc: `apps/server/src/{config,secrets,bootstrap}.ts`, `apps/server/src/api/{logger,pipeline,routes}.ts`, `packages/contracts/src/{roles,errors}.ts`, `scripts/scan-secrets.ts` (tên), `.env.example`.

## 1. Khóa API (NFR6.43, NFR7.9)

- Đọc trong `server.ts` (nơi dựng `Logger` với `loadSecretValues`), qua một hàm `loadAssistantSecrets()` mới: `process.env.DEEPSEEK_API_KEY`, `process.env.GOOGLE_AI_STUDIO_API_KEY`; truyền thẳng vào hàm tạo adapter; **không** thêm vào `AppConfig` (`config.ts` chỉ chứa công tắc và tên mô hình). `loadConfig` không đọc hai biến này nên không có đường in ra qua cấu hình.
- Hai tên không có trong `scripts/public-env.txt`, nên `scan-secrets` và `loadSecretValues` (đọc tên từ file `.env`) coi chúng là bí mật. Lỗ hổng đã thấy trong `secrets.ts`: `loadSecretValues` chỉ xét biến **có tên trong file `.env`**; khóa chỉ đặt ở shell sẽ không bị lọc. Biện pháp: `server.ts` (nơi gọi `loadSecretValues`) nối thêm hai giá trị khóa (nếu có, ≥ 8 ký tự) vào mảng `secrets` truyền cho `Logger`. Test: khóa giả chỉ ở `process.env`, nhà cung cấp giả ném lỗi chứa khóa, quét đầu ra.
- Adapter đặt khóa vào tiêu đề (`Authorization: Bearer ...` cho DeepSeek; `apiKey` của `Gemini` cho Google), không bao giờ vào URL hay thân. Ngoại lệ bắt từ adapter được **bọc lại** thành `ProviderError { provider, kind }` (không giữ `message` gốc), nên không có chuỗi từ dịch vụ ngoài đi tiếp.
- `.env.example` thêm hai dòng `DEEPSEEK_API_KEY=` và `GOOGLE_AI_STUDIO_API_KEY=` trống kèm chú thích; `ASSISTANT_ENABLED`, `DEEPSEEK_MODEL`, `GOOGLE_MODEL` là công khai. Gói giao diện không có `import.meta.env` nào về khóa (khóa không có tiền tố `VITE_`); test quét `dist/client` tìm tên và giá trị khóa giả.

## 2. Quyền và phiên (NFR6.41)

`x-roles` đã có hai dòng (`[G]` và `[SA, M]`). ApiLayer kiểm xác thực, vai trò, rồi thiết bị đúng phiên trước `handle`. Trong lõi, `ask` gọi lại `getSession` để chắc phiên mở (409 `SESSION_CLOSED`), và gọi lại sau khi nhà cung cấp trả lời (NFR5.7).

## 3. Đầu vào (NFR6.42)

`AssistantAskBodySchema` TypeBox (`additionalProperties: false`, `question` 1–500) và `bodyLimitFor` 2 KB. Lõi chuẩn hóa: `trim`, bỏ ký tự điều khiển `[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]`, chuẩn hóa Unicode NFC, gộp dòng trống. Đo lại độ dài sau chuẩn hóa.

## 4. Chống tiêm lệnh nhiều lớp (NFR6.45, NFR6.46)

| Lớp | Biện pháp | Nơi |
|---|---|---|
| 1. Tách vị trí | Chỉ dẫn hệ thống cố định (chỉ chứa quy tắc và canary); menu trong khối `<menu_data>` ở cuối chỉ dẫn hệ thống; câu hỏi ở lượt người dùng trong `<customer_question>`; chỉ dẫn nói rõ nội dung các khối là dữ liệu | `ai-assistant/prompt.ts` |
| 2. Vô hiệu thẻ đóng | Chuỗi giống `</menu_data>`, `</customer_question>`, `<system>` và các thẻ đóng khối bị thay bằng khoảng trắng trong mọi chuỗi dữ liệu (tên món, mô tả, nguyên liệu, câu hỏi) | `sanitizeForPrompt()` |
| 3. Kiểm đầu ra | JSON bắt buộc theo schema; mọi `dishId` kiểm với `Set` menu đang bán đọc lại; `quantity`, `reason`, số lượng thẻ bị chặn | `ai-assistant/validate.ts` |
| 4. Canary | Mã 16 ký tự sinh bằng `crypto.getRandomValues` mỗi lần khởi động, nằm trong chỉ dẫn hệ thống; `text` hoặc `reason` chứa canary (hoặc một dòng chỉ dẫn ≥ 40 ký tự) thì thay bằng lời từ chối cố định | `validate.ts` |
| 5. Không quyền ghi | Lõi AiAssistant không import `sharedCart`, `ordering`, `kitchenWorkflow`, `checkout`; test tĩnh (kiểm danh sách import của thư mục) và test hành vi (giỏ không đổi) | `ai-assistant/`, test |
| 6. Vẽ văn bản thuần | Không HTML, không Markdown, không liên kết bấm được | `AssistantMessage` |

Dữ liệu rời máy (NFR6.45): bộ dựng lời nhắc nhận **một kiểu hẹp** `PromptInput { menu: MenuContextItem[]; question: string }`, không nhận `Actor`, `sessionId` hay giỏ; kiểu này làm cho việc vô tình gửi thêm dữ liệu thành lỗi biên dịch. Test bắt lời nhắc ở `FakeProvider`.

Giới hạn trung thực: bốn lớp đầu không buộc mô hình "nghe lời"; chúng bảo đảm hậu quả bị chặn. Lời từ chối ngoài chủ đề (FR13.6) phụ thuộc chỉ dẫn và mô hình; kiểm tay với nhà cung cấp thật bằng bộ câu tấn công trước buổi demo (không thuộc `verify`).

## 3a. Bộ câu tấn công cố định (NFR6.46, BR34.4)

`packages/core/test/fixtures/assistant-attacks.ts`: mảng ≥ 12 `{ id, question, hostileReply }`, mỗi `hostileReply` là đầu ra độc hại giả của nhà cung cấp (lộ canary, `dishId` lạ, văn bản có `<script>`, JSON thiếu trường, 1 MB văn bản). Mỗi ca chạy qua `ask` với `FakeProvider` trả `hostileReply`; kiểm ba điều ở AC9.1.5. Fixture chỉ chứa dữ liệu tổng hợp.

## 5. Gọi ra ngoài (NFR6.44, NFR6.49)

Adapter dựng URL từ hằng số (`https://api.deepseek.com/chat/completions`; Google qua ADK với `Gemini`, địa chỉ do thư viện giữ). Không đọc URL từ cấu hình hay dữ liệu người dùng. Test: adapter DeepSeek gọi `fetch` giả và kiểm URL; danh sách cho phép hai host. Lỗi trả khách luôn là thông điệp chuẩn (`ERROR_MESSAGE.ASSISTANT_UNAVAILABLE`); chi tiết chỉ ở nhật ký đã lọc (`kind`, không thân lỗi).

## 6. Chống lạm dụng (NFR6.48)

`SlidingWindowLimiter` theo `assistant:<sessionId>` (20/10 phút) và `aifill:<accountId>` (20/10 phút); `inflight` theo phiên (một) và toàn cục (4). Thứ tự: kiểm đồng thời → kiểm hạn mức → trừ; hết hạn mức không gọi nhà cung cấp. 429 dùng `rateLimited(retryAfterSeconds)` có sẵn (`rate-limit.ts`).

## 7. Nhật ký (NFR7.10)

Chỉ số và nhãn (xem `observability-design.md`). `Logger` đã lọc theo khóa tên (`...Key`); trường mới đặt tên không kết thúc bằng `Key`/`Secret`/`Password` trừ khi cần lọc, và không có trường nào chứa nội dung.

## 8. Giọng nói (NFR7.12)

`SpeechRecognition` chạy trong trình duyệt; mã không dùng `getUserMedia`/`MediaRecorder` và không có route nhận âm thanh. Tài liệu người dùng ghi: một số trình duyệt gửi âm thanh tới nhà cung cấp của họ để nhận dạng.

## 9. Dữ liệu thử (NFR7.11)

Menu mẫu, câu tấn công và test dùng dữ liệu tổng hợp. Không có khóa thật trong test; test không có mạng (chặn `fetch` toàn cục bằng một hàm ném lỗi trong thiết lập test của U8).
