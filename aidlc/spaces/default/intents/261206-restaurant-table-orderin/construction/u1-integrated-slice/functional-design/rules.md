# Quy tắc nghiệp vụ U1

```yaml
rules:
  - { id: BR1.1, statement: Quản lý mở phiên, category: authorization, applies_to: ServiceSession, trigger: mở phiên, logic: "IF không có quyền quản lý THEN từ chối; ELSE tạo phiên đang mở gắn bàn", violation: từ chối không ghi, source: FR1 }
  - { id: BR1.2, statement: Đổi mã QR, category: authorization, applies_to: QrCredential, trigger: đổi QR, logic: "IF mã hợp lệ chưa hết 30 phút và phiên mở THEN cấp quyền đúng phiên; ELSE từ chối", violation: không cấp quyền, source: FR2 }
  - { id: BR1.3, statement: Quyền theo phiên, category: authorization, applies_to: GuestGrant, trigger: đọc hoặc đặt, logic: "IF quyền không hợp lệ hoặc không gắn phiên được yêu cầu THEN từ chối", violation: từ chối truy cập, source: FR12 }
  - { id: BR2.1, statement: Menu cơ bản, category: validation, applies_to: MenuItem, trigger: xem menu, logic: "IF quyền hợp lệ THEN hiển thị tên giá và trạng thái món", violation: từ chối truy cập, source: FR3 }
  - { id: BR2.2, statement: Giỏ hợp lệ, category: validation, applies_to: Order, trigger: xác nhận, logic: "IF giỏ rỗng hoặc số lượng không nguyên dương hoặc món không còn bán THEN từ chối và giữ giỏ", violation: nêu món hoặc lỗi dữ liệu, source: FR4 }
  - { id: BR2.3, statement: Xác nhận đơn, category: constraint, applies_to: Order, trigger: xác nhận, logic: "IF quyền và phiên hợp lệ THEN ghi đơn các dòng và kết quả chống trùng nguyên tử trước khi xác nhận", violation: báo lỗi không báo thành công, source: FR4 }
  - { id: BR2.4, statement: Gửi lại an toàn, category: constraint, applies_to: Submission, trigger: gửi hoặc đối chiếu, logic: "IF cùng phiên cùng khóa cùng nội dung THEN trả đơn cũ; IF cùng khóa khác nội dung THEN xung đột; ELSE tạo một đơn", violation: không tạo thêm đơn, source: FR9 }
  - { id: BR3.1, statement: Bếp tiếp nhận, category: authorization, applies_to: Order, trigger: mở hàng đợi, logic: "IF nhân viên bếp hợp lệ THEN đọc đơn đã lưu theo thời gian và nhận thông báo cập nhật", violation: từ chối truy cập, source: FR11 }
  - { id: BR3.2, statement: Đồng bộ lại, category: policy, applies_to: Order, trigger: kết nối lại hoặc đồng bộ định kỳ, logic: "IF bếp có quyền THEN tải lại ảnh chụp đơn đã lưu và thay thế danh sách theo định danh", violation: báo mất kết nối và thử lại, source: FR11 }
  - { id: BR4.1, statement: Chạy và kiểm tra local, category: policy, applies_to: môi trường, trigger: chuẩn bị demo, logic: "IF phiên bản và phụ thuộc được cài THEN lệnh khởi động và kiểm tra được chạy theo hướng dẫn", violation: hiển thị lỗi, source: NFR4 }
  - { id: BR4.2, statement: Ghi log an toàn, category: policy, applies_to: lỗi hệ thống, trigger: lỗi gửi đơn hoặc cập nhật, logic: "IF ghi lỗi THEN ghi mã lỗi và tương quan không ghi mã QR hoặc quyền", violation: loại bỏ dữ liệu nhạy cảm, source: NFR5 }
```

| Nhóm | Nội dung |
|---|---|
| BR1 | Mở phiên, QR và quyền theo phiên |
| BR2 | Giỏ hợp lệ, ghi đơn nguyên tử và gửi lại an toàn |
| BR3 | Hàng đợi bếp và đồng bộ lại |
| BR4 | Chạy local và log an toàn |

