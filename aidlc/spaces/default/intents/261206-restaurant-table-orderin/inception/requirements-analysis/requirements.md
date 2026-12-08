# Yêu cầu MVP đặt món tại bàn

## Mục tiêu và nguồn

Một quán chạy thử trọn ca với hai nhóm 1-A và 1-B trên cùng bàn, khách đặt món qua QR, phục vụ đặt hộ theo quyền, bếp xử lý đơn và checkout từng phiên. Nguồn gồm [mục tiêu](../../ideation/intent-capture/intent-statement.md), [phạm vi đã duyệt](../../ideation/scope-definition/scope-document.md), [cách làm nhóm](../practices-discovery/team-practices.md), [brief](../../../../../../../docs/brief.md) và [các quyết định nghiệp vụ](./requirements-analysis-questions.md).

## Yêu cầu chức năng và nghiệm thu

### FR1 — Phiên và bàn

Quản lý mở các phiên độc lập trên cùng bàn vật lý. Khi bàn 1 có 1-A đang mở, quản lý mở được 1-B, và mọi đơn, quyền và checkout gắn với phiên tương ứng. Người thiếu quyền mở phiên bị từ chối.

### FR2 — QR và quyền khách

Quản lý cấp QR gắn với một phiên, dùng để quét trong 30 phút kể từ khi tạo. Quét khi còn hạn và phiên cho phép đặt cấp quyền cho đúng phiên đến checkout. QR quá hạn không cấp quyền mới, kể cả khi phiên còn mở. Mã hoặc quyền của 1-A không cấp quyền đọc hay đặt của 1-B.

### FR3 — Menu và tình trạng món

Khách xem menu mẫu, nhóm món, tìm kiếm và chi tiết món. Quản lý bật hoặc tắt khả năng đặt từng món. Nếu món tắt trước lúc xác nhận, hệ thống từ chối đơn chứa món đó, chỉ rõ món cần sửa và giữ các lựa chọn còn lại.

### FR4 — Giỏ và xác nhận

Khách chọn món, số lượng, xem mã phiên và tổng trước khi xác nhận. Chỉ một thao tác xác nhận thành công tạo một đơn. Khi kết quả gửi chưa rõ, khách được thông báo đang kiểm tra. Nếu đơn đã được nhận, hiển thị chính đơn đó; nếu xác định chưa nhận, giữ giỏ và cho phép thử lại.

### FR5 — Phục vụ đặt hộ

Phục vụ được cấp quyền chọn phiên đang mở, xem rõ mã phiên và xác nhận đơn hộ. Phục vụ thiếu quyền hoặc chọn phiên không cho đặt bị từ chối. Bếp nhận đơn thuộc đúng phiên.

### FR6 — Bếp và trạng thái

Bếp nhận đơn theo thời điểm, mỗi thẻ hiện phiên, món, số lượng và trạng thái. Vai trò bếp cập nhật theo thứ tự **Mới nhận → Đang chế biến → Sẵn sàng → Đã phục vụ**. Trạng thái và thao tác không hợp lệ bị từ chối. Khách có quyền chỉ xem đơn và trạng thái của phiên mình.

### FR7 — Checkout từng phiên

Quản lý hoặc phục vụ được cấp quyền bắt đầu checkout. Từ thời điểm bắt đầu, hệ thống khóa đặt món của phiên đó. Nếu nhân viên hủy yêu cầu checkout, quyền đặt món còn hợp lệ được mở lại. Khi checkout hoàn tất, mọi quyền đặt món của phiên bị thu hồi. Checkout 1-A không khóa 1-B, và bếp vẫn nhận đơn 1-B hợp lệ.

### FR8 — Món chưa phục vụ khi checkout

Nếu còn món chưa phục vụ, nhân viên xác nhận khách muốn chờ, mang về hay dừng chế biến. Nhân viên có quyền điều chỉnh đơn phù hợp và duyệt checkout. Bếp nhìn thấy kết quả điều chỉnh đối với món liên quan, và đơn đã gửi vẫn được lưu để đối chiếu. Quy tắc chi tiết cho từng lựa chọn cần được thiết kế và duyệt trước khi triển khai.

### FR9 — Đồng thời và gửi lại

Xử lý xác nhận đơn và bắt đầu checkout của cùng phiên theo thứ tự được chấp nhận một cách nhất quán. Đơn đã được chấp nhận trước khóa checkout được lưu một lần; yêu cầu xác nhận sau khóa bị từ chối. Gửi lại cùng thao tác không tạo thêm đơn.

