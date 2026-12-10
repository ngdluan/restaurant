# Yêu cầu quan sát được — U8 `u8-ai-assistant`

Nguồn: NFR14 trong `requirements.md`; nền của U1–U7 (NFR14.1–NFR14.29); `logger.ts` (lọc theo tên khóa và theo giá trị bí mật). Mã số nối tiếp mã của U7 (NFR14.30–NFR14.33 ở đây; NFR14.34 "không migration" ở `reliability-requirements.md`).

U8 dùng lại nhật ký JSON ra stdout, `request id`, `opLog` và `latency-report` của U1; không thêm công cụ giám sát. Nguyên tắc riêng: **không ghi nội dung** câu hỏi hay câu trả lời (NFR7.10).

| ID | Yêu cầu | Đo |
|---|---|---|
| NFR14.30 | Mỗi câu hỏi hoàn tất ghi một dòng `assistant.ask` có `requestId`, `outcome` (`ok`, `fallback`, `text_only`, `unavailable`, `rate_limited`, `rejected`), `provider` (nhà cung cấp đã trả lời, nếu có), `attempts`, `durationMs`, `questionLen`, `suggestionsKept`, `suggestionsDropped`. Không ghi nội dung câu hỏi, câu trả lời, `dishId`, `sessionId` hay nhãn thiết bị. "Fill with AI" ghi `assistant.fill` với cùng loại trường (không ghi tên món). | Test bắt dòng nhật ký từng kết quả; chuỗi riêng trong câu hỏi không xuất hiện |
| NFR14.31 | Mỗi lần nhà cung cấp thất bại ghi dòng `assistant.provider_failed` mức `warn` có `requestId`, `provider`, `kind` (`timeout`, `network`, `http_4xx`, `http_5xx`, `empty`, `aborted`) và `durationMs`; không ghi URL, thân lỗi hay đầu `Authorization`. Cả hai lỗi thì thêm một dòng `error` `assistant.unavailable`. Chặn lộ chỉ dẫn ghi `assistant.leak_blocked` (không ghi nội dung); menu quá lớn ghi `assistant.menu_too_large` kèm số món và số ký tự. | Test với nhà cung cấp giả ném lỗi chứa khóa giả: dòng không chứa khóa (NFR7.9) |
| NFR14.32 | Khi khởi động, nhật ký ghi một dòng `config.assistant` cho biết `enabled`, `deepseekConfigured` và `googleConfigured` (chỉ đúng/sai), cùng tên hai mô hình; không ghi khóa, kể cả một phần của khóa. | Test khởi động với hai tổ hợp khóa |
| NFR14.33 | Tỷ lệ dự phòng (`fallback` trên tổng), tỷ lệ `unavailable`, số lần `rate_limited`, số gợi ý bị bỏ và thời lượng đếm được bằng `grep` và `jq` trên nhật ký, không cần công cụ thêm. `latency-report` tách thời lượng theo `route` cho hai route AI (ngoài ngưỡng NFR2.1, vì phụ thuộc dịch vụ ngoài). | Chạy lệnh trên nhật ký của một phiên thử với `FakeProvider` |

Không đặt cảnh báo hay bảng điều khiển riêng cho U8; người vận hành đọc nhật ký bằng `grep` và `jq`, như U1–U7. Thiếu số đo "chi phí API" vì nhà cung cấp tính ở phía họ: người làm xem bảng điều khiển tài khoản của DeepSeek và Google (ghi trong `monitoring-design.md`).
