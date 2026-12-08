# Phác thảo giao diện MVP đặt món tại bàn

[Mục tiêu MVP](../intent-capture/intent-statement.md), [phạm vi](../scope-definition/scope-document.md), [backlog](../scope-definition/intent-backlog.md) và [quyết định phác thảo](./rough-mockups-questions.md) xác định các màn hình cần có. [Mẫu gọi món](../../../../../../../docs/design/customer-ordering-stitch..html) là tham chiếu cho bố cục hai vùng trên tablet. [Mẫu trợ lý](../../../../../../../docs/design/customer-ai-assist-stitch.html) được giữ làm tham chiếu khi triển khai AI tư vấn sau bản đầu.

## Khách đặt món

### Điện thoại

```text
+------------------------------+------------------------------+
| Logo quan     Phien 1-A      | Phien 1-A        Dong gio    |
| Tim mon                      | Com ga             1         |
| Tat ca   Mon chinh   Nuoc    | Canh rau           1         |
| Com ga                Them   | Tong tam tinh                |
| Canh rau              Them   | Quay lai menu                |
| Xem don cua phien            | Xac nhan gui don             |
| Gio 2 mon           Mo gio   |                              |
+------------------------------+------------------------------+
```

Bên trái là menu. Nút ở đáy hiển thị số món và mở giỏ từ dưới lên như hình bên phải. Khi đóng giỏ, khách trở lại đúng vị trí trong menu. Mã phiên xuất hiện ở đầu menu và trong giỏ trước nút xác nhận. Chạm tên món để xem chi tiết. Nút thêm đặt cạnh tên và giá để khách có thể chọn nhanh.

### Tablet ngang

```text
+--------------------------------------------+---------------------------+
| Logo quan       Phien 1-A       Xem don    | Gio cua phien 1-A         |
| Tim mon                                    | Com ga                 1  |
| Tat ca     Mon chinh     Nuoc              | Canh rau               1  |
| Com ga                 Canh rau            | Tong tam tinh             |
| Gia    Them            Gia    Them         | Xac nhan gui don          |
| Bun bo                 Tra da              |                           |
| Gia    Them            Gia    Them         |                           |
+--------------------------------------------+---------------------------+
```

Bên trái là menu và bộ lọc. Bên phải là giỏ thường trực với mã phiên, số lượng, tổng tạm tính và nút xác nhận. Trình tự và nội dung xác nhận giống màn hình điện thoại. Liên kết xem đơn mở phần đơn đã gửi của phiên hiện tại.

## Màn hình cần có và điểm vào bằng bàn phím

