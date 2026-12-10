# Yêu cầu quan sát — U2 `u2-staff-shop-floor`

Nguồn: NFR14 và NFR7 trong `requirements.md`; nền quan sát của U1 (NFR14.4, NFR14.5, NFR7.3). Mã số nối tiếp mã của U1.

Nhật ký JSON ra stdout, trường chuẩn, tên route dạng mẫu và lọc giá trị bí mật đã có từ U1 và áp dụng nguyên cho các route của U2.

| ID | Yêu cầu | Đo |
|---|---|---|
| NFR14.8 | Mỗi thao tác quản trị thành công ghi một dòng nhật ký mức info gồm: người thao tác (`staffAccountId`), loại hành động (tạo tài khoản, đổi vai trò, khóa, mở khóa, đặt lại mật khẩu, sửa quán, đổi hoặc bỏ logo, tạo, sửa, xóa hoặc lưu trữ bàn), mã đối tượng và `requestId`. Thao tác bị từ chối vì quyền hay ràng buộc ghi cùng mức với các lỗi 4xx khác của U1 (NFR14.5, mức info) kèm mã lỗi. | Test: gọi từng thao tác rồi kiểm dòng nhật ký |
| NFR14.9 | Nhật ký của U2 không chứa mật khẩu, `newPassword`, nội dung hay tên file gốc của logo, số điện thoại hay địa chỉ của quán. Với đổi vai trò, ghi vai trò cũ và mới. | Test: quét nhật ký sau chuỗi thao tác có dữ liệu giả; nằm trong NFR7.3 |
| NFR14.10 | Heartbeat SSE đóng một kênh vì mất quyền (khóa hoặc đổi vai trò) ghi một dòng info có lý do (`locked` hoặc `role-changed`) để giải thích vì sao thiết bị mất kết nối. | Test với đồng hồ giả |

Không thêm số đo hay cảnh báo riêng cho U2; các số đo và ngưỡng của U1 đủ cho quy mô này.
