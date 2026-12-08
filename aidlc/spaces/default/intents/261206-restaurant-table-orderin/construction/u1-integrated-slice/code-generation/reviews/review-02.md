## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-07T14:58:01Z
**Iteration:** 2
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | apps/web/src/routes/order.tsx > OrderPage.start | Sau khi đổi QR thành công, trang xóa tham số QR khỏi địa chỉ. Khi khách tải lại hoặc mở lại trang trong khi cookie quyền còn hợp lệ, start yêu cầu QR mới và không tải menu; khách mất khả năng dùng quyền đã cấp dù phiên vẫn mở. Test hiện tại còn xác nhận trường hợp thiếu QR luôn báo lỗi. | Cho trang phục hồi phiên từ quyền khách hiện có mà không đổi QR lại; kiểm thử tải lại sau khi xóa QR và sau khi mã gốc hết hạn. | Resolved (reviewer) |
| R-02 | Major | apps/web/src/routes/order.tsx > submit | Khi gửi không rõ kết quả và chưa đối chiếu được, submission-key được giữ nhưng giỏ vẫn cho sửa. Nếu đơn cũ đã được lưu và khách đổi số lượng rồi gửi lại, server trả KEY_CONFLICT; giao diện tiếp tục giữ cùng khóa cho mọi lần gửi tiếp, không có cách an toàn để đối chiếu và tiếp tục. | Cố định nội dung thao tác đang chờ, đối chiếu hoặc gửi lại đúng nội dung và khóa trước khi cho gửi giỏ đã sửa bằng khóa mới; kiểm thử đơn đã lưu nhưng phản hồi và lần đối chiếu đầu bị mất. | Resolved (reviewer) |
| R-03 | Major | apps/api/src/app.ts > POST /api/v1/login và POST /api/v1/guest-grants | Body được ép kiểu nhưng không kiểm tra kiểu thực tế: username dạng số làm lỗi khi gọi trim, token QR dạng số làm hash lỗi; lỗi bị chuyển thành 500 thay vì từ chối dữ liệu đầu vào. Điều này vi phạm yêu cầu kiểm tra dữ liệu ở ranh giới API và cho lỗi hệ thống đối với yêu cầu sai định dạng. | Xác thực schema và giới hạn kiểu/kích thước body trước khi sử dụng, trả lỗi 4xx nhất quán, bổ sung test cho kiểu sai và body thiếu. | Resolved (reviewer) |
| R-04 | Minor | playwright.config.ts > use.channel | Lệnh test U1 yêu cầu Chrome hệ thống; lần chạy trong môi trường kiểm tra này không khởi động được Chrome do SIGABRT/EPERM, nên phần trình duyệt chưa được kiểm chứng độc lập tại đây. | Chạy lại lệnh trong môi trường cho phép khởi động trình duyệt và giữ bằng chứng cùng kết quả. | Resolved (reviewer) |
| R-05 | Major | apps/api/src/repository.ts > openSession; apps/api/src/schema.ts > sessions | Mở phiên không kiểm tra hoặc ràng buộc nhãn trùng trên cùng bàn; gửi lặp nhãn cùng bàn tạo hai phiên khác nhau cùng mã, trong khi hợp đồng mở phiên xác định trường hợp nhãn xung đột là 409. | Xác định và thực thi quy tắc duy nhất nhãn phiên cho bàn trong giao dịch, trả 409 khi xung đột và bổ sung kiểm thử đồng thời/trùng nhãn. | New |

> R-01 Reviewer note: Trang dùng quyền khách hiện có khi không còn QR; kiểm thử API xác nhận quyền được khôi phục sau khi QR gốc hết hạn và kiểm thử giao diện xác nhận tải lại.

> R-02 Reviewer note: Nội dung và khóa pending được giữ trong sessionStorage, giỏ bị khóa và được đối chiếu trước khi gửi lại; có kiểm thử mất phản hồi và đối chiếu lần đầu.

> R-03 Reviewer note: Login và đổi QR kiểm tra kiểu và độ dài, trả 422 cho dữ liệu thiếu hoặc sai kiểu; kiểm thử API đạt.

> R-04 Reviewer note: Chạy lại chính lệnh kiểm thử ngoài sandbox: Playwright 1/1 đạt.

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| bun run test:u1 | 55/55 Vitest và 1/1 Playwright đạt khi chạy ngoài sandbox; cùng lệnh trong sandbox không khởi động Chrome do SIGABRT/EPERM. | Luồng trình duyệt đã được kiểm tra độc lập trong môi trường cho phép. |
| bun run coverage | 55/55 test, 84,97% dòng gộp web/API | Đạt ngưỡng dòng 80% trên phạm vi cấu hình hiện tại. |
| sensor-traceability | PASS, không có gap hoặc target không hợp lệ | Các mục truy vết máy đọc được có mục tiêu hợp lệ. |

### Summary

Các phát hiện cũ đã được xử lý. Quy tắc nhãn phiên trùng còn thiếu và cần được giải quyết trước khi mở rộng nhiều phiên trên cùng bàn.
