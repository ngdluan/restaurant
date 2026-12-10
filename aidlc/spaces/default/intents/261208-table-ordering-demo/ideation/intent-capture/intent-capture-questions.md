# Câu hỏi làm rõ — Intent Capture & Framing

## Sources

- [desc] Initial description: "Xây bản demo đầu tiên cho ứng dụng của một quán ( tên và logo hay thông tin của quán có thể cài đặt trong setting của UI quản lý)\n\nĐọc docs/brief.md và các HTML tham chiếu trong docs/design/. (Hiện tại phase đầu focus vào màn hình đặt món tại bàn)\nDùng TypeScript monorepo, ElysiaJS, TanStack Start, SQLite,\nDrizzle ORM, shadcn/ui và SSE. AI sử dụng trong app sử dung google Agent Development Kit (ADK)\n\nĐợt đầu triển khai một ca phục vụ hoàn chỉnh:\nquản lý mở hai phiên 1-A và 1-B trên cùng bàn vật lý, khách\nquét QR có hạn để xem menu và xác nhận đơn, phục vụ có quyền\nđặt hộ, bếp nhận đơn và cập nhật trạng thái, checkout thu hồi\nquyền đặt món của từng phiên.\n\nChuẩn bị nền repo, môi trường local và kiểm tra CI song song\nvới làm rõ nghiệp vụ. Đề xuất Bun workspaces và ghi rõ các\ngiả định về runtime, quyền, phiên phục vụ và SSE.\n\nTrước khi triển khai, trình bày phạm vi, tiêu chí nghiệm thu,\nthiết kế và thứ tự thực hiện để tôi duyệt tại các điểm review.\nGiữ các yêu cầu kho, đặt chỗ, SSO, thiết bị tại quán, cấu hình\nquán và AI tư vấn trong backlog có thứ tự."
- [scope] Workflow-selected scope: `mvp`.

## Q1. [Chủ sản phẩm] Vấn đề kinh doanh chính mà bản demo này cần chứng minh là gì?

Bối cảnh: yêu cầu mô tả một ca phục vụ hoàn chỉnh (mở phiên 1-A/1-B trên cùng bàn, QR có hạn, phục vụ đặt hộ, bếp cập nhật trạng thái, checkout thu hồi quyền). Câu trả lời quyết định ta đo "thành công" theo hướng nào.

A. Giảm thời gian chờ gọi món và tải cho nhân viên phục vụ (khách tự gọi món tại bàn)
B. Cho phép nhiều nhóm khách dùng chung một bàn vật lý mà đơn và hoá đơn vẫn tách biệt
C. Cả A và B — đặt món tự phục vụ và tách phiên trên cùng bàn đều là vấn đề cốt lõi
D. Chưa xác định — bản demo chủ yếu để kiểm chứng ý tưởng
X. Other (please specify)

[Answer]: A. Giảm thời gian chờ gọi món và tải cho nhân viên phục vụ (khách tự gọi món tại bàn)

## Q2. [Chủ sản phẩm] Ai là khách hàng mục tiêu của sản phẩm?

Bối cảnh: tên, logo và thông tin quán phải cài đặt được trong màn hình quản lý, và mockup trong docs/design dùng tên "Quán Vị Quê" / "AZ Happy". Điều này ảnh hưởng tới việc sản phẩm phục vụ một quán hay nhiều quán.

A. Một quán cụ thể (một chủ quán đã biết), cài đặt tên/logo chỉ để tiện thay đổi
B. Sản phẩm để bán hoặc triển khai cho nhiều quán khác nhau (mỗi bản cài đặt là một quán)
C. Sản phẩm nhiều quán trên cùng một hệ thống (multi-tenant)
D. Chưa xác định
X. Other (please specify)

[Answer]: X. Quán chưa xác định cần có màn setting để có thể config logo, tên quán, ...