| Màn hình | Nội dung và thao tác chính | Tiếp cận |
|---|---|---|
| KH-01. Mở QR | Khi đang kiểm tra, hiện trạng thái chờ. QR hợp lệ đưa đến đúng menu. QR quá hạn hoặc phiên đã đóng có thông báo riêng và chỉ dẫn liên hệ phục vụ. | H1 “Đặt món tại bàn” trong main, có vùng thông báo trạng thái. Điểm vào là thao tác thử lại nếu có. |
| KH-02. Menu và chi tiết món | Tên quán, phiên hiện tại, ô tìm kiếm, nhóm món, thẻ món và nút giỏ. Chi tiết gồm tên, mô tả và giá. Món tạm hết có nhãn riêng. | Header và main. H1 “Menu”, H2 theo nhóm, H3 tên món. Điểm vào là liên kết bỏ qua đến menu, rồi tới ô tìm kiếm có nhãn. |
| KH-03. Giỏ và xác nhận | Phiên, món, số lượng, tổng tạm tính và nút xác nhận. Điện thoại dùng bảng mở từ đáy. Tablet ngang hiển thị giỏ cạnh menu. | H2 “Giỏ món” trong bảng hoặc vùng bổ trợ. Khi mở bảng, chuyển focus vào tiêu đề hoặc nút đóng. Escape đóng bảng và trả focus về nút giỏ. |
| KH-04. Đơn của phiên | Xác nhận gửi, mã đơn và trạng thái từng đơn thuộc phiên. Trạng thái nối lại hiện tách khỏi thông báo đơn. | H1 “Đơn của phiên” trong main, H2 theo đơn. Điểm vào là tiêu đề, dùng thông báo lịch sự cho thay đổi quan trọng. |
| NV-01. Nhân viên vào ứng dụng | Màn hình vào theo danh tính thử của nhân viên và vùng làm việc tương ứng với quyền. | H1 “Nhân viên” trong main. Điểm vào là trường định danh có nhãn. |
| QL-01. Bàn và phiên | Thẻ bàn 1 có hai dòng độc lập 1-A/1-B, mỗi dòng hiện trạng thái phiên. Mở phiên, xem QR và thao tác theo quyền. Xác nhận checkout nêu rõ mã phiên bị đóng. | H1 “Bàn và phiên” trong main, H2 theo bàn, H3 theo phiên. Điểm vào là nút mở phiên hoặc điều khiển chọn phiên. |
| PV-01. Đặt hộ | Chọn đúng phiên đang mở, rồi dùng menu và giỏ với nhãn “Đặt hộ phiên 1-A” hoặc “1-B” ở chỗ xác nhận. | Header và main, H1 “Đặt hộ”, H2 cho giỏ. Điểm vào là bộ chọn phiên có nhãn. |
| BE-01. Hàng đợi bếp | Một danh sách theo thời điểm nhận. Mỗi thẻ có mã phiên, thời điểm, món và số lượng, trạng thái hiện tại, thao tác tiếp theo. Ví dụ, thẻ 1-A có chữ “Mới nhận”. | H1 “Hàng đợi bếp” trong main, H2 cho thẻ đơn. Tab vào thao tác của từng thẻ. Đơn mới được thông báo mà không lấy focus. |
| QL-02. Menu mẫu | Tìm theo tên món, xem có đang nhận đặt hay không, bật hoặc tắt theo từng món. Phản hồi sau lưu đặt gần thao tác. | H1 “Menu mẫu” trong main, H2 cho nhóm. Điểm vào là tìm kiếm, điều khiển có tên món kèm trạng thái bằng chữ. |
| QL-03. Nhận diện quán | Các trường tên, logo, thông tin hiển thị, phần xem trước và nút lưu. | H1 “Nhận diện quán” và H2 “Xem trước” trong main. Điểm vào là trường tên quán có nhãn. |

## Trạng thái và cách phục hồi

| Trạng thái | Phản hồi và đường tiếp tục |
|---|---|
| Đang tải | Menu hiển thị trạng thái tải. Giỏ xác nhận hiện “Đang gửi” và không cho bấm lại trong khi chờ kết quả. |
| Không có kết quả | Tìm kiếm rỗng có nút xóa bộ lọc, giỏ trống dẫn về menu, bếp trống hiện “Chưa có đơn”. |
| Menu đã đổi | Nếu món chuyển sang tạm hết lúc khách đang có trong giỏ, đánh dấu dòng bị ảnh hưởng, giữ các món còn lại và cho sửa giỏ trước khi xác nhận lại. |
| Chưa biết kết quả gửi | Thông báo đang đối chiếu với đơn của phiên để khách không cần gửi lại ngay. Giữ giỏ cho đến khi xác định kết quả. |
| QR hết hạn hoặc phiên đã checkout | Thông báo phân biệt mã hết hạn với phiên kết thúc. Khách mới quét mã hết hạn được hướng dẫn nhờ phục vụ cấp quyền hợp lệ. Phiên đã kết thúc không hiện thao tác đặt món. |
| Mất kết nối trạng thái | Hiện “Đang kết nối lại” trên phần theo dõi hoặc hàng đợi. Khi dữ liệu đồng bộ lại, bỏ thông báo và giữ chỗ đang thao tác nếu còn hợp lệ. |
| Thiếu quyền hoặc lưu lỗi | Giải thích ngắn, giữ dữ liệu người dùng đã nhập khi có thể và nêu thao tác tiếp theo. |

Nhãn chữ đi kèm mọi trạng thái. Các nút xác nhận, đóng giỏ và tăng giảm số lượng dùng được với chạm và bàn phím. Lời giải thích QR tách khỏi bộ đếm vì thời hạn cụ thể sẽ được chốt ở phần yêu cầu.
