# Ánh xạ hệ thống giao diện

Căn cứ: [phác thảo](../../ideation/rough-mockups/wireframes.md), [luồng](../../ideation/rough-mockups/user-flow.md), [câu chuyện](../user-stories/stories.md), [yêu cầu](../requirements-analysis/requirements.md), [cách làm](../practices-discovery/team-practices.md), [mockup](./mockups.md).

| Nhu cầu | Thành phần dự kiến từ shadcn/ui | Ghi chú |
|---|---|---|
| Hành động | Button | Nhãn rõ nghĩa, kích thước chạm phù hợp. |
| Giỏ điện thoại | Sheet | Có tiêu đề, nút đóng, quản lý focus. |
| Giỏ tablet và thẻ món | Card | Giữ mã phiên và thông tin giá gần thao tác. |
| Tìm kiếm và nhận diện | Input, Label | Nhãn hiển thị, thông báo lỗi gắn trường. |
| Nhóm món | Tabs hoặc Toggle Group | Chọn mẫu phù hợp ngữ nghĩa sau khi kiểm thử bàn phím. |
| Xác nhận checkout | Radio Group, Alert Dialog | Trang tổng kết dùng nhóm lựa chọn, hộp xác nhận chỉ dùng cho thao tác duyệt. |
| Trạng thái và lỗi | Badge, Alert | Kèm chữ, không dùng màu làm tín hiệu duy nhất. |
| Bật/tắt món | Switch | Nhãn bao gồm tên món và trạng thái. |

## Token đề xuất để kiểm thử

Nền sáng ấm, chữ gần đen, màu nhấn xanh đậm, màu lỗi đỏ đậm; khoảng cách theo bội số 4 CSS px. Bộ màu cụ thể và ảnh hưởng của nhận diện quán cần kiểm thử tương phản trước khi chốt. Kiểu chữ ưu tiên phông hệ thống hỗ trợ tiếng Việt. Không coi token đề xuất là đo lường đã đạt.