## Q3. [Chủ sản phẩm] Điều gì thúc đẩy làm sáng kiến này ngay bây giờ?

A. Quán đang gọi món bằng giấy/miệng và muốn số hoá
B. Cần bản demo để giới thiệu cho khách hàng hoặc nhà đầu tư trong thời gian tới
C. Cơ hội thị trường / thử nghiệm sản phẩm nội bộ
D. Không xác định
X. Other (please specify)

[Answer]: X. mục tiêu hỗ trợ quán kinh doanh và sau này có thể mở rộng ra cho nhiều quán khác nhau. hỗ trợ đặt bàn gọi món. giảm công việc của nhân viên.

## Q4. [Chủ sản phẩm] Bản demo được coi là thành công khi nào? (select all that apply)

Bối cảnh: cần một tiêu chí đo được để duyệt bản demo.

A. Chạy trọn kịch bản một ca phục vụ (mở 1-A và 1-B → khách quét QR đặt món → phục vụ đặt hộ → bếp cập nhật trạng thái → checkout từng phiên) từ đầu đến cuối trong dưới 10 phút, không phải sửa dữ liệu thủ công
B. Đơn mới xuất hiện trên màn hình bếp và trạng thái món cập nhật về phía khách gần như tức thời (ví dụ dưới 2 giây) mà không cần tải lại trang
C. Sau checkout, mọi thiết bị của phiên đó không thể đặt thêm món (bị từ chối 100%)
D. Chưa xác định chỉ số cụ thể
X. Other (please specify)

[Answer]: X. perfomance không phải là yếu tố quyết định. yếu tố quyết định ở đây là sự ổn định của hệ thống. tiện lợi. app dễ dùng chính xác. Mình muốn sử dụng server send event để làm cho phần realtime

## Q5. [Chủ sản phẩm] Phần "cài đặt thông tin quán" thuộc bản demo hay backlog?

Bối cảnh: hai câu trong yêu cầu có vẻ mâu thuẫn — đầu yêu cầu nói tên, logo, thông tin quán cài đặt được trong màn hình quản lý; cuối yêu cầu lại đưa "cấu hình quán" vào backlog.

A. Bản demo có màn hình cài đặt cơ bản (tên, logo, thông tin liên hệ của quán); "cấu hình quán" trong backlog là phần nâng cao (ngôn ngữ hiển thị, quảng cáo khi không hoạt động, phân quyền người dùng...)
B. Bản demo dùng tên/logo nạp sẵn; toàn bộ màn hình cài đặt nằm trong backlog
C. Bản demo có đầy đủ cấu hình quán; bỏ mục này khỏi backlog
D. Chưa quyết định
X. Other (please specify)

[Answer]: A. Bản demo có màn hình cài đặt cơ bản (tên, logo, thông tin liên hệ của quán); "cấu hình quán" trong backlog là phần nâng cao (ngôn ngữ hiển thị, quảng cáo khi không hoạt động, phân quyền người dùng...)

## Q6. [Chủ sản phẩm] "Checkout" trong bản demo bao gồm những gì?

Bối cảnh: yêu cầu chỉ nói checkout thu hồi quyền đặt món của từng phiên; chưa nói tới tiền.

A. Chỉ đóng phiên, hiển thị tổng tiền của phiên và thu hồi quyền đặt món
B. Như A, kèm ghi nhận "đã thanh toán" thủ công (tiền mặt/chuyển khoản do nhân viên xác nhận)
C. Như B, kèm in hoặc xuất hoá đơn
D. Không áp dụng — chỉ thu hồi quyền, không hiển thị tiền
X. Other (please specify)

[Answer]: A. Chỉ đóng phiên, hiển thị tổng tiền của phiên và thu hồi quyền đặt món

## Q7. [Chủ sản phẩm] Bản đầu tiên chắc chắn KHÔNG làm những gì? (select all that apply)

