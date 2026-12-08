# Câu hỏi xác định mục tiêu MVP đặt món tại bàn

## Sources

- [desc] Initial description: "mvp Xây bản demo đầu tiên cho ứng dụng của một quán ( tên và logo hay thông tin của quán có thể cài đặt trong setting của UI quản lý)\\\n\\\nĐọc docs/brief.md và các HTML tham chiếu trong docs/design/. (Hiện tại phase đầu focus vào màn hình đặt món tại bàn)\\\nDùng TypeScript monorepo, ElysiaJS, TanStack Start, SQLite,\\\nDrizzle ORM, shadcn/ui và SSE. AI sử dụng trong app sử dung google [**Agent Development Kit (ADK)**](https://adk.dev/)\\\n\\\nĐợt đầu triển khai một ca phục vụ hoàn chỉnh:\\\nquản lý mở hai phiên 1-A và 1-B trên cùng bàn vật lý, khách\\\nquét QR có hạn để xem menu và xác nhận đơn, phục vụ có quyền\\\nđặt hộ, bếp nhận đơn và cập nhật trạng thái, checkout thu hồi\\\nquyền đặt món của từng phiên.\\\n\\\nChuẩn bị nền repo, môi trường local và kiểm tra CI song song\\\nvới làm rõ nghiệp vụ. Đề xuất Bun workspaces và ghi rõ các\\\ngiả định về runtime, quyền, phiên phục vụ và SSE.\\\n\\\nTrước khi triển khai, trình bày phạm vi, tiêu chí nghiệm thu,\\\nthiết kế và thứ tự thực hiện để tôi duyệt tại các điểm review.\\\nGiữ các yêu cầu kho, đặt chỗ, SSO, thiết bị tại quán, cấu hình\\\nquán và AI tư vấn trong backlog có thứ tự."
- [scope] Workflow-selected scope: `mvp`.

## Q1. [Chủ sản phẩm] Vấn đề cần chứng minh

Bản demo cho một quán cần chứng minh giá trị nào trước tiên? Cả hai phương án đều giữ luồng từ mở phiên đến checkout.

- A. Giúp khách tại bàn tự xem menu, xác nhận món và nhờ phục vụ đặt hộ khi cần.
- B. Giúp nhân viên xử lý hai nhóm ngồi chung bàn mà đơn và checkout luôn về đúng phiên.
- C. Chưa xác định ưu tiên giữa hai mục tiêu.
- X. Other (please specify)

[Answer]: A

## Q2. [Chủ sản phẩm] Bối cảnh demo và dấu hiệu thành công

Ai sẽ chạy thử ca có hai phiên 1-A và 1-B, và bằng chứng nào đủ để xem demo đạt mục tiêu?

- A. Demo nội bộ với dữ liệu mẫu. Chạy trọn một ca, đóng 1-A rồi xác nhận 1-B vẫn đặt được và bếp nhận đúng phiên.
- B. Chạy thử có quản lý, phục vụ và bếp của quán tham gia. Họ thao tác trên thiết bị dự kiến dùng và xác nhận kết quả của từng phiên.
- C. Chưa chốt đối tượng chạy thử hoặc cách đánh giá.
- X. Other (please specify)

[Answer]: B

## Q3. [Chủ sản phẩm] Người góp ý và nhịp review

Bạn đã yêu cầu duyệt phạm vi, tiêu chí nghiệm thu, thiết kế và thứ tự triển khai. Ngoài bạn, có ai cần tham gia góp ý hoặc nhận cập nhật không?

- A. Bạn duyệt tại các điểm review đã nêu. Góp ý từ quản lý, phục vụ và bếp nếu có sẽ được gom vào các điểm review đó.
- B. Ngoài các điểm bạn duyệt, mời người đại diện vận hành của quán xem luồng trước khi chốt tiêu chí nghiệm thu.
- C. Chưa xác định thêm người tham gia hoặc nhịp cập nhật.
- X. Other (please specify)

[Answer]: A

## Q4. [Chủ sản phẩm] Màn hình chính để nghiệm thu luồng khách

Khách mở menu bằng QR trên thiết bị cá nhân. Mẫu gọi món trong `docs/design/customer-ordering-stitch..html` dùng bố cục tablet ngang. Màn hình nào cần ưu tiên khi làm và nghiệm thu luồng khách?

- A. Điện thoại trước vì khách quét QR trên thiết bị cá nhân. Dùng bố cục mẫu làm tham chiếu cho màn hình rộng.
- B. Nghiệm thu cả điện thoại và tablet ngang cho luồng gọi món qua trình duyệt.
- C. Chưa chốt kích thước màn hình nghiệm thu.
- X. Other (please specify)

[Answer]: B

## Q5. [Chủ sản phẩm] Ranh giới cấu hình nhận diện quán

Yêu cầu vừa nêu tên, logo và thông tin quán có thể chỉnh trong UI quản lý, vừa đưa cấu hình quán vào backlog. Mức nào cần có ngay trong bản demo?

- A. Dùng thông tin nhận diện mẫu trong demo. Màn hình chỉnh tên, logo và thông tin quán nằm trong backlog cùng cấu hình quán.
- B. Cho quản lý chỉnh tên, logo và thông tin hiển thị cơ bản ngay trong demo. Các cài đặt khác của quán nằm trong backlog.
- C. Chưa chốt phần cấu hình nhận diện cần có trong demo.
- X. Other (please specify)

[Answer]: B

## Consolidated Summary Confirmation

- Ưu tiên trải nghiệm khách tự xem menu và xác nhận món tại bàn. Phục vụ có quyền đặt hộ khi khách cần.
- Chạy thử tại quán với quản lý, phục vụ và bếp trên thiết bị dự kiến dùng. Cả ba vai trò xác nhận kết quả theo từng phiên 1-A và 1-B trong ca phục vụ.
- Bạn duyệt phạm vi, tiêu chí nghiệm thu, thiết kế và thứ tự triển khai. Góp ý từ quản lý, phục vụ và bếp, nếu có, được gom vào các điểm review đó.
- Nghiệm thu luồng đặt món của khách qua trình duyệt trên cả điện thoại và tablet ngang.
- UI quản lý trong demo cho phép chỉnh tên, logo và thông tin hiển thị cơ bản của quán. Các cài đặt khác của quán nằm trong backlog.

Các quyết định trên đã đúng để tôi viết tài liệu mục tiêu và các bên liên quan chưa?

- Looks correct
- Request changes

[Answer]: Looks correct
