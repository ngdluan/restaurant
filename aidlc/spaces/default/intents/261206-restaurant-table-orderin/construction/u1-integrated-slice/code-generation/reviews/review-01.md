## Review

**Verdict:** NOT-READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-07T14:51:42Z
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | apps/web/src/routes/order.tsx > OrderPage.start | Sau khi đổi QR thành công, trang xóa tham số QR khỏi địa chỉ. Khi khách tải lại hoặc mở lại trang trong khi cookie quyền còn hợp lệ, start yêu cầu QR mới và không tải menu; khách mất khả năng dùng quyền đã cấp dù phiên vẫn mở. Test hiện tại còn xác nhận trường hợp thiếu QR luôn báo lỗi. | Cho trang phục hồi phiên từ quyền khách hiện có mà không đổi QR lại; kiểm thử tải lại sau khi xóa QR và sau khi mã gốc hết hạn. | New |
| R-02 | Major | apps/web/src/routes/order.tsx > submit | Khi gửi không rõ kết quả và chưa đối chiếu được, submission-key được giữ nhưng giỏ vẫn cho sửa. Nếu đơn cũ đã được lưu và khách đổi số lượng rồi gửi lại, server trả KEY_CONFLICT; giao diện tiếp tục giữ cùng khóa cho mọi lần gửi tiếp, không có cách an toàn để đối chiếu và tiếp tục. | Cố định nội dung thao tác đang chờ, đối chiếu hoặc gửi lại đúng nội dung và khóa trước khi cho gửi giỏ đã sửa bằng khóa mới; kiểm thử đơn đã lưu nhưng phản hồi và lần đối chiếu đầu bị mất. | New |
| R-03 | Major | apps/api/src/app.ts > POST /api/v1/login và POST /api/v1/guest-grants | Body được ép kiểu nhưng không kiểm tra kiểu thực tế: username dạng số làm lỗi khi gọi trim, token QR dạng số làm hash lỗi; lỗi bị chuyển thành 500 thay vì từ chối dữ liệu đầu vào. Điều này vi phạm yêu cầu kiểm tra dữ liệu ở ranh giới API và cho lỗi hệ thống đối với yêu cầu sai định dạng. | Xác thực schema và giới hạn kiểu/kích thước body trước khi sử dụng, trả lỗi 4xx nhất quán, bổ sung test cho kiểu sai và body thiếu. | New |
| R-04 | Minor | playwright.config.ts > use.channel | Lệnh test U1 yêu cầu Chrome hệ thống; lần chạy trong môi trường kiểm tra này không khởi động được Chrome do SIGABRT/EPERM, nên phần trình duyệt chưa được kiểm chứng độc lập tại đây. | Chạy lại lệnh trong môi trường cho phép khởi động trình duyệt và giữ bằng chứng cùng kết quả. | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| bun run test:u1 | 48/48 Vitest đạt; Playwright 0/1 do Chrome SIGABRT và kill EPERM; lệnh thoát 1 | Các kiểm thử đơn vị đạt, luồng trình duyệt không chạy được trong sandbox lần kiểm tra này. |

### Summary

Các luồng quyền khách và đối chiếu đơn chưa phục hồi đầy đủ sau khi tải lại hoặc mất kết nối; API cũng cần từ chối body sai kiểu bằng lỗi đầu vào.