Bối cảnh: phạm vi workflow `mvp` đã được chọn; câu này chỉ hỏi về sản phẩm. Yêu cầu đã nêu các mục backlog: kho/nguyên liệu, đặt chỗ, SSO, thiết bị tại quán, cấu hình quán, AI tư vấn.

A. Đúng các mục backlog đã nêu: kho và nguyên liệu (giới hạn số lượng, cảnh báo sắp hết), đặt chỗ trước, SSO và tài khoản khách hàng tự đăng ký, thiết bị đặt món cố định tại quán, cấu hình quán nâng cao, AI tư vấn đặt món
B. Thanh toán trực tuyến (cổng thanh toán, ví điện tử)
C. Đa ngôn ngữ giao diện (bản demo chỉ một ngôn ngữ)
D. Không loại trừ thêm gì ngoài danh sách backlog
X. Other (please specify)

[Answer]: B. Thanh toán trực tuyến (cổng thanh toán, ví điện tử)

## Q8. [Quản lý dự án] Ai là người liên quan chính, và ai quyết định phạm vi/ưu tiên?

A. Chỉ có bạn — bạn vừa là người yêu cầu vừa quyết định phạm vi và ưu tiên
B. Bạn quyết định; chủ quán (người dùng thực tế) góp ý
C. Có chủ sản phẩm hoặc khách hàng riêng quyết định; bạn đại diện đội phát triển
D. Chưa xác định
X. Other (please specify)

[Answer]: A. Chỉ có bạn — bạn vừa là người yêu cầu vừa quyết định phạm vi và ưu tiên

## Q9. [Quản lý dự án] Có yêu cầu báo cáo hoặc nhịp trao đổi nào không?

A. Chỉ tại các điểm duyệt trong quá trình làm (phạm vi, tiêu chí nghiệm thu, thiết kế, thứ tự thực hiện)
B. Như A, kèm báo cáo tiến độ hàng tuần
C. Như A, kèm buổi demo cuối mỗi đợt triển khai
D. Không có yêu cầu
X. Other (please specify)

[Answer]: D. Không có yêu cầu

## Q10. [Chủ sản phẩm] Các mục backlog ban đầu vẫn nằm ngoài bản đầu tiên chứ?

Bối cảnh: ở Q7 bạn chỉ chọn "Thanh toán trực tuyến". Yêu cầu ban đầu thì nói giữ kho, đặt chỗ, SSO, thiết bị tại quán, cấu hình quán (phần nâng cao, theo Q5) và AI tư vấn trong backlog có thứ tự; ở Q3 bạn cũng nhắc tới "hỗ trợ đặt bàn".

A. Đúng — tất cả các mục đó vẫn nằm ngoài bản đầu (trong backlog có thứ tự), cộng thêm thanh toán trực tuyến
B. Đặt bàn trước cần đưa vào bản đầu; các mục còn lại vẫn trong backlog
C. Một vài mục khác cần đưa vào bản đầu (vui lòng ghi rõ)
D. Chưa quyết định
X. Other (please specify)

[Answer]: A. Đúng — tất cả các mục đó vẫn nằm ngoài bản đầu (trong backlog có thứ tự), cộng thêm thanh toán trực tuyến

## Q11. [Chủ sản phẩm] Đo "ổn định, tiện lợi, dễ dùng, chính xác" như thế nào? (select all that apply)

Bối cảnh: ở Q4 bạn nói hiệu năng không phải yếu tố quyết định; yếu tố quyết định là ổn định, tiện lợi, dễ dùng, chính xác. Cần tiêu chí kiểm chứng được để duyệt bản demo.

A. Chính xác + ổn định: kịch bản một ca phục vụ chạy 3 lần liên tiếp không lỗi; mọi món đúng phiên (1-A/1-B), đúng số lượng, đúng tổng tiền
B. Dễ dùng: khách lần đầu quét QR đặt được món đầu tiên mà không cần nhân viên hướng dẫn
C. Ổn định realtime: khi mất kết nối rồi kết nối lại, màn hình bếp và khách tự cập nhật đúng trạng thái, không mất và không nhân đôi đơn
D. Chưa cần chỉ số cụ thể cho bản demo
X. Other (please specify)

