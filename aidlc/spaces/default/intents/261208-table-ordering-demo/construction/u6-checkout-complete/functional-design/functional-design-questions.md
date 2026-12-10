# Câu hỏi Functional Design — u6-checkout-complete

Các câu hỏi dưới đây là những góc còn mở sau khi đọc U6 trong `unit-of-work.md`, US6.1, US6.2, FR8.1–FR8.7, FR5.7, hợp đồng C6 và C14, và mã checkout hiện có. Theo yêu cầu của lần chạy này, người làm chưa trả lời trực tiếp: mỗi câu có **đáp án mặc định (Recommended)** đã được áp dụng vào `rules.md` và `functional-spec.md`; người làm có thể đảo lại ở bước duyệt.

## Q1. Lựa chọn Wait xử lý ở đâu?

- A. Ở giao diện: "Keep session open" chỉ đóng bước 2, không gọi máy chủ; máy chủ vẫn trả 422 khi nhận `wait` (Recommended)
- B. Luôn gửi `wait` lên máy chủ để ghi nhật ký
- X. Other (please specify)

[Answer]: A (mặc định)

## Q2. Yêu cầu hủy đang chờ của món Take away đóng bằng giá trị nào?

- A. `superseded` cho cả món Cancel và món Take away; không còn yêu cầu nào mở sau checkout (Recommended)
- B. `superseded` cho món Cancel, `closed` cho món Take away
- X. Other (please specify)

[Answer]: A (mặc định)

## Q3. Bước 2 có chọn sẵn một lựa chọn không?

- A. Không; quản lý phải chọn rõ từng món chưa phục vụ, Confirm vô hiệu cho tới khi đủ (Recommended)
- B. Chọn sẵn Take away
- X. Other (please specify)

[Answer]: A (mặc định)

## Q4. `expectedTotal` bắt buộc hay tùy chọn?

- A. Tùy chọn trong thân yêu cầu để tương thích bản U1; M3 luôn gửi (Recommended)
- B. Bắt buộc
- X. Other (please specify)

[Answer]: A (mặc định)

## Q5. Có lưu ảnh chụp quyết định từng món không?

- A. Có, vào cột `item_decisions` đã có của `checkout_record` (không migration) (Recommended)
- B. Thêm bảng `checkout_item` riêng
- X. Other (please specify)

[Answer]: A (mặc định)

## Q6. Cancel của checkout có hoàn tiền hay hoàn kho không?

- A. Không; món Cancel chỉ bị loại khỏi tổng, bản demo thu tiền mặt theo tổng đã chốt và không có kho theo món (Recommended)
- B. Ghi một dòng hoàn tiền
- X. Other (please specify)

[Answer]: A (mặc định)

## Q7. Khách ở C6 có thấy tổng tiền hay trạng thái món không?

- A. Không; giữ nguyên chữ C6 hiện có, khách nhận món Take away tại quầy (A6) (Recommended)
- B. Hiện tổng tiền ở C6
- X. Other (please specify)

[Answer]: A (mặc định)
