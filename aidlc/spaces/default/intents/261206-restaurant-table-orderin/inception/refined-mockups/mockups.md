# Thiết kế màn hình MVP đặt món

Căn cứ: [phác thảo](../../ideation/rough-mockups/wireframes.md), [luồng](../../ideation/rough-mockups/user-flow.md), [câu chuyện](../user-stories/stories.md), [yêu cầu](../requirements-analysis/requirements.md), [cách làm](../practices-discovery/team-practices.md), [quyết định giao diện](./refined-mockups-questions.md). Mẫu tham khảo: [màn hình gọi món](../../../../../../../docs/design/customer-ordering-stitch..html).

## Khách trên điện thoại

Màn hình 360–767 CSS px, nền sáng ấm, chữ đậm dễ đọc. Thanh trên hiển thị logo, tên quán và mã phiên; bên dưới là tìm kiếm có nhãn, nhóm món cuộn ngang và danh sách món. Mỗi thẻ có hình trung tính, tên, mô tả ngắn, giá và nút thêm. Món tạm hết giữ nhãn “Tạm hết” thay cho nút thêm.

Thanh giỏ cố định phía dưới hiển thị số món và tổng tạm tính. Chạm mở bảng từ đáy với mã phiên, từng dòng món, nút tăng giảm, tổng và “Xác nhận gửi món”. Đóng bảng trở lại vị trí menu. Màn hình “Đơn của phiên” hiện từng món và trạng thái.

## Khách trên tablet ngang

Khi đủ chỗ, menu bên trái và giỏ thường trực bên phải. Các thẻ món hiển thị hai hoặc ba cột tùy chiều rộng thực tế. Giỏ luôn ghi mã phiên, số lượng, tổng và nút xác nhận. Khi nội dung không đủ chỗ cho hai vùng dễ thao tác, trở về bố cục một cột với bảng giỏ.

## Nhân viên

| Màn hình | Thành phần và thứ bậc |
|---|---|
| Bàn và phiên | Bàn 1 chứa hai dòng phiên 1-A, 1-B, mỗi dòng có trạng thái, QR và thao tác được quyền. |
| Đặt hộ | Chọn phiên đang mở, hiện nhãn “Đặt hộ” cùng mã phiên trong menu và giỏ. |
| Bếp | Hàng đợi theo thời điểm nhận. Thẻ đơn hiện mã phiên, thời điểm, từng món, số lượng, trạng thái và thao tác tiếp theo. |
| Phục vụ | Danh sách món sẵn sàng theo phiên, thao tác xác nhận từng món đã giao. |
| Checkout | Trang tổng kết phiên hiện mã phiên, các món chưa phục vụ, lựa chọn chờ, mang về, dừng chế biến và bước xem lại trước khi duyệt. Quy tắc điều chỉnh và điều kiện duyệt từng lựa chọn còn chờ thiết kế nghiệp vụ. |
| Quản lý món | Danh sách menu mẫu, trạng thái bằng chữ và điều khiển bật/tắt từng món. |
| Nhận diện | Trường tên, logo, địa chỉ, số điện thoại, xem trước và lưu. |

## Trạng thái cần thể hiện

- QR hết hạn: giải thích mã không còn cấp quyền mới, hướng dẫn liên hệ nhân viên.
- Checkout bắt đầu: phiên khóa đặt món. Nếu hủy, khôi phục quyền đã cấp, dù QR ban đầu hết hạn.
- Món tạm hết: đánh dấu món trong giỏ, giữ lựa chọn khác và cho sửa.
- Đang gửi: giữ giỏ, tránh bấm lặp. Khi kết quả chưa rõ, đối chiếu trước khi cho thử lại.
- Mất kết nối: thông báo đang kết nối lại, giữ vị trí và đồng bộ dữ liệu được phép.
- Checkout có món chưa phục vụ: hiển thị các lựa chọn nhưng không giả định tác động lên giá hoặc bếp trước khi quy tắc được duyệt.
