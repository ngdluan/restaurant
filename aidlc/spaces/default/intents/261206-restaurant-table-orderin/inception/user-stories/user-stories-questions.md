# Kế hoạch câu chuyện người dùng

Phân rã theo luồng phục vụ, với các vai trò khách, quản lý, phục vụ và bếp. Các câu chuyện dùng mẫu vai trò, mục tiêu, lợi ích và tiêu chí Given/When/Then. Ưu tiên Must Have bám phạm vi ca demo đã duyệt. Những chi tiết chưa được quyết định sẽ ghi là câu hỏi mở, không biến thành hành vi đã chốt.

## Q1. [Vận hành quán] Theo dõi phục vụ từng món

Khi một đơn có nhiều món ra vào các thời điểm khác nhau, trạng thái phục vụ trong demo nên theo dõi ở mức nào?

- A. Theo từng món. Phục vụ có quyền xác nhận từng món đã giao, bếp xác nhận món sẵn sàng.
- B. Theo cả đơn. Bếp cập nhật trạng thái đơn đến đã phục vụ.
- X. Other (please specify)

[Answer]: A

## Q2. [Vận hành quán] Khôi phục quyền sau khi hủy checkout

Khách đã quét QR hợp lệ trước đó. Khi nhân viên hủy checkout, QR ban đầu đã quá 30 phút nhưng phiên còn mở. Khách đã vào có được tiếp tục đặt không?

- A. Có. Khôi phục quyền khách đã cấp trước checkout, QR hết hạn vẫn không cấp quyền mới.
- B. Không. Cần cấp QR mới cho khách.
- X. Other (please specify)

[Answer]: A

## Consolidated Summary Confirmation

- Theo dõi trạng thái theo từng món. Bếp xác nhận món sẵn sàng và phục vụ có quyền xác nhận từng món đã giao.
- Khi hủy checkout, khôi phục quyền khách đã cấp trước đó nếu phiên còn mở. QR đã hết hạn không cấp quyền mới.
- Viết câu chuyện theo luồng cho khách, quản lý, phục vụ và bếp. Tiêu chí nghiệm thu dùng Given/When/Then và bám phạm vi MVP.

Những điều này đã đúng để tôi viết câu chuyện người dùng chưa?

- Looks correct
- Request changes

[Answer]: Looks correct
