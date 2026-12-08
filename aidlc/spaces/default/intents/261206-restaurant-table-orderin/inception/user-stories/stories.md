# Câu chuyện người dùng cho ca demo

Cơ sở: [yêu cầu](../requirements-analysis/requirements.md), [cách làm nhóm](../practices-discovery/team-practices.md), [người dùng](./personas.md) và [quyết định bổ sung](./user-stories-questions.md). Mỗi câu chuyện dưới đây là Must Have. Các quy tắc lựa chọn chờ, mang về hay dừng chế biến cần được chốt ở thiết kế nghiệp vụ.

## US1.1 — Mở hai phiên

Là quản lý, tôi muốn mở các phiên riêng trên một bàn để phục vụ hai nhóm độc lập. Nguồn FR1, FR12.

- AC1.1.1: Given phiên 1-A đang mở, When quản lý mở 1-B trên cùng bàn 1, Then cả hai phiên tồn tại riêng và hiện đúng mã.
- AC1.1.2: Given nhân viên thiếu quyền mở phiên, When yêu cầu mở phiên, Then hệ thống từ chối.
- Phụ thuộc: danh tính và quyền quản lý. INVEST: có thể kiểm thử riêng bằng tạo phiên và kiểm tra quyền.

## US1.2 — Cấp và dùng QR

Là khách, tôi muốn quét QR của nhóm để xem và đặt món đúng phiên. Nguồn FR2, FR12.

- AC1.2.1: Given QR 1-A được tạo chưa quá 30 phút và phiên cho phép đặt, When khách quét, Then được cấp quyền vào 1-A.
- AC1.2.2: Given QR đã hết hạn, When khách mới quét, Then mã không cấp quyền mới dù phiên còn mở.
- AC1.2.3: Given khách có quyền 1-A, When yêu cầu đơn của 1-B, Then hệ thống từ chối.
- Phụ thuộc: US1.1. INVEST: kiểm thử theo vòng đời QR và ranh giới phiên.

## US2.1 — Xem và chọn món

Là khách, tôi muốn xem, tìm và chọn món có thể đặt để chuẩn bị đơn. Nguồn FR3, FR4, NFR1.

- AC2.1.1: Given menu mẫu, When khách tìm theo tên hoặc chọn nhóm, Then thấy món phù hợp và mở được thông tin chi tiết.
- AC2.1.2: Given một món bị quản lý tắt trước khi xác nhận, When khách gửi giỏ có món đó, Then đơn bị từ chối, món bị chỉ rõ và các lựa chọn còn lại được giữ.
- AC2.1.3: Given khách dùng điện thoại hoặc tablet ngang, When điều hướng menu bằng bàn phím, Then các thao tác chính có nhãn và dùng được.
- Phụ thuộc: US1.2. INVEST: tập trung vào chọn món, kiểm thử trạng thái hết món độc lập.

## US2.2 — Xác nhận đơn và xử lý gián đoạn

Là khách, tôi muốn kiểm tra phiên và xác nhận giỏ để đơn của tôi được gửi một lần. Nguồn FR4, FR9, NFR3.

- AC2.2.1: Given giỏ hợp lệ của 1-A, When khách xem lại và xác nhận, Then tạo một đơn 1-A với các món và số lượng đã xác nhận.
- AC2.2.2: Given cùng thao tác gửi lại sau gián đoạn, When hệ thống xử lý, Then không tạo thêm đơn.
- AC2.2.3: Given chưa rõ kết quả gửi, When đối chiếu thấy đơn đã nhận, Then hiện chính đơn đó. Nếu xác định chưa nhận, Then giữ giỏ và cho thử lại.
- Phụ thuộc: US2.1. INVEST: kiểm thử kết quả và gửi lại ở ranh giới đơn.

## US2.3 — Đặt hộ

Là phục vụ được cấp quyền, tôi muốn chọn phiên và xác nhận món hộ khách để hỗ trợ khi khách cần. Nguồn FR5, FR12.

- AC2.3.1: Given phục vụ có quyền và phiên 1-B đang mở, When chọn 1-B và xác nhận đơn, Then bếp nhận đơn thuộc 1-B.
- AC2.3.2: Given phục vụ thiếu quyền hoặc phiên bị khóa, When xác nhận đặt hộ, Then hệ thống từ chối.
- Phụ thuộc: US1.1, US2.1. INVEST: đặt hộ kiểm thử riêng theo quyền.

## US3.1 — Bếp tiếp nhận và chế biến

Là bếp, tôi muốn xem hàng đợi đúng phiên và cập nhật từng món để khách biết tiến độ. Nguồn FR6, FR11, NFR5.

