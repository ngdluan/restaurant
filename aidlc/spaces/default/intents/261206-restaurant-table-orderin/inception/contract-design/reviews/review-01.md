## Review

**Verdict:** NOT-READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-07T03:00:10Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261206-restaurant-table-orderin/inception/contract-design/contract-summary.md > C1 — HTTP của ứng dụng | Các thao tác mở phiên, đổi QR, gửi đơn và duyệt checkout chỉ có mã trạng thái, không có requestBody hoặc schema phản hồi. Web không biết truyền bàn, phiên, món hay lựa chọn checkout theo cấu trúc nào. | Xác định trường bắt buộc, kiểu, nội dung phản hồi và lỗi cho từng thao tác, gồm định danh phiên và từng suất món. | New |
| R-02 | Major | aidlc/spaces/default/intents/261206-restaurant-table-orderin/inception/contract-design/contract-summary.md > C1 — HTTP của ứng dụng | Đăng nhập nhân viên, bật/tắt món, đọc và sửa nhận diện quán là luồng MVP nhưng không có endpoint hay hợp đồng dữ liệu. | Bổ sung thao tác, quyền và schema cho đăng nhập, thay đổi trạng thái món và đọc/lưu nhận diện. | New |
| R-03 | Major | aidlc/spaces/default/intents/261206-restaurant-table-orderin/inception/contract-design/contract-summary.md > C2 — SSE và phục hồi | Snapshot sau kết nối lại không có điểm đọc rõ ràng cho hàng đợi bếp hoặc cursor/revision thống nhất. Phát thất bại khi kết nối còn sống chỉ được ghi là cần chốt, nên đơn đã lưu có thể không xuất hiện ở bếp. | Xác định endpoint snapshot, phạm vi quyền, cơ chế phát hiện sự kiện bị bỏ sót và quy tắc đối chiếu sau kết nối lại và lỗi phát. | New |
| R-04 | Major | aidlc/spaces/default/intents/261206-restaurant-table-orderin/inception/contract-design/contract-summary.md > C3–C6 — Dữ liệu chia sẻ | Các trường được liệt kê bằng tên nhưng không có kiểu, cấu trúc item hay giá trị trạng thái; mỗi hợp đồng C3–C6 không xác định đầu vào, đầu ra và lỗi của từng ranh giới. | Quy định schema có kiểu và giá trị cho phiên, đơn, từng suất và checkout, gắn từng ranh giới với thao tác và quyền sở hữu tương ứng. | New |
| R-05 | Major | aidlc/spaces/default/intents/261206-restaurant-table-orderin/inception/contract-design/contract-summary.md > C1 — HTTP của ứng dụng | Có Idempotency-Key nhưng chưa định nghĩa phạm vi, thời gian lưu, kết quả gửi lại và cùng khóa với nội dung khác. Ranh giới ghi nguyên tử giữa xác nhận đơn và khóa checkout chưa có chủ sở hữu hay kết quả cạnh tranh. | Xác định chủ sở hữu giao dịch, thứ tự thắng, quy tắc idempotency và phản hồi khi gửi lại hoặc trùng khóa khác nội dung. | New |

### Validation Tool Results

Không có công cụ kiểm tra được liệt kê trong định nghĩa bước.

### Summary

Hợp đồng đã nhận diện các đường trao đổi chính nhưng thiếu cấu trúc và hành vi lỗi cần thiết để web và API xây độc lập. Phục hồi bếp sau lỗi phát và ranh giới checkout cần được xác định trước khi triển khai.
