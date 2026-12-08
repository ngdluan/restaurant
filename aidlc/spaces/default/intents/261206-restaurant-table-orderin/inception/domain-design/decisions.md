# Quyết định thiết kế nghiệp vụ

Cơ sở: [yêu cầu](../requirements-analysis/requirements.md), [câu chuyện](../user-stories/stories.md), [cách làm](../practices-discovery/team-practices.md) và [danh mục thành phần](./components.md).

## ADR-001: Phân biệt bàn, phiên và đơn

**Context:** Hai nhóm dùng chung bàn, checkout độc lập và bếp có thể tiếp tục xử lý sau khi phiên đóng.

**Decision:** Venue sở hữu bàn; Sessions sở hữu phiên và quyền khách; Orders sở hữu đơn và từng món.

**Consequences:** Bảo vệ ranh giới phiên và giữ đơn sau checkout. Cần bảo đảm thao tác đồng thời nhất quán và kiểm thử thu hồi quyền.

**Alternatives Rejected:** Gộp phiên và đơn giúp đơn giản một số giao dịch nhưng gắn vòng đời quyền QR với đơn và giảm khả năng thay đổi độc lập. Tham chiếu bàn trực tiếp từ đơn không đủ để phân biệt 1-A và 1-B.

**Security and compliance:** Quyền phải được kiểm tra theo phiên ở phía tin cậy; dữ liệu demo dùng dữ liệu mẫu.

## ADR-002: Trạng thái từng món và checkout

**Context:** Món trong một đơn có thể được phục vụ khác thời điểm; khách chọn chờ, mang về hoặc dừng chế biến theo từng món.

**Decision:** Orders giữ trạng thái và quyết định từng món. Món dừng chế biến bị hủy khỏi tổng và báo bếp; món chọn chờ tiếp tục được bếp xử lý sau checkout. Những chi tiết chưa được xác nhận giữ mở.

**Consequences:** Hỗ trợ các lựa chọn khác nhau trong cùng đơn; cần lưu lịch sử điều chỉnh và kiểm tra quyền. Tác động cụ thể của lựa chọn mang về cần quyết định tiếp.

**Alternatives Rejected:** Trạng thái duy nhất cho toàn đơn không thể biểu diễn món đã giao và món còn chế biến; xóa đơn khi checkout làm mất việc cần xử lý.

**Security and compliance:** Chỉ nhân viên có quyền được điều chỉnh và duyệt; lưu dấu thay đổi để đối chiếu.

## ADR-003: Đồng bộ trạng thái và thông báo

**Context:** Bếp và khách cần cập nhật qua SSE, trong khi kết nối có thể gián đoạn.

**Decision:** Lưu trạng thái nghiệp vụ trước, phát thông báo sau khi ghi thành công; khi nối lại, giao diện lấy dữ liệu có quyền từ nguồn đã lưu.

**Consequences:** Có thể phục hồi sau mất kết nối và tránh xem thông báo là bằng chứng ghi thành công. Cần thiết kế cơ chế đối chiếu và kiểm thử trùng, mất hoặc đảo thứ tự.

**Alternatives Rejected:** Chỉ dựa vào sự kiện không đủ phục hồi sau mất kết nối; chỉ làm mới thủ công không đáp ứng nhu cầu cập nhật SSE.

**Security and compliance:** Giới hạn luồng và dữ liệu đồng bộ theo quyền; không đưa QR bí mật vào thông báo hoặc log.
