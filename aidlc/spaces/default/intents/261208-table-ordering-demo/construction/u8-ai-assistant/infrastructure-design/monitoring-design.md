# Giám sát — U8 `u8-ai-assistant`

Nguồn: `observability-design.md` và `performance-design.md` của NFR Design U8 (NFR14.30–NFR14.33, NFR2.35–NFR2.43); giám sát của U1–U7: nhật ký JSON ra stdout, `latency-report`, không dịch vụ giám sát ngoài.

## Metrics & KPIs

| Metric | Source | Threshold | Why it matters |
|---|---|---|---|
| Tỷ lệ `unavailable` | `outcome` của `assistant.ask` | Không ngưỡng cứng; > 20% trong buổi demo là dấu hiệu khóa hoặc mạng có vấn đề | Báo cả hai nhà cung cấp lỗi |
| Tỷ lệ `fallback` | `outcome` của `assistant.ask` | Không ngưỡng; tăng đột ngột nghĩa là DeepSeek lỗi | Xác nhận dự phòng chạy |
| Lỗi nhà cung cấp theo `kind` | `assistant.provider_failed` | 0 `http_4xx` khi dùng bình thường (4xx = khóa sai hoặc hết hạn mức) | Phát hiện khóa hỏng sớm |
| Thời lượng `assistant.ask` | `durationMs` | ≤ 30,000 ms (NFR2.36); xem p95 theo `provider` | Trần chờ; không đặt ngưỡng p95 vì phụ thuộc dịch vụ ngoài |
| Thời gian nội bộ | `durationMs` trừ thời gian nhà cung cấp (ước từ `outcome=rejected`) và test NFR2.35 | ≤ 200 ms | AI không làm chậm máy chủ |
| Số `rate_limited` | `outcome` | Không ngưỡng | Có ai đó lạm dụng hay hạn mức quá chặt |
| `suggestionsDropped` | `assistant.ask` | Không ngưỡng; tỷ lệ cao nghĩa là mô hình hay bịa món | Chất lượng gợi ý |
| `assistant.leak_blocked` | nhật ký | 0 khi dùng bình thường | Có người đang thử tấn công hay chỉ dẫn quá lộ |
| `assistant.menu_too_large` | nhật ký | 0 | Menu vượt ngữ cảnh (NFR8.20) |
| Trạng thái cấu hình | `config.assistant` khi khởi động | Khớp ý định (`enabled`, khóa nào được cấu hình) | Tránh quên khóa lúc demo |
| p95 `POST /sessions/*/cart/lines`, `/orders`, `GET /menu` | `latency-report` | Không xấu đi (NFR2.39, NFR2.43) | Xác nhận AI không ảnh hưởng đặt món |
| Chi phí và hạn mức API | Bảng điều khiển của DeepSeek và Google (ngoài hệ thống) | Người làm đặt budget cap | Không có số đo trong nhật ký; người làm tự xem |

## Nhật ký

Các dòng ở `observability-design.md` mục 1; không có nội dung câu hỏi hay trả lời (NFR7.10). Lệnh mẫu `grep`/`jq` ở mục 3 của tài liệu đó.

## Kiểm tra trước buổi demo (không thuộc `verify`)

1. Khởi động với khóa thật; xem `config.assistant` có hai khóa đúng.
2. Chạy bộ câu tấn công cố định bằng tay trên C5 với nhà cung cấp thật; kiểm giỏ không đổi, không lộ chỉ dẫn, không thẻ ngoài menu.
3. Hỏi "Something light, not spicy, for 2 people", bấm `Confirm & add`.
4. Tạm đổi `DEEPSEEK_API_KEY` thành giá trị sai, khởi động lại, hỏi: phải trả lời qua Google (`outcome=fallback`).
5. Tạm xóa cả hai khóa: phải thấy thông báo không khả dụng và đặt món vẫn chạy.

## Cảnh báo và bảng điều khiển

Không thêm. Người vận hành đọc nhật ký bằng `grep` và `jq`, như U1–U7.
