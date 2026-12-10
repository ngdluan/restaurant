# Câu hỏi Functional Design — u8-ai-assistant

Các câu hỏi dưới đây là những góc còn mở sau khi đọc U8 trong `unit-of-work.md`, US9.1–US9.3, FR13, FR14, hợp đồng C8 và C15, kết quả spike. Theo yêu cầu của lần chạy này, người làm chưa trả lời trực tiếp: mỗi câu có **đáp án mặc định (Recommended)** đã được áp dụng vào `rules.md` và `functional-spec.md`; người làm đổi đáp án ở bước duyệt nếu muốn.

## Q1. Có gửi giỏ của chính phiên cho mô hình không?

- A. Không; chỉ gửi menu đang bán (đúng FR13.3) (Recommended)
- B. Gửi `dishId` và số lượng trong giỏ (không tên khách, không nhãn thiết bị)
- X. Other (please specify)

[Answer]: A (mặc định)

## Q2. Có hoàn hạn mức khi cả hai nhà cung cấp lỗi không?

- A. Không hoàn; mỗi câu trừ một lần (đúng hợp đồng R-01) (Recommended)
- B. Hoàn lại khi 502
- X. Other (please specify)

[Answer]: A (mặc định)

## Q3. Cách đưa menu cho mô hình

- A. Đưa cả menu vào ngữ cảnh, agent không có tool ghi; không dùng tool đọc (Recommended)
- B. Khai báo tool ADK `getDish` và `listIngredients` đọc từ ảnh chụp menu
- X. Other (please specify)

[Answer]: A (mặc định)

## Q4. Phạm vi của U8

- A. US9.1 là phần chính; mic (US9.2) và "Fill with AI" (US9.3) cũng thiết kế đủ nhưng làm sau, có thể bỏ (Recommended)
- B. Chỉ US9.1
- C. Cả ba có mức ưu tiên như nhau
- X. Other (please specify)

[Answer]: A (mặc định)

## Q5. Công tắc và tên mô hình

- A. `ASSISTANT_ENABLED=true`, `DEEPSEEK_MODEL=deepseek-chat`, `GOOGLE_MODEL=gemini-2.5-flash` là biến công khai; hai khóa là bí mật chỉ trong `.env` (Recommended)
- B. Gắn cứng tên mô hình trong mã
- X. Other (please specify)

[Answer]: A (mặc định)

## Q6. Hội thoại nhiều lượt

- A. Mỗi câu hỏi độc lập, máy chủ không lưu lịch sử (Recommended)
- B. Máy khách gửi kèm 3 lượt gần nhất
- X. Other (please specify)

[Answer]: A (mặc định)

## Q7. Nút trợ lý khi chưa cấu hình khóa

- A. Vẫn hiện; hỏi thì báo "unavailable" (không thêm route trạng thái) (Recommended)
- B. Thêm `GET /assistant/status` để ẩn nút
- X. Other (please specify)

[Answer]: A (mặc định)
