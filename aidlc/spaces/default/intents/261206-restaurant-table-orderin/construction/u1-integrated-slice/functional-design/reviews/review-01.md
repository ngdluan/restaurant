## Review

**Verdict:** NOT-READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-07T08:30:41Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261206-restaurant-table-orderin/construction/u1-integrated-slice/functional-design/entities.md > StaffAccount; functional-spec.md > Hợp đồng U1 | Đăng nhập nhận tên tài khoản và mật khẩu nhưng StaffAccount chỉ có id, role và credentialHash; không có tên đăng nhập hay quy tắc ánh xạ tên vào tài khoản, nên không xác định được tài khoản để kiểm tra mật khẩu. | Bổ sung định danh đăng nhập duy nhất, chuẩn hóa và cách tra cứu tài khoản mẫu trong mô hình và luồng xác thực. | New |
| R-02 | Major | aidlc/spaces/default/intents/261206-restaurant-table-orderin/construction/u1-integrated-slice/functional-design/functional-spec.md > Luồng và trạng thái, Hợp đồng U1 | Quản lý phải chọn bàn để mở phiên, nhưng hợp đồng U1 chỉ nhận tableId và không có cách lấy danh sách bàn hay tableId từ giao diện; dữ liệu mẫu không quy định ID có thể sử dụng. | Định nghĩa cách giao diện quản lý lấy danh sách bàn được phép cùng ID và nhãn, hoặc đặc tả rõ một bàn mẫu cố định được cung cấp cho màn hình. | New |
| R-03 | Major | aidlc/spaces/default/intents/261206-restaurant-table-orderin/construction/u1-integrated-slice/functional-design/functional-spec.md > Hợp đồng U1 | API tạo liên kết QR nhưng không xác định nguồn địa chỉ truy cập cho thiết bị khác. Địa chỉ localhost của máy chạy demo không trỏ tới máy đó khi khách quét bằng điện thoại, khiến luồng U1 không thực hiện được giữa hai thiết bị. | Quy định cấu hình địa chỉ web công khai trong mạng local, cách API tạo liên kết QR từ cấu hình đó, và kiểm chứng điện thoại truy cập được trước khi đổi quyền. | New |

### Validation Tool Results

| Công cụ | Kết quả | Diễn giải |
|---|---|---|
| sensor-traceability | PASS; không có gap, orphan hoặc target không hợp lệ | Kiểm tra truy vết hình thức đạt; các thiếu sót ở trên thuộc khả năng triển khai luồng. |

### Summary

Cần chốt danh tính đăng nhập, cách chọn bàn và địa chỉ QR trong mạng local để luồng một phiên chạy được trên các thiết bị.
