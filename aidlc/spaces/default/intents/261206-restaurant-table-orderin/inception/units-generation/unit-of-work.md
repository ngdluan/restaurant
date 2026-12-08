# Các phần việc của MVP

Nguồn: [thành phần](../domain-design/components.md), [quyết định](../domain-design/decisions.md), [yêu cầu](../requirements-analysis/requirements.md), [câu chuyện](../user-stories/stories.md), [màn hình](../refined-mockups/mockups.md) và [tương tác](../refined-mockups/interaction-spec.md).

Mỗi phần được gắn kind `service` vì phát triển chức năng của bộ web/API chạy chung. Tất cả dùng hai app trong cùng Turborepo chạy trên Bun, không tạo dịch vụ phát hành mới cho mỗi phần.

| Unit ID | Directory | Kind | Phạm vi | Độ phức tạp |
|---|---|---|---|---|
| U1 | u1-integrated-slice | service | Nền Turborepo và lát cắt một phiên | XL |
| U2 | u2-session-access | service | Hai phiên, QR và quyền | L |
| U3 | u3-service-workflow | service | Đặt hộ, menu và bếp | L |
| U4 | u4-checkout | service | Checkout theo phiên | XL |
| U5 | u5-venue-and-trial | service | Nhận diện và ca thử | L |

## U1 — Nền Turborepo và lát cắt một phiên

Tạo hai app web/API, dữ liệu mẫu, màn quản lý mở một phiên, QR, menu và giỏ khách, xác nhận đơn, SQLite và màn bếp nhận đơn SSE. Lệnh kiểm chứng chạy luồng thực qua web/API và dữ liệu lưu. Gồm lệnh kiểm tra dùng local và CI.

Đóng gói: dùng chung web/API; không triển khai độc lập. Thư mục Construction: `u1-integrated-slice`.

## U2 — Hai phiên, QR và quyền

Mở và quản lý 1-A/1-B, tạo/xem QR theo phiên, route tablet tại bàn, xác thực nhân viên và phân quyền khách, khóa phiên và cô lập dữ liệu. Giao diện bàn/phiên và trạng thái QR hết hạn.

Đóng gói: dùng chung web/API; không triển khai độc lập. Thư mục Construction: `u2-session-access`.

## U3 — Đặt hộ, menu và bếp

Màn phục vụ đặt hộ, quản lý bật/tắt món, hàng đợi bếp theo thời gian, trạng thái từng suất món và xác nhận giao bởi phục vụ. Khách theo dõi đơn đúng phiên; SSE và phục hồi sau kết nối lại.

Đóng gói: dùng chung web/API; không triển khai độc lập. Thư mục Construction: `u3-service-workflow`.

## U4 — Checkout theo phiên

Màn tổng kết và xác nhận checkout, khóa/hủy/duyệt theo quyền, xử lý chờ, mang về hoặc dừng theo từng món; đảm bảo tính nhất quán đồng thời và giữ bếp hoạt động sau checkout. Chi tiết mang về và thay đổi từng suất phải duyệt trong thiết kế nghiệp vụ.

Đóng gói: dùng chung web/API; không triển khai độc lập. Thư mục Construction: `u4-checkout`.

## U5 — Nhận diện và ca thử

Màn cài đặt tên, logo, địa chỉ, điện thoại, tối ưu giao diện điện thoại/tablet và chuẩn bị nghiệm thu HTTPS. Cấu trúc route dành chỗ cho tương lai, không kích hoạt luồng đặt trung tâm.

Đóng gói: dùng chung web/API; không triển khai độc lập. Thư mục Construction: `u5-venue-and-trial`.

## Ranh giới chung

Danh tính nhân viên và quyền phiên được kiểm tra phía máy chủ. SQLite là nguồn trạng thái. Bắt đầu checkout và xác nhận đơn cần ranh giới nguyên tử, SSE cần cơ chế phục hồi khi phát thất bại, và hai suất cùng món cần được xử lý riêng. Các rủi ro đã ghi trong review kiến trúc phải được đặc tả, kiểm thử trước khi triển khai phần liên quan.

Màn hình trung tâm không gắn bàn, mã nhận hàng và vai trò riêng thuộc backlog theo [quyết định phân chia](./units-generation-questions.md).
