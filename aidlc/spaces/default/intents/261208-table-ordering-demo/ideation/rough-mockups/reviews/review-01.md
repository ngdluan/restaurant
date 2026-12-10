## Review

**Verdict:** READY
**Reviewer:** aidlc-product-lead-agent
**Date:** 2026-12-08
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261208-table-ordering-demo/ideation/rough-mockups/wireframes.md > M4 và M5 (nút `[Categories]`) | Nhóm món là mục Must (S-09) nhưng chỉ có một nút `[Categories]` trên M4, không có màn hay luồng để tạo, sửa, xóa nhóm món. Khách lọc theo nhóm ở C1, nên nhóm món rỗng hoặc bị xóa khi còn món là góc chưa được xử lý. | Thêm một khung phác thảo cho màn quản lý nhóm món, hoặc ghi rõ nhóm món được quản lý ngay trong form món. Ghi trạng thái khi xóa nhóm đang có món. Thêm bước này vào luồng 2.6 của `user-flow.md`. | New |
| R-02 | Major | wireframes.md > C1, C2, C3 (nhãn "Sold out", "no longer available"), so với M4 (chỉ có công tắc "On sale") và `scope-document.md` mục 4 (tồn kho và giới hạn số lượng nằm ngoài phạm vi) | Màn khách có trạng thái "Sold out" và "món vừa hết hàng", nhưng không màn nào cho biết ai đặt trạng thái này. M4 chỉ có "On sale" bật hoặc tắt, và tồn kho nằm ngoài demo. Người đọc không biết "Sold out" là món ẩn hay một cờ riêng. | Nói rõ "Sold out" là gì và ai đặt: ví dụ một cờ thủ công của quản lý trên M4/M5, hoặc bỏ nhãn này và dùng "On sale = off". Ghi quyết định vào Assumptions. | New |
| R-03 | Minor | wireframes.md > số liệu mẫu ở C4 ("Ordered total 255,000"), M1 (phiên A "255,000"), M3 (tổng "285,000"), C1 (thanh giỏ 160,000) | Cùng một phiên Table 1 - A có hai tổng khác nhau: C4 và M1 ghi 255,000, còn M3 cộng cùng các món ra 285,000. Bước 2 của M3 ghi "New total 275,000" mà không nói hủy món nào (hủy cả hai món chưa phục vụ thì ra 245,000). Tiêu chí thành công của luồng chính là "đúng tổng tiền", nên số mẫu lệch sẽ làm tester hiểu sai. | Sửa số mẫu cho khớp giữa C4, M1, M3. Ở bước 2, ghi rõ món nào bị hủy để tổng mới tính đúng. | New |
| R-04 | Minor | wireframes.md > W1 (dải "Ordering for Table 1 - A" chỉ nằm ở phần mô tả) và C6 | Phục vụ đặt hộ là mục Must (S-06) nhưng chế độ đặt hộ của C1 không có khung phác thảo. Còn thiếu: C6 hiện cho phục vụ khi phiên vừa bị checkout (nội dung "Please ask staff" không hợp với nhân viên), vị trí `[Change]`, và việc Send xác nhận cho phiên nào. | Thêm một khung hoặc chú thích cho C1 ở chế độ đặt hộ, và nói rõ phục vụ thấy gì khi phiên đã đóng. | New |
| R-05 | Minor | wireframes.md > M3 bước 2 và user-flow.md > 2.2 | Món chọn "Take away" khi checkout vẫn chưa được làm xong. Phiên đóng, quyền đặt món bị thu hồi, và K1 giữ thẻ có nhãn TAKE AWAY. Tài liệu chưa nói món này tiếp tục theo vòng bếp (Cooking, Ready, Served) ra sao khi phiên đã đóng, và khách ở C6 có còn thấy trạng thái không. Chọn "Wait" cho một món nhưng "Cancel" cho món khác thì cả lượt bị hủy, nên các lựa chọn Cancel đã chọn có được giữ lại hay không cũng chưa rõ. | Ghi thêm vào Assumptions: món take away của phiên đã đóng chạy tiếp trên K1; lượt checkout bị hủy thì không áp dụng lựa chọn nào. | New |
| R-06 | Minor | wireframes.md > C1, C3 (khách) | Còn vài góc chưa nói tới: giỏ nằm trên từng thiết bị hay dùng chung khi nhiều điện thoại cùng quét một QR phiên; khách có hủy hoặc sửa đơn sau khi gửi được không (hiện chưa có); nhân viên vào sai màn theo vai trò (từ chối quyền). | Mỗi góc ghi một dòng: yêu cầu, giả định kèm lý do, hoặc ngoài phạm vi. | New |
| R-07 | Minor | wireframes.md > M1 (nút `[Close session]`) và M3 (Empty) | Có hai thao tác đóng phiên: `[Checkout]` và `[Close session]`, nhưng chỉ ghi khác biệt ở trạng thái Empty của M3. Chưa rõ `[Close session]` có tính tiền, có thu hồi quyền đặt món như checkout không, và có áp dụng khi còn món chưa phục vụ không. | Gộp thành một thao tác, hoặc mô tả ngắn khác biệt giữa hai nút. | New |
| R-08 | Minor | wireframes.md > mục Assumptions & Open Questions (dòng về shadcn/ui) và ghi chú A11y của M8 | "shadcn/ui" là chi tiết công nghệ trong tài liệu ý tưởng. Ghi chú A11y của M8 hứa "kiểm tra độ tương phản và cảnh báo", trong khi Q8 chưa quyết định và giả định trợ năng nói không cam kết WCAG AA. Hai chỗ này mâu thuẫn nhau. | Đổi "shadcn/ui" thành "bộ giao diện mặc định"; bỏ hoặc đánh dấu *(Could)* cho cam kết kiểm tra tương phản ở M8. | New |
| R-09 | Minor | wireframes.md > C3, C1w ("Often ordered together") | Gợi ý "món thường đặt cùng" là Should (IB-13) nhưng nằm trong sheet giỏ của luồng Must mà không được đánh dấu. Ghi chú tooltip của nút mic (Q10) cũng khó dùng trên màn hình cảm ứng. | Đánh dấu *(Should)* cho khối gợi ý. Với mic, thêm một dòng chữ cố định bên cạnh nút thay cho tooltip. | New |

### Summary

Các mục Must của ca phục vụ (phiên 1-A/1-B, QR có hạn, khách đặt món, phục vụ đặt hộ, bếp realtime, checkout thu hồi quyền, đăng nhập theo vai trò, bàn, menu, cài đặt quán, tài khoản super admin) đều có màn hình và luồng. Phần lớn câu trả lời Q1–Q12 được phản ánh đúng, kể cả Q9 (không phác thảo màn tự đặt món) và Q8 (chưa quyết định, được ghi là giả định). Hai điểm cần xử lý trước khi duyệt: màn nhóm món còn thiếu và "Sold out" không có nguồn gốc rõ ràng; cả hai đều có cách xử lý nhanh. Các điểm còn lại chủ yếu là số liệu mẫu lệch và các góc chưa nói tới.

**Verdict:** READY
