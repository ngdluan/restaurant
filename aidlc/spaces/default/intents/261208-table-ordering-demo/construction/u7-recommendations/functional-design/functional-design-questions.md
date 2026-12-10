# Câu hỏi Functional Design — u7-recommendations

Các câu hỏi dưới đây là những góc còn mở sau khi đọc U7 trong `unit-of-work.md`, US7.2, AC7.1.5, FR11.2–FR11.4, hợp đồng C7 và C11. Theo yêu cầu của lần chạy này, người làm chưa trả lời trực tiếp: mỗi câu có **đáp án mặc định (Recommended)** đã được áp dụng vào `rules.md` và `functional-spec.md`; người làm có thể đảo lại ở bước duyệt.

## Q1. Thế nào là "đủ lịch sử" cho Often ordered together?

- A. Ứng viên có ít nhất 2 đơn chung với món trong giỏ; đạt thì không bù Best Pick (Recommended)
- B. Ít nhất 1 đơn chung
- C. Lấy theo lịch sử rồi bù Best Pick cho đủ 3
- X. Other (please specify)

[Answer]: A (mặc định)

## Q2. Cửa sổ 30 ngày tính thế nào?

- A. Trượt, 30 × 24 giờ từ bây giờ theo UTC (Recommended)
- B. Cắt theo ngày Việt Nam (00:00 UTC+7)
- X. Other (please specify)

[Answer]: A (mặc định)

## Q3. "Suggested for you" hiện khi nào và gồm gì?

- A. Best Pick rồi Most Ordered, bỏ Sold out, tối đa 6; chỉ hiện khi không tìm kiếm và nhóm "All" (Recommended)
- B. Luôn hiện trên C1, không giới hạn số món
- X. Other (please specify)

[Answer]: A (mặc định)

## Q4. Bật tắt tính năng bằng gì?

- A. Biến môi trường `RECOMMENDATIONS_ENABLED`, mặc định bật (Recommended)
- B. Cờ trong bảng cấu hình, đổi ở màn quản lý
- X. Other (please specify)

[Answer]: A (mặc định)

## Q5. Có làm mới Most Ordered ngay khi có đơn mới không?

- A. Không; bộ nhớ đệm 60 giây trong tiến trình (Recommended)
- B. Có, xóa đệm sau mỗi đơn
- X. Other (please specify)

[Answer]: A (mặc định)

## Q6. Có dùng AI để chọn gợi ý không?

- A. Không; chỉ đếm trong SQLite. AI thuộc U8 (Recommended)
- B. Có, dùng embedding của món
- X. Other (please specify)

[Answer]: A (mặc định)
