# Yêu cầu khả năng mở rộng — U8 `u8-ai-assistant`

Nguồn: NFR8 trong `requirements.md`; nền của U1–U7 (NFR8.1–NFR8.19); `functional-spec.md` (menu trong ngữ cảnh, hạn mức, đồng thời). Mã số nối tiếp mã của U7.

| ID | Yêu cầu | Đo |
|---|---|---|
| NFR8.20 | Ở quy mô NFR8.1 (200 món) toàn bộ menu đang bán nằm trong ngữ cảnh: JSON menu ≤ 120,000 ký tự (≈ 200 món × 600 ký tự; mô tả cắt 200 ký tự, tối đa 30 nguyên liệu mỗi món). Vượt ngưỡng thì 502 kèm nhật ký `assistant.menu_too_large`, không cắt lặng lẽ (FR13.3). Ngưỡng nằm dưới cửa sổ ngữ cảnh của cả hai mô hình (cần xác nhận ở Code Generation, xem `tech-stack-decisions.md`). | Test với menu 200 món đầy và với menu vượt ngưỡng |
| NFR8.21 | Đồng thời: tối đa 4 câu hỏi AI chạy cùng lúc toàn máy và một câu mỗi phiên; ở 60 thiết bị cùng mở C5 (NFR8.1) câu thứ năm đồng thời nhận 429, không hàng đợi vô hạn, không giữ kết nối quá 35 giây. | Test đồng thời với `FakeProvider` treo |
| NFR8.22 | Bộ nhớ của hạn mức bị chặn: mỗi khóa giữ tối đa 20 mốc thời gian; khóa không hoạt động quá 10 phút bị dọn (quét tối đa mỗi phút như `RateLimiter` của U4); với 40 phiên và 10 tài khoản kích thước tổng < 20 KB. Không tăng theo số câu hỏi đã hỏi. | Test: 1,000 câu hỏi rải trên 40 phiên rồi kiểm số khóa và số mốc |
| NFR8.23 | Dữ liệu mẫu phóng to (`demo`, `load-demo`) có đủ để thử U8 mà không cần dữ liệu thật: menu 200 món với mô tả dài hơn 200 ký tự, một món tên chứa câu giống chỉ dẫn (để thử tiêm lệnh qua menu), một món Sold out và một món Hidden. Tất cả dữ liệu tổng hợp. | Chạy `bun run demo` và `load-demo`; không lỗi ràng buộc |
| NFR8.24 | Chi phí API bị chặn bởi thiết kế: một câu hỏi = một lượt gọi mô hình (hai khi dự phòng), ngữ cảnh ≤ 120,000 ký tự, tối đa 20 câu mỗi phiên mỗi 10 phút. Với 40 phiên đồng thời mỗi phiên hết hạn mức, tối đa 800 câu hỏi mỗi 10 phút; con số này được ghi trong tài liệu hạ tầng cho người làm tự quyết định về hạn mức tài khoản API. | Tính ở `infrastructure-specification.md`; không có test |

Không đặt kế hoạch mở rộng ngang: một tiến trình, một máy, như U1. Không có bộ nhớ đệm câu trả lời (câu hỏi tự do, ít trùng; thêm đệm là thêm rủi ro rò rỉ giữa các khách).
