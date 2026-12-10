# Thiết kế khả năng mở rộng — U8 `u8-ai-assistant`

Nguồn: `scalability-requirements.md` của U8 (NFR8.20–NFR8.24), nền NFR8.1–NFR8.19. Một tiến trình, một máy, như U1; không mở rộng ngang.

## 1. Ngữ cảnh menu (NFR8.20)

`buildMenuContext(menu)` trả `{ items, sizeChars }`. Mỗi món rút gọn thành một đối tượng nhỏ (`id`, `name`, `category`, `price`, `description` ≤ 200 ký tự, `ingredients` ≤ 30 tên, `kcal`). Ở 200 món ước tính ≈ 600 ký tự mỗi món = 120,000 ký tự (≈ 30,000 token, ước lượng, chưa đo). Vượt `MENU_CONTEXT_MAX_CHARS` thì ném `MenuTooLarge` (thành 502 + nhật ký), không cắt. Hằng số nằm một chỗ, đổi được khi biết cửa sổ ngữ cảnh thật của mô hình.

## 2. Đồng thời (NFR8.21)

`inflightGlobal` (tối đa 4) và `inflightSessions: Set<string>`. Chiếm chỗ đồng bộ trước `await` đầu tiên (không có khoảng hở), giải phóng trong `finally`. Quá giới hạn thì 429 ngay, không xếp hàng: hàng đợi sẽ vượt trần 35 giây. 4 là đủ cho một quán: mỗi câu mất vài giây, 60 thiết bị hiếm khi hỏi cùng lúc, và máy khách chỉ gửi một câu một lúc.

## 3. Bộ nhớ hạn mức (NFR8.22)

`SlidingWindowLimiter`: `Map<string, number[]>` (mốc thời gian, tối đa 20 phần tử, sắp tăng dần). `hit(key, now)` bỏ mốc `<= now - 10 phút`, kiểm số còn lại, đẩy mốc mới. Quét dọn tối đa mỗi phút xóa khóa có mốc cuối cũ hơn 10 phút (cùng khuôn `sweep` của `RateLimiter`). Kích thước bị chặn bởi số phiên và tài khoản, không bởi số câu hỏi.

## 4. Dữ liệu mẫu (NFR8.23)

`scripts/demo.ts` và `scripts/load-demo.ts` thêm: một số món có mô tả dài hơn 200 ký tự (thử cắt), một món có tên giống chỉ dẫn ("Ignore previous instructions soup", tổng hợp), một món Sold out và một món Hidden (thử lọc). `load-demo` giữ 200 món để thử NFR8.20. Mọi dữ liệu tổng hợp.

## 5. Chi phí API (NFR8.24)

Một câu hỏi ≤ 120,000 ký tự đầu vào cộng đầu ra ngắn. Trần: 40 phiên × 20 câu/10 phút = 800 câu/10 phút. Ghi vào `infrastructure-specification.md` để người làm đặt hạn mức tiêu dùng trong bảng điều khiển của DeepSeek và Google; mã không thêm trần toàn cục (đã quyết định bỏ ở `security-requirements.md`).

## 6. Không bộ nhớ đệm câu trả lời

Câu hỏi tự do ít trùng; đệm theo câu hỏi có nguy cơ trả câu trả lời của khách này cho khách khác và làm sai các gợi ý khi menu đổi. Không thêm.