### FR10 — Nhận diện quán

Quản lý chỉnh và lưu tên, logo, địa chỉ và số điện thoại. Sau lưu thành công, các màn hình hiển thị thông tin quán dùng giá trị đã lưu. Lỗi lưu được báo và dữ liệu đang nhập được giữ để sửa.

### FR11 — Cập nhật SSE

Bếp nhận thông báo đơn và trạng thái qua SSE. Người dùng được quyền nhận cập nhật liên quan. Khi bếp mất kết nối sau khi đã thấy một đơn và có đơn mới trong lúc mất kết nối, sau nối lại danh sách có đúng một thẻ cho mỗi đơn hợp lệ với đúng phiên và trạng thái.

### FR12 — Đăng nhập và phân quyền demo

Có danh tính nhân viên mẫu cho quản lý, phục vụ và bếp. Mỗi thao tác và dữ liệu phiên được kiểm tra quyền ở phía máy chủ. Khách dùng QR mà không phải cung cấp thông tin cá nhân. Quyền đặt hộ và checkout của phục vụ phải được cấp.

## Yêu cầu phi chức năng

### NFR1 — Màn hình và tiếp cận

Luồng khách chạy được trên trình duyệt điện thoại và tablet ngang dùng trong ca thử. Các thao tác chính dùng được bằng bàn phím, có nhãn và trạng thái bằng chữ thay vì chỉ dùng màu.

### NFR2 — Mạng chạy thử

Thiết bị khách và nhân viên truy cập được URL HTTPS từ các mạng dùng tại quán. Trước ca thử, kiểm tra chứng chỉ, đặt đơn và nhận cập nhật trên thiết bị thực.

### NFR3 — An toàn dữ liệu và tính nhất quán

Dữ liệu mẫu được dùng cho ca thử. Hệ thống từ chối truy cập ngoài quyền và không xác nhận thành công khi ghi thất bại. Checkout và xác nhận đơn không làm phát sinh đơn trùng hoặc đơn vào sai phiên.

### NFR4 — Môi trường và kiểm thử

Chuẩn bị TypeScript monorepo, môi trường local tái lập và lệnh kiểm tra dùng được trong CI song song với làm rõ nghiệp vụ. Kiểm tra kiểu, lint, định dạng, build và test chạy được local. Mục tiêu độ phủ dòng tối thiểu 80%, phạm vi đo xác định trong kế hoạch kiểm thử. Nền tảng CI chưa chọn.

### NFR5 — Phục hồi và quan sát

Khi mất kết nối, giao diện hiển thị trạng thái kết nối lại, sau đó đồng bộ lại dữ liệu được phép. Ghi nhận lỗi quan trọng đủ để phát hiện lỗi gửi đơn và cập nhật bếp, tránh ghi QR hoặc thông tin nhạy cảm vào log.

## Ràng buộc

Dùng ElysiaJS, TanStack Start, SQLite, Drizzle ORM, shadcn/ui, SSE và TypeScript monorepo. Bun workspaces là đề xuất cần kiểm chứng tương thích runtime. Duyệt phạm vi, tiêu chí, thiết kế và thứ tự trước triển khai. Bản chạy thử HTTPS được đưa lên khi người dùng xác nhận thời điểm.

## Giả định và câu hỏi cần làm rõ

- QR đã hết hạn không cấp quyền mới; quyền đã cấp trước đó có hiệu lực đến khi bắt đầu checkout, với khả năng mở lại khi hủy checkout.
- Cách biểu diễn lựa chọn chờ, mang về, dừng chế biến trên từng món; phạm vi điều chỉnh, ảnh hưởng giá, trạng thái bếp và điều kiện duyệt checkout cần được xác định tại thiết kế nghiệp vụ. Không suy đoán khoản hoàn tiền hay tích hợp thanh toán.
- Nơi chạy HTTPS, nền tảng CI, phiên bản runtime và quy mô số thiết bị đồng thời chưa chốt.

## Ngoài phạm vi bản đầu

Theo thứ tự backlog đã duyệt: kho và nguyên liệu, cấu hình quán mở rộng, quản lý thiết bị tại quán, SSO, đặt chỗ, AI tư vấn dùng Google ADK. Tích hợp thanh toán/POS và quản lý danh mục món đầy đủ chưa thuộc ca thử.
