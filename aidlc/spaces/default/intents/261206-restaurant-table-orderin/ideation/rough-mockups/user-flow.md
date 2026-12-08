# Luồng thao tác trong ca demo

Các luồng dựa trên [mục tiêu MVP](../intent-capture/intent-statement.md), [phạm vi](../scope-definition/scope-document.md) và [backlog](../scope-definition/intent-backlog.md). Mã màn hình tham chiếu [bản phác thảo](./wireframes.md).

## Luồng chính

```text
+-----------------------------------------+
| Quan ly mo phien 1-A va 1-B             |
|              v                          |
| Khach quet QR va chon mon               |
|              v                          |
| Khach kiem tra phien va gui don         |
|              v                          |
| Bep nhan don va cap nhat trang thai     |
|              v                          |
| Khach xem don trong phien cua minh      |
|              v                          |
| Nguoi co quyen checkout tung phien      |
+-----------------------------------------+
```

Quản lý mở hai phiên riêng trên cùng bàn. Khách mở bằng QR, chọn món, kiểm tra phiên rồi xác nhận. Bếp xử lý và khách xem trạng thái. Người có quyền checkout từng phiên.

| Bước | Màn hình | Điều người dùng nhìn thấy |
|---|---|---|
| 1. Mở 1-A và 1-B | QL-01 | Hai dòng phiên trên bàn 1. Mỗi dòng có QR và trạng thái riêng. |
| 2. Quét QR theo phiên | KH-01 → KH-02 | Logo, tên quán và mã phiên xác định được ngay trước khi thêm món. |
| 3. Kiểm tra giỏ và xác nhận | KH-03 | Mã phiên, món và số lượng. Chỉ xác nhận gửi sau khi khách bấm nút. |
| 4. Tiếp nhận và cập nhật | BE-01 → KH-04 | Hàng đợi bếp nhận đơn đúng phiên. Khách thấy xác nhận gửi và trạng thái của phiên mình. |
| 5. Checkout | QL-01 theo thẩm quyền đã được cấp | Hộp xác nhận nêu phiên đích. Sau checkout 1-A, người đang đặt ở 1-A thấy phiên kết thúc, trong khi 1-B còn hoạt động nếu quyền còn hiệu lực. |

## Luồng đặt hộ và quản lý

- **Đặt hộ.** Nhân viên có quyền vào NV-01 rồi mở PV-01, chọn phiên đang mở, thêm món và xác nhận. Luôn thấy mã phiên đích ở giỏ. Bếp nhận qua cùng hàng đợi như đơn khách tự đặt.
- **Món tạm hết.** Quản lý mở QL-02, chọn món và tắt khả năng đặt. Menu cập nhật tình trạng. Nếu giỏ chứa món đã tắt, khách được đưa về bước xem lại giỏ với dòng cần chỉnh.
- **Đổi nhận diện.** Quản lý mở QL-03, chỉnh tên, logo và thông tin cơ bản, xem trước rồi lưu. Khách thấy bản nhận diện đã lưu khi tải lại màn hình dùng thông tin quán.

## Nhánh cần thử

| Nhánh | Kết quả từ góc nhìn người dùng |
|---|---|
| Quét QR hết hạn khi phiên vẫn mở | KH-01 giải thích mã hết hạn và chỉ dẫn nhờ phục vụ. Mã hết hạn không mở quyền đặt mới. |
| Phục vụ thiếu quyền đặt hộ | Không thể xác nhận đặt hộ. Màn hình nêu thiếu quyền mà không tiết lộ thông tin phiên ngoài quyền truy cập. |
| Quản lý tắt món sau khi khách thêm vào giỏ | Hệ thống báo món tạm hết ở KH-03. Các dòng còn lại vẫn giữ để khách sửa giỏ. |
| Gián đoạn khi xác nhận hoặc khi xem trạng thái | Giỏ giữ lựa chọn trong lúc xác minh kết quả gửi. Hàng đợi bếp và phần trạng thái bắt kịp dữ liệu sau khi nối lại. |
| Một phiên đã đóng, phiên kia vẫn mở | Tài khoản hoặc QR gắn với phiên đã đóng không tạo thêm đơn. Hai mã phiên và trạng thái hiển thị riêng cho nhân viên. |

## Điều hướng

- **Khách** đi từ QR đến menu, chi tiết món, giỏ và đơn của phiên. Giỏ mobile mở từ menu và quay lại đúng vị trí. Tablet ngang giữ giỏ cạnh menu.
- **Nhân viên** vào vùng làm việc theo quyền. Quản lý có bàn và phiên, menu mẫu và nhận diện. Phục vụ có đặt hộ. Bếp có hàng đợi đơn.
- **Thiết kế tiếp theo** sẽ làm rõ tên trạng thái và hành vi checkout khi còn đơn đang xử lý. Các trường dữ liệu nhận diện cùng các quy tắc hiệu lực QR sẽ được chi tiết hóa trong phần yêu cầu.
