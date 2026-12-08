# Đặc tả tương tác

Căn cứ: [phác thảo](../../ideation/rough-mockups/wireframes.md), [luồng](../../ideation/rough-mockups/user-flow.md), [câu chuyện](../user-stories/stories.md), [yêu cầu](../requirements-analysis/requirements.md), [cách làm](../practices-discovery/team-practices.md) và [thiết kế màn hình](./mockups.md).

## Giỏ món

| Trường | Giá trị |
|---|---|
| Thành phần | Giỏ theo phiên, dạng bảng từ đáy hoặc vùng bên phải |
| Phân loại | Hiển thị, nhập số lượng, xác nhận |
| Đầu vào | Mã phiên, các dòng món, trạng thái có thể đặt, số lượng, tổng và trạng thái gửi |
| Trạng thái | Trống, có món, gửi, kết quả chưa rõ, thành công, lỗi, món tạm hết, phiên bị khóa |
| Tương tác | Tăng/giảm, đóng giỏ, xem lại và xác nhận. Thành công dẫn đến đơn tương ứng; nếu xác định chưa nhận, giữ giỏ và cho thử lại. |
| Responsive | Điện thoại: bảng từ đáy. Tablet ngang đủ chỗ: vùng bên phải. |
| Tiếp cận | Nút có tên món và hành động; focus vào bảng khi mở, Escape đóng và trả focus. Thông báo thay đổi bằng chữ và vùng live. |

## Thẻ món và bộ lọc

| Trường | Giá trị |
|---|---|
| Thành phần | Thẻ món, tìm kiếm và nhóm |
| Đầu vào | Tên, mô tả, giá, hình trung tính, khả năng đặt |
| Trạng thái | Đang tải, có kết quả, rỗng, lỗi, tạm hết |
| Tương tác | Tìm theo tên, chọn nhóm, mở chi tiết, thêm món. Tạm hết hiển thị rõ và không cho thêm. |
| Responsive | Danh sách trên màn hình hẹp, lưới linh hoạt khi rộng. |
| Tiếp cận | Ô tìm có nhãn, nút nhóm có trạng thái, ảnh trang trí có mô tả rỗng khi tên món đã hiện. |

## Hàng đợi bếp và giao món

| Trường | Giá trị |
|---|---|
| Thành phần | Thẻ đơn và trạng thái từng món |
| Đầu vào | Mã đơn, phiên, thời điểm, từng món, số lượng, trạng thái và quyền |
| Trạng thái | Rỗng, đang tải, mới nhận, đang chế biến, sẵn sàng, đã phục vụ, mất kết nối |
| Tương tác | Bếp cập nhật đến Sẵn sàng. Phục vụ có quyền xác nhận từng món đã giao. Sau kết nối lại tải trạng thái được phép, mỗi đơn hiện một thẻ. |
| Responsive | Một cột khi hẹp, nhiều cột khi đủ rộng. Thứ tự theo thời điểm nhận. |
| Tiếp cận | Trạng thái có chữ, nút nêu tên món và hành động. Thông báo đơn mới không chiếm focus. |

## Tổng kết checkout

| Trường | Giá trị |
|---|---|
| Thành phần | Trang tổng kết phiên và xác nhận |
| Đầu vào | Phiên, món chưa phục vụ, quyền nhân viên, lựa chọn xử lý và các điều chỉnh |
| Trạng thái | Đang tải, khóa đặt món, cần xử lý món, xem lại, duyệt, hủy, lỗi |
| Tương tác | Bắt đầu checkout khóa đặt món. Nhân viên xem phiên, xác nhận khách chờ/mang về/dừng chế biến, điều chỉnh theo quyền và xem lại trước duyệt. Hủy checkout khôi phục quyền đã cấp. |
| Responsive | Danh sách một cột trên điện thoại, bố cục chi tiết và tổng kết cạnh nhau khi đủ rộng. |
| Tiếp cận | Nhóm lựa chọn có legend, lỗi gắn với mục cần sửa, focus tới thông báo sau lỗi. |
| Còn mở | Quy tắc cho từng lựa chọn, ảnh hưởng giá/bếp và điều kiện duyệt phải chốt trước triển khai. |

## Nhận diện và món

Quản lý có quyền thay tên, logo, địa chỉ và điện thoại rồi lưu. Lỗi lưu giữ dữ liệu đã nhập. Bật/tắt khả năng đặt từng món hiện trạng thái bằng chữ, xác nhận kết quả sau lưu; người thiếu quyền bị từ chối. Danh sách món và biểu mẫu hoạt động với bàn phím và kích thước màn hình hẹp.
