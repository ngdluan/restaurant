# Câu hỏi phân tích yêu cầu ca phục vụ

## Q1. [Quản lý] Thời hạn QR và quyền sau khi quét

Khi QR hết hạn nhưng phiên còn mở, khách đã quét trước đó nên giữ quyền đặt món trong bao lâu?

- A. QR có hạn 30 phút để quét. Quyền đã cấp tiếp tục đến checkout của phiên.
- B. QR và quyền đã cấp cùng hết hạn sau 30 phút kể từ khi tạo QR. Khách cần mã mới để tiếp tục.
- C. Thời hạn khác hoặc chưa xác định.
- X. Other (please specify)

[Answer]: A

## Q2. [Quản lý] Ai được checkout

Ai được phép kết thúc một phiên và thu hồi quyền đặt món của phiên đó?

- A. Quản lý và phục vụ có quyền checkout được cấp.
- B. Chỉ quản lý.
- X. Other (please specify)

[Answer]: A

## Q3. [Vận hành quán] Checkout khi bếp còn xử lý

Khi phiên còn đơn chưa hoàn thành, hệ thống nên xử lý yêu cầu checkout thế nào?

- A. Chặn checkout và yêu cầu hoàn thành các đơn trước.
- B. Cho checkout sau khi nhân viên xác nhận cảnh báo. Đơn đã gửi vẫn hiển thị ở bếp.
- X. Other (please specify)

[Answer]: X. cho check out khi nhân viên xác nhận approve

## Q4. [Vận hành bếp] Trạng thái đơn

Bếp cần cập nhật những trạng thái nào trong ca demo?

- A. Mới nhận → Đang chế biến → Hoàn thành.
- B. Mới nhận → Đang chế biến → Sẵn sàng → Đã phục vụ.
- X. Other (please specify)

[Answer]: B

## Q5. [Quản lý] Thông tin nhận diện quán

Ngoài tên và logo, UI quản lý cần cho chỉnh những thông tin hiển thị cơ bản nào trong demo?

- A. Địa chỉ và số điện thoại.
- B. Chỉ tên và logo trong demo.
- C. Bộ thông tin khác hoặc chưa xác định.
- X. Other (please specify)

[Answer]: A

## Q6. [Phát triển] Xử lý đơn gửi đồng thời với checkout

Nếu khách xác nhận đơn gần như cùng lúc nhân viên checkout chính phiên đó, bạn muốn kết quả thế nào?

- A. Hệ thống xử lý theo thứ tự được chấp nhận. Đơn được ghi trước checkout vẫn vào bếp, đơn đến sau checkout bị từ chối.
- B. Checkout bị từ chối khi có yêu cầu đặt món đang xử lý.
- X. Other (please specify)

[Answer]: X. check out không đặt được đơn. nếu có checkout lúc còn món chưa phục vụ xong cần nhân viên confirm xem khách có chờ nhận phục vụ hay mang về hay dừng chế biến không. nhân viên sau đó có quyền approve và điều chỉnh đơn của khách phù hợp với tình huống

## Q7. [Vận hành quán] Quyền đặt món trong lúc nhân viên xử lý checkout

Khi khách yêu cầu checkout và nhân viên đang xác nhận cách xử lý các món chưa phục vụ, phiên chưa hoàn tất checkout. Trong khoảng này có cho gửi thêm đơn không?

- A. Khóa đặt món ngay khi bắt đầu checkout. Nếu nhân viên hủy yêu cầu checkout thì mở lại quyền cho phiên.
- B. Vẫn cho đặt món đến khi nhân viên duyệt hoàn tất checkout.
- X. Other (please specify)

[Answer]: A

## Consolidated Summary Confirmation

- QR có hạn 30 phút để quét. Khách đã quét hợp lệ giữ quyền đặt món đến checkout của phiên.
- Quản lý và phục vụ được cấp quyền có thể checkout.
- Khi bắt đầu checkout, khóa đặt món của phiên. Nếu nhân viên hủy yêu cầu checkout thì mở lại quyền cho phiên. Checkout hoàn tất thu hồi quyền của phiên.
- Nếu còn món chưa phục vụ, nhân viên xác nhận khách chờ, mang về hay dừng chế biến, sau đó được phép điều chỉnh đơn và duyệt checkout phù hợp với tình huống.
- Bếp cập nhật trạng thái Mới nhận → Đang chế biến → Sẵn sàng → Đã phục vụ.
- Quản lý chỉnh tên, logo, địa chỉ và số điện thoại của quán.

Các quyết định trên đã đúng để tôi viết yêu cầu và tiêu chí nghiệm thu chưa?

- Looks correct
- Request changes

[Answer]: Looks correct
