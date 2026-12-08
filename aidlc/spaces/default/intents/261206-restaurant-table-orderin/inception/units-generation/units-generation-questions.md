# Câu hỏi phân chia phần việc

## Q1. [Phát triển] Cách đóng gói bản demo

Ứng dụng có giao diện TanStack Start, API Elysia và SQLite. Bạn muốn coi bản demo là một ứng dụng được phát hành cùng nhau hay các phần phát hành độc lập?

- A. Một bản demo phát hành cùng nhau, với web và API là các gói riêng trong monorepo và dùng một SQLite cho ca thử.
- B. Web và API được phát hành độc lập, có hợp đồng kết nối rõ ràng.
- X. Other (please specify)

[Answer]: X. web api là 2 app trong mono repo (turbo repo chạy trên nền bun run time)

## Q2. [Phát triển] Phân chia phần việc

Sau lát cắt chạy xuyên suốt một phiên đã thống nhất, bạn muốn chia các phần còn lại theo mức nào?

- A. Các lát cắt theo luồng: mở rộng hai phiên và quyền, đặt hộ và bếp, checkout và hoàn thiện giao diện. Mỗi lát cắt có kiểm thử và dùng lại nền chung.
- B. Các phần riêng theo kỹ thuật: API, giao diện và dữ liệu, được ghép sau lát cắt đầu tiên.
- X. Other (please specify)

[Answer]: X. tuy nhên ở trên web app cần phân định rõ các route&#x20;
tablet: dùng làm màn hiển thị tại bàn, hoặc màn hình ở trung tâm đặt hàng không cần bàn mỗi lần đặt được cấp một mã order để nhận hàng. account đăng nhập ở các bàn được cung cấp từ QR tạo bởi nhân viên ở quán gán phiên với bàn. còn màn đặt không cần đăng nhập thì cần một role riêng để đăng nhập.

## Q3. [Chủ sản phẩm] Phạm vi màn đặt hàng trung tâm

Luồng màn tablet trung tâm tạo đơn không gắn bàn và cấp mã nhận hàng là một luồng mới so với ca demo hai phiên tại bàn đã duyệt. Bạn muốn đưa luồng này vào đợt đầu ở mức nào?

- A. Đưa vào MVP và nghiệm thu cả luồng đặt không gắn bàn, mã nhận hàng và vai trò đăng nhập riêng.
- B. Chuẩn bị phân biệt route và ghi luồng đặt trung tâm vào backlog. MVP tiếp tục nghiệm thu ca hai phiên tại bàn.
- X. Other (please specify)

[Answer]: B

## Phương án phân chia

- **U1 — u1-integrated-slice** (`service`): lát cắt chạy xuyên suốt đầu tiên, gồm nền Turborepo với hai app web/API, dữ liệu mẫu, một phiên, QR, gửi đơn, SQLite và bếp nhận qua SSE. Có lệnh kiểm chứng đầu cuối để bạn duyệt.
- **U2 — u2-session-access** (`service`): mở rộng phiên và quyền cho 1-A/1-B, route tablet tại bàn, QR có hạn và cách ly dữ liệu. Phụ thuộc U1.
- **U3 — u3-service-workflow** (`service`): đặt hộ, quản lý món tạm hết, trạng thái và phục vụ từng món, đồng bộ bếp/khách. Phụ thuộc U1 và U2.
- **U4 — u4-checkout** (`service`): khóa/hủy/duyệt checkout từng phiên, xử lý lựa chọn theo món và kiểm tra đồng thời. Phụ thuộc U1, U2 và U3.
- **U5 — u5-venue-and-trial** (`service`): nhận diện quán, hoàn thiện màn hình nghiệm thu điện thoại/tablet và các kiểm tra ca thử, gồm ranh giới route cho tương lai. Phụ thuộc U1, U2, U3 và U4 vì nghiệm thu trọn ca.

Các phần bổ sung cùng thay đổi hai app web/API hiện hữu, không ngụ ý tạo thêm dịch vụ triển khai. Luồng trung tâm không gắn bàn, mã nhận hàng và role riêng là backlog.

## Kế hoạch phân chia

- Approve Plan
- Revise Plan

[Answer]: Approve Plan

## Consolidated Summary Confirmation

- Dùng Turborepo chạy trên Bun, với web và API là hai app trong cùng monorepo, phát hành cùng nhau cho bản demo.
- Chia công việc theo các lát cắt nghiệp vụ, bắt đầu bằng lát cắt một phiên chạy xuyên suốt.
- Web phân biệt route cho tablet tại bàn. Nhân viên tạo QR gắn phiên với bàn để cung cấp quyền đăng nhập.
- Chuẩn bị phân biệt route cho màn hình trung tâm. Luồng đặt không gắn bàn, cấp mã nhận hàng và role đăng nhập riêng nằm trong backlog.

Các quyết định trên đã đúng để tôi lập phương án phân chia công việc chưa?

- Looks correct
- Request changes

[Answer]: Looks correct