- AC3.1.1: Given các đơn hợp lệ, When bếp mở hàng đợi, Then thẻ hiển thị theo thời điểm nhận kèm mã phiên, món, số lượng và trạng thái.
- AC3.1.2: Given món mới nhận, When bếp cập nhật hợp lệ, Then món chuyển qua Đang chế biến và Sẵn sàng. Chuyển trạng thái không hợp lệ bị từ chối.
- AC3.1.3: Given bếp đã thấy một đơn rồi mất kết nối trong khi có đơn mới, When kết nối lại, Then mỗi đơn hợp lệ xuất hiện đúng một thẻ với phiên và trạng thái đúng.
- Phụ thuộc: US2.2 hoặc US2.3. INVEST: kiểm thử trạng thái, phân quyền và đồng bộ.

## US3.2 — Giao từng món và theo dõi

Là phục vụ, tôi muốn xác nhận từng món đã giao để khách và quán theo dõi chính xác phần đã phục vụ. Nguồn FR6, FR12 và Q1.

- AC3.2.1: Given một món đã sẵn sàng, When phục vụ có quyền xác nhận đã giao, Then món đó chuyển Đã phục vụ và món khác giữ trạng thái riêng.
- AC3.2.2: Given khách có quyền 1-A, When xem tiến độ, Then chỉ thấy đơn và trạng thái được phép của 1-A.
- Phụ thuộc: US3.1. INVEST: kiểm thử riêng từng món và quyền.

## US4.1 — Bắt đầu và hủy checkout

Là nhân viên có quyền, tôi muốn khóa đặt món khi bắt đầu checkout để kết thúc đúng phiên. Nguồn FR7, FR9, FR12 và Q2.

- AC4.1.1: Given 1-A bắt đầu checkout, When khách gửi đơn mới cho 1-A, Then hệ thống từ chối. 1-B có quyền hợp lệ vẫn đặt được và bếp nhận đúng 1-B.
- AC4.1.2: Given quyền khách đã cấp trước checkout và QR ban đầu đã hết 30 phút, When nhân viên hủy checkout và phiên còn mở, Then quyền đã cấp được khôi phục, QR hết hạn không cấp quyền mới.
- AC4.1.3: Given đơn và bắt đầu checkout đồng thời, When hệ thống chấp nhận một thao tác trước, Then đơn được chấp nhận trước khóa được lưu một lần, yêu cầu sau khóa bị từ chối.
- Phụ thuộc: US1.2, US2.2. INVEST: kiểm thử ranh giới quyền và đồng thời.

## US4.2 — Xử lý món chưa phục vụ và duyệt checkout

Là nhân viên có quyền, tôi muốn xác nhận khách chờ, mang về hay dừng chế biến và điều chỉnh đơn phù hợp để duyệt checkout. Nguồn FR7, FR8.

- AC4.2.1: Given còn món chưa phục vụ, When nhân viên xử lý checkout, Then ghi nhận lựa chọn của khách và cho nhân viên có quyền điều chỉnh trước khi duyệt.
- AC4.2.2: Given điều chỉnh đã được duyệt, When bếp xem, Then thấy kết quả liên quan và dữ liệu đơn đã gửi vẫn được giữ để đối chiếu.
- AC4.2.3: Given checkout hoàn tất, When khách dùng quyền cũ đặt tiếp, Then hệ thống từ chối.
- Phụ thuộc: US4.1, US3.1. INVEST: tình huống và quyền kiểm thử được, chi tiết từng lựa chọn và điều kiện duyệt còn mở ở thiết kế nghiệp vụ.

## US5.1 — Nhận diện quán

Là quản lý, tôi muốn đổi tên, logo, địa chỉ và số điện thoại để giao diện phản ánh đúng quán. Nguồn FR10, FR12.

- AC5.1.1: Given quản lý lưu thông tin hợp lệ, When mở màn hình dùng nhận diện, Then hiển thị thông tin đã lưu.
- AC5.1.2: Given lưu thất bại, When hệ thống báo lỗi, Then dữ liệu đang nhập được giữ.
- Phụ thuộc: quyền quản lý. INVEST: kiểm thử lưu và đọc thông tin độc lập.

## US5.2 — Nền chạy thử và kiểm tra

Là người chuẩn bị demo, tôi muốn tái lập môi trường và chạy các kiểm tra để có thể thử ca tại quán. Nguồn NFR2, NFR4, NFR5.

- AC5.2.1: Given một thư mục sạch và phiên bản công cụ được chốt, When làm theo hướng dẫn, Then môi trường local và các lệnh định dạng, lint, kiểm tra kiểu, build và test chạy được.
- AC5.2.2: Given URL HTTPS cho ca thử, When kiểm tra từ thiết bị và mạng dự kiến, Then khách đặt được và bếp nhận cập nhật.
- AC5.2.3: Given lỗi quan trọng khi gửi đơn hoặc cập nhật, When xem log, Then nhận biết được lỗi mà không lộ QR hoặc thông tin nhạy cảm.
- Phụ thuộc: các luồng tương ứng và nơi chạy HTTPS được chọn. INVEST: xác minh theo từng điều kiện môi trường.