[Answer]: A, B, C

## Q12. [Chủ sản phẩm] "Sau này mở rộng ra nhiều quán" ảnh hưởng bản demo thế nào?

Bối cảnh: ở Q3 bạn nói sau này có thể mở rộng cho nhiều quán khác nhau.

A. Bản demo chỉ phục vụ một quán; chỉ cần không cản trở việc mở rộng sau này
B. Bản demo đã phân biệt dữ liệu theo từng quán để sau này chạy nhiều quán trên cùng hệ thống
C. Mỗi quán sẽ là một bản cài đặt riêng; bản demo không cần chuẩn bị gì thêm
D. Chưa quyết định
X. Other (please specify)

[Answer]: A. Bản demo chỉ phục vụ một quán; chỉ cần không cản trở việc mở rộng sau này

## Q13. [Chủ sản phẩm] Giao diện bản demo dùng ngôn ngữ nào?

Bối cảnh: ở Q5 bạn đưa "ngôn ngữ hiển thị" vào phần cấu hình nâng cao trong backlog, nhưng ở Q7 không loại trừ đa ngôn ngữ; mockup trong docs/design viết bằng tiếng Anh, giá bằng VNĐ.

A. Chỉ tiếng Việt
B. Chỉ tiếng Anh (giống mockup)
C. Tiếng Việt và tiếng Anh, chuyển đổi được ngay trong bản demo
D. Chưa quyết định
X. Other (please specify)

[Answer]: B. Chỉ tiếng Anh (giống mockup)

## Consolidated Summary Confirmation

Does this all look correct before I generate the artifact?

- Vấn đề cốt lõi: giảm thời gian chờ gọi món và tải cho nhân viên phục vụ — khách tự gọi món tại bàn (Q1)
- Khách hàng: một quán chưa xác định; cần màn hình cài đặt để cấu hình logo, tên quán... (Q2); bản demo chỉ phục vụ một quán, không cản trở mở rộng nhiều quán sau này (Q12)
- Lý do làm: hỗ trợ quán kinh doanh, sau này mở rộng cho nhiều quán, hỗ trợ đặt bàn gọi món, giảm công việc nhân viên (Q3)
- Thành công: hiệu năng không phải yếu tố quyết định; quyết định là ổn định, tiện lợi, dễ dùng, chính xác; realtime dùng Server-Sent Events (Q4). Đo bằng: kịch bản một ca chạy 3 lần liên tiếp không lỗi, món đúng phiên/số lượng/tổng tiền; khách lần đầu tự đặt món không cần hướng dẫn; mất kết nối rồi nối lại vẫn đúng trạng thái, không mất/nhân đôi đơn (Q11)
- Cài đặt quán: bản demo có cài đặt cơ bản (tên, logo, thông tin liên hệ); phần nâng cao (ngôn ngữ hiển thị, quảng cáo khi không hoạt động, phân quyền người dùng) vào backlog (Q5)
- Checkout: đóng phiên, hiển thị tổng tiền của phiên, thu hồi quyền đặt món (Q6)
- Ngoài bản đầu: kho/nguyên liệu, đặt chỗ trước, SSO và tài khoản khách, thiết bị cố định tại quán, cấu hình quán nâng cao, AI tư vấn (backlog có thứ tự) và thanh toán trực tuyến (Q7, Q10)
- Giao diện: chỉ tiếng Anh (Q13)
- Người quyết định: chỉ bạn — vừa yêu cầu vừa quyết định phạm vi và ưu tiên (Q8); không có yêu cầu báo cáo riêng (Q9)

- Looks correct
- Request changes

[Answer]: Looks correct
