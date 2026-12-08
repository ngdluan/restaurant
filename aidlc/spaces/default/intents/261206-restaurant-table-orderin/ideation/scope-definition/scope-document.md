# Phạm vi MVP đặt món tại bàn

Bản đầu phục vụ **một quán, một ca chạy thử**. Màn hình chính là luồng gọi món của khách trên điện thoại và tablet ngang. Luồng được nghiệm thu từ lúc quản lý mở hai phiên 1-A và 1-B trên cùng bàn vật lý cho đến khi hai phiên checkout độc lập.

Cơ sở: [mục tiêu MVP](../intent-capture/intent-statement.md), [đánh giá khả thi](../feasibility/feasibility-assessment.md), [danh sách ràng buộc](../feasibility/constraint-register.md), [brief của quán](../../../../../../../docs/brief.md) và [quyết định phạm vi](./scope-definition-questions.md).

## Phần bắt buộc trong bản đầu

| ID | Năng lực | Ranh giới |
|---|---|---|
| S-01 | Quản lý phiên phục vụ và QR | Quản lý mở đồng thời 1-A và 1-B trên bàn 1. QR có thời hạn và gắn với đúng phiên. |
| S-02 | Khách xem menu, đặt món và theo dõi đơn | Menu mẫu có nhóm, tìm kiếm và chi tiết món theo brief. Khách xác nhận trước khi gửi. Khi quyền còn hiệu lực, khách xem đơn và trạng thái của phiên mình. |
| S-03 | Quản lý khả năng đặt món | Quản lý bật hoặc tắt khả năng đặt từng món trong menu mẫu khi món tạm hết. |
| S-04 | Phục vụ đặt hộ | Phục vụ có quyền chọn phiên đang mở và xác nhận đơn hộ. Đơn đi đúng phiên khách yêu cầu. |
| S-05 | Bếp nhận đơn và cập nhật trạng thái | Màn hình bếp trên web nhận đơn, luôn thể hiện phiên và cho vai trò bếp cập nhật. SSE chuyển các cập nhật phù hợp đến bếp và người dùng có quyền. |
| S-06 | Checkout theo phiên | Checkout thu hồi quyền đặt món của phiên đã đóng. Mọi phiên khác tiếp tục theo quyền của từng phiên. Demo chỉ xử lý kết thúc phiên phục vụ. |
| S-07 | Nhận diện quán | Quản lý đổi tên, logo và thông tin hiển thị cơ bản trên giao diện quản lý. |
| S-08 | Nền repo, kiểm tra và chạy thử | Chuẩn bị repo, môi trường local và bộ lệnh kiểm tra tái dùng được cho CI song song với làm rõ nghiệp vụ. Khi chạy thử tại quán, dùng dữ liệu mẫu, tài khoản nhân viên thử và URL HTTPS truy cập được từ các thiết bị dự kiến. |

## Tiêu chí nghiệm thu cấp phạm vi

| Tình huống | Kết quả quan sát |
|---|---|
| Hai nhóm trên cùng bàn | Quản lý mở 1-A và 1-B đồng thời. Khách xác nhận đơn bằng QR của từng phiên trên điện thoại hoặc tablet ngang. Bếp thấy đúng phiên cho mỗi đơn. |
| Thao tác đúng quyền | Phục vụ được cấp quyền đặt hộ trong một phiên đang mở. Tài khoản thiếu quyền bị từ chối. Khách chỉ xem được trạng thái đơn của phiên được cấp quyền. |
| QR hết hạn và checkout | QR đã hết hạn không cấp quyền đặt món mới dù phiên vẫn mở. Sau checkout 1-A, quyền đã cấp cho phiên này không còn đặt được. 1-B vẫn đặt được khi quyền của 1-B còn hiệu lực. |
| Cập nhật bếp và phục hồi | Bếp nhận đơn và đổi trạng thái. Màn hình được phân quyền hiển thị trạng thái cập nhật. Sau mất kết nối ngắn, màn hình bếp bắt kịp các đơn hợp lệ và không hiện đơn trùng. |
| Món tạm hết và nhận diện | Khi quản lý tắt khả năng đặt một món, khách không thể xác nhận đơn mới chứa món đó. Tên, logo và thông tin cơ bản sau khi lưu xuất hiện trên giao diện dùng chúng. |
| Chuẩn bị chạy thử | Có cách tái lập môi trường local từ thư mục sạch và chạy các lệnh kiểm tra nền tảng. Xác nhận được URL HTTPS trên mạng dùng trong ca thử. |

Các trường nhận diện, thời hạn QR và quyền đã cấp, người được phép checkout, trạng thái bếp, quy tắc khi checkout còn đơn và hành vi khi xác nhận đồng thời sẽ được làm rõ ở tiêu chí nghiệm thu chi tiết. Nền tảng CI và nơi chạy HTTPS là hai quyết định còn mở.

## Luồng phục vụ

| Bước | Người thực hiện | Kết quả chuyển cho bước sau |
|---|---|---|
| Mở phiên | Quản lý | Hai phiên độc lập và quyền QR tương ứng. |
| Chọn món | Khách hoặc phục vụ có quyền | Danh sách món có thể đặt và phiên đích được hiển thị trước khi xác nhận. |
| Gửi và nhận đơn | Khách hoặc phục vụ, rồi đến bếp | Đơn được xác nhận đúng phiên. Bếp có thông tin để xử lý. |
| Cập nhật | Bếp | Trạng thái đơn có thể theo dõi trên màn hình được phân quyền. |
| Checkout | Vai trò sẽ chốt ở phần yêu cầu | Quyền đặt món của phiên kết thúc. Ca tiếp tục với các phiên còn mở. |

## Sau bản đầu

Theo [backlog ưu tiên](./intent-backlog.md): kho, cấu hình quán mở rộng, thiết bị tại quán, SSO, đặt chỗ, AI tư vấn. Tích hợp thanh toán hoặc POS, quản lý danh mục đầy đủ và quản lý thiết bị tập trung không nằm trong ca thử này. Thiết bị tại quán vẫn có thể được dùng như thiết bị trình duyệt để chạy thử.
