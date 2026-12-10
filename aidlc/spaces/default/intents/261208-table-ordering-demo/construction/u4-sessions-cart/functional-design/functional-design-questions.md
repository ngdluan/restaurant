# Câu hỏi Functional Design — u4-sessions-cart

Các câu hỏi dưới đây là những góc còn mở sau khi đọc U4 trong `unit-of-work.md`, US2.3, US3.2, US3.4 (kể cả AC3.4.4–AC3.4.6 mới), FR3.5–FR3.9, FR4.2–FR4.9 và ADR-003. Những điều yêu cầu đã chốt (mã QR 15 phút và dùng một lần, trang chào "Start ordering", tên phiên sau Z, giỏ ghi thiết bị, phiên bản giỏ, số lượng 1–20, ghi chú tối đa 200 ký tự) được mang sang, không hỏi lại.

## Q1. Tìm món ở C1: tìm theo gì và hiển thị thế nào?

- A. Tên món, bỏ dấu, lọc tại máy khách (Recommended)
- B. Tên món và nguyên liệu
- C. Tìm qua máy chủ
- X. Other (please specify)

[Answer]: A

## Q2. Khách bấm "Request cancel" cho món Cooking hoặc Ready: có cần nhập lý do không?

- A. Không bắt buộc, có ô ghi chú tùy chọn tối đa 200 ký tự (Recommended)
- B. Bắt buộc chọn lý do từ danh sách
- C. Không có lý do
- X. Other (please specify)

[Answer]: A

## Q3. Yêu cầu hủy đang chờ có được rút lại (Withdraw) không?

- A. Có, người gửi hoặc nhân viên rút lại khi còn chờ (Recommended)
- B. Không, chỉ bếp quyết định
- X. Other (please specify)

[Answer]: A

## Q4. Giỏ chung có giới hạn số dòng không?

- A. Tối đa 30 dòng, mỗi dòng 1–20 (Recommended)
- B. Tối đa 50 dòng
- C. Không giới hạn số dòng
- X. Other (please specify)

[Answer]: X. Không giới hạn số dòng; nếu dài thì giao diện dùng cuộn (scroll). Mỗi dòng vẫn 1–20.

## Q5. Cùng một món thêm hai lần (cùng ghi chú) từ hai thiết bị: gộp dòng hay giữ hai dòng?

- A. Giữ hai dòng riêng (Recommended)
- B. Gộp khi cùng món và cùng ghi chú
- X. Other (please specify)

[Answer]: A

## Q6. QR mời từ thiết bị (C7): có giới hạn số thiết bị trong một phiên không?

- A. Tối đa 10 thiết bị một phiên (Recommended)
- B. Không giới hạn
- X. Other (please specify)

[Answer]: B
