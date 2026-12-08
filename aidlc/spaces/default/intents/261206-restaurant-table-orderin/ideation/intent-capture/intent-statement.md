# Mục tiêu MVP đặt món tại bàn

## Vấn đề cần giải quyết

Khách cần tự xem menu và xác nhận món tại bàn, với phương án nhờ phục vụ đặt hộ khi cần. Khi hai nhóm dùng chung một bàn vật lý, đơn và quyền đặt món phải theo đúng phiên của từng nhóm xuyên suốt ca phục vụ. [desc] [Q1]

## Người dùng và lợi ích

- Khách quét QR có thời hạn, xem menu, xác nhận món và có thể nhờ phục vụ đặt hộ. [desc] [Q1]
- Quản lý mở các phiên phục vụ của từng nhóm ngay trên cùng một bàn và chỉnh được thông tin nhận diện cơ bản của quán. [desc] [Q5]
- Phục vụ có quyền đặt hộ vào phiên khách yêu cầu. Bếp nhận đơn đúng phiên và cập nhật trạng thái trong ca. [desc] [Q2]

## Dấu hiệu thành công

| Nội dung chạy thử | Bằng chứng cần quan sát | Nguồn |
|---|---|---|
| Một ca với hai phiên trên cùng bàn vật lý | Quản lý mở được cả 1-A và 1-B. Khách dùng QR của phiên để xem menu và xác nhận món. Phục vụ có quyền đặt hộ và bếp nhận đơn, cập nhật trạng thái đúng phiên. | [desc] [Q1] [Q2] |
| Kết thúc từng phiên | Checkout thu hồi quyền đặt món của phiên đã đóng. Phiên còn mở vẫn đặt món được nếu quyền truy cập của phiên đó còn hiệu lực. | [desc] [Q2] |
| Trải nghiệm khách | Chạy luồng gọi món qua trình duyệt trên cả điện thoại và tablet ngang. | [Q4] |
| Nhận diện quán | Từ UI quản lý, chỉnh được tên, logo và thông tin hiển thị cơ bản của quán trong bản demo. | [desc] [Q5] |

Chạy thử tại quán với quản lý, phục vụ và bếp trên các thiết bị dự kiến dùng. Người tham gia xác nhận kết quả theo từng phiên. [Q2]

## Lý do thực hiện

Đây là bản demo đầu tiên cho ứng dụng của một quán. Đợt đầu tập trung vào màn hình đặt món tại bàn và kiểm chứng một ca phục vụ hoàn chỉnh. [desc] [Q1]

## Initial Scope Signal

- **Initial Scope Signal:** `mvp` (workflow-selected). [scope]
- Bản demo gồm luồng đặt món tại bàn, đặt hộ, xử lý đơn ở bếp, kết thúc phiên và chỉnh nhận diện cơ bản trong UI quản lý. [desc] [Q5]
- Giữ kho, đặt chỗ, SSO, thiết bị tại quán, các cài đặt quán ngoài phần nhận diện cơ bản và AI tư vấn trong backlog có thứ tự. Việc dùng thiết bị dự kiến để chạy thử luồng trình duyệt không đòi hỏi tính năng quản lý thiết bị tại quán. [desc] [Q2] [Q4] [Q5]

## Assumptions & Open Questions

None.
