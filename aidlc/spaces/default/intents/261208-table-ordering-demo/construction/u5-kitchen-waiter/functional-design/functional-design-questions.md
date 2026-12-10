# Câu hỏi Functional Design — u5-kitchen-waiter

Các câu hỏi dưới đây là những góc còn mở sau khi đọc U5 trong `unit-of-work.md`, US4.1–US4.3, US5.1–US5.3, FR5.4–FR5.7, FR7.1–FR7.6, ADR-003, mục "U5 nhận gì từ U4" và mockup K1, W1. Theo yêu cầu của lần chạy này, người làm chưa trả lời trực tiếp: mỗi câu có **đáp án mặc định (Recommended)** đã được áp dụng vào `rules.md` và `functional-spec.md`; người làm có thể đảo lại ở bước duyệt. Những điều đã chốt (kéo thả `@dnd-kit` chỉ tới cột kế, "All →", W2 là Could, cột Served theo giờ Việt Nam) được mang sang, không hỏi lại.

## Q1. Lùi Cooking -> New khi món có yêu cầu hủy đang chờ thì xử lý thế nào?

- A. Đóng yêu cầu `expired` trong cùng giao dịch (Recommended)
- B. Cấm lùi khi có yêu cầu chờ
- C. Giữ yêu cầu dù món về New
- X. Other (please specify)

[Answer]: A (mặc định)

## Q2. Approve có đòi `version` khớp không?

- A. Không đòi khi món còn Cooking hoặc Ready; `version` chỉ để ghi vết (Recommended)
- B. Đòi khớp như mọi lệnh khác
- X. Other (please specify)

[Answer]: A (mặc định)

## Q3. "All →" thực hiện thế nào?

- A. Máy khách gọi `advance` từng món, không route gộp (Recommended)
- B. Route gộp một lần, nguyên tử cho cả thẻ
- X. Other (please specify)

[Answer]: A (mặc định)

## Q4. Tên nhân viên đặt hộ hiện cho khách cùng phiên?

- A. Có, `placedByLabel = displayName` như hiện tại (Recommended)
- B. Khách thấy "by waiter", chỉ K1 thấy tên
- X. Other (please specify)

[Answer]: A (mặc định)

## Q5. Món Take away của phiên đã đóng lùi về New có hiện lại trên K1 không?

- A. Có, `board` thêm nhánh Take away (Recommended)
- B. Không, cấm lùi món Take away về New
- X. Other (please specify)

[Answer]: A (mặc định)

## Q6. W1 lấy danh sách món của một phiên bằng cách nào?

- A. Đăng ký kênh `session:{id}` khi mở chi tiết (Recommended)
- B. Gọi `GET /sessions/{id}/history` mỗi lần
- X. Other (please specify)

[Answer]: A (mặc định)

## Q7. W2 (đặt nhanh, Could) có làm trong U5 không?

- A. Hoãn; đặt hộ ở W1 đủ cho US5.1 (Recommended)
- B. Làm một bản tối giản
- X. Other (please specify)

[Answer]: A (mặc định)
