# Requirements — Cải tiến Kitchen Kanban

## Intent analysis

Bếp cần nhìn bảng và biết ngay món nào đặt trước để làm trước; card món cần gọn, có ảnh, dễ thao tác; mọi nhân viên của quán cần hỗ trợ đổi trạng thái khi quán đông, và chủ quán muốn kiểm soát việc đó trong Settings. Loại công việc: cải tiến tính năng sẵn có (brownfield), nhiều thành phần (web, server, contracts, db), độ phức tạp trung bình.

## Functional requirements

### FR1. Danh sách món phẳng, theo thứ tự đặt
- FR1.1 Bảng không còn nhóm theo bàn/ticket. Mỗi cột (New, Cooking, Ready) là một danh sách phẳng các món. [desc]
- FR1.2 Trong mỗi cột trừ Served, món sắp theo thời điểm đặt tăng dần (cũ nhất ở trên cùng). Các món cùng một lần đặt giữ thứ tự ổn định theo `orderItemId`. [desc]
- FR1.3 Cột "Served today" sắp theo thời điểm chuyển sang Served giảm dần (mới nhất ở trên cùng); vẫn chỉ hiện các món Served trong ngày (giờ Việt Nam). [desc]
- FR1.4 Thứ tự áp dụng nhất quán giữa dữ liệu tải ban đầu (server) và cập nhật thời gian thực (SSE merge ở web): sau khi nối lại SSE, không mất và không nhân đôi món. [memory:team Testing Posture]

### FR2. Layout card món
- FR2.1 Bên trái: ảnh món thu nhỏ; góc ảnh có badge trạng thái dạng icon, màu thể hiện trạng thái (New, Cooking, Ready, Served; Cancel requested có dạng riêng). [desc]
- FR2.2 Bên phải, hàng 1: tên món (kèm số lượng); thông tin bàn đặt absolute ở góc trái trên của vùng này. [desc]
- FR2.3 Hàng 2: ghi chú của món nếu có; trạng thái "cancel requested" cũng hiện ở hàng này. [desc]
- FR2.4 Hàng 3: nhóm nút thao tác trên card (chuyển trạng thái tiếp theo, quay lui, huỷ/remake, duyệt/từ chối yêu cầu huỷ theo quyền). [desc]
- FR2.5 Món không có ảnh dùng ảnh placeholder chung vẫn kèm badge trạng thái. [Q3]
- FR2.6 Các nhãn hiện có (TAKE AWAY, Remade) vẫn hiển thị trên card, ở vị trí không phá layout hai cột trên. [assumption]
- FR2.7 Ảnh lấy từ ảnh món của menu qua đường dẫn `/uploads/...`, ưu tiên bản nhỏ (`-w400`); dữ liệu bảng bếp phải mang thêm thông tin ảnh. [assumption]

### FR3. Kéo thả
- FR3.1 Bỏ kéo thả theo ticket và nút "All →". [Q4]
- FR3.2 Giữ kéo thả theo từng món giữa các cột, song song với nút thao tác trên card. [Q4]

### FR4. Phân quyền thao tác bảng bếp
- FR4.1 Mọi vai trò nhân viên (Waiter, Kitchen, Manager, SuperAdmin) có thể xem bảng bếp và nhận SSE của kênh kitchen khi được cấp quyền. [desc]
- FR4.2 Settings có bảng quyền theo vai trò: mỗi vai trò có một ô "được thao tác bảng bếp". Mặc định cho cả bốn vai trò được thao tác. [Q1] [desc]
- FR4.3 Chỉ SuperAdmin và Manager được xem và đổi bảng quyền này. [Q2]
- FR4.4 Quyền được kiểm tra ở server cho mọi thao tác đổi trạng thái món (advance, revert, remake, cancel decision); web chỉ ẩn/hiện nút theo quyền, không phải lớp bảo vệ. [assumption]
- FR4.5 Vai trò không có quyền thấy bảng ở chế độ chỉ xem (banner chỉ xem như hiện nay). [assumption]
- FR4.6 Quyền duyệt/từ chối yêu cầu huỷ món đi theo cùng ô quyền thao tác bảng bếp (không tách riêng). [Q1]
- FR4.7 Thay đổi bảng quyền có hiệu lực cho phiên đang mở không cần đăng nhập lại (đọc quyền từ server, không từ token). [assumption]

### FR5. Nút thao tác trên card (bổ sung sau khi người làm dùng thử bản đầu, 2026-12-10)
- FR5.1 Các nút trên card phải thực hiện được thao tác khi bấm (người làm báo bấm không có phản ứng ở bản đầu). [desc]
- FR5.2 Bỏ menu `..`; hiển thị trực tiếp mọi nút áp dụng cho trạng thái hiện tại: bước tiếp theo, quay lui một bước, và Remake (Ready, Served). [desc]
- FR5.3 Khi món có yêu cầu huỷ đang chờ: tạm tắt kéo thả, ẩn mọi nút khác, chỉ hiện Approve và Reject; sau khi chọn thì các nút thường dùng lại được. [desc]

### FR6. Cột "Rejected today" (bổ sung, 2026-12-10)
- FR6.1 Thêm cột cuối "Rejected today" liệt kê các món đã bị huỷ (Cancelled) trong ngày (giờ Việt Nam), mới nhất lên trên; chỉ đọc, không có nút thao tác. [desc] [assumption: "Reject" được hiểu là món bị huỷ; chưa xác nhận]
- FR6.2 Người dùng ẩn/hiện được cột này; lựa chọn được nhớ trên thiết bị. [desc]

### FR7. Thời gian trên card (bổ sung, 2026-12-10)
- FR7.1 Card hiện mọi mốc giờ của món: giờ đặt, giờ bắt đầu chế biến, giờ xong (Ready), giờ đã phục vụ (Served) và giờ huỷ (Cancelled) dạng HH:MM, tô màu theo màu trạng thái tương ứng, không có chữ mô tả; mốc chưa xảy ra thì không hiện. [desc]
- FR7.2 Server ghi lại thời điểm bắt đầu chế biến và thời điểm xong của từng món (đổi trạng thái tiến, quay lui và remake cập nhật hoặc xoá các mốc này cho đúng); món cũ chưa có mốc thì không hiện. [assumption]

## Non-functional requirements
- NFR1 Bảng vẫn cập nhật tức thời: sự kiện SSE phản ánh trên bảng trong tối đa 2 giây khi mạng ổn định. [assumption]
- NFR2 Sau checkout, mọi lần đặt món của phiên vẫn bị từ chối 100%; yêu cầu này không bị ảnh hưởng. [memory:team Testing Posture]
- NFR3 Bảng quyền không thể bị bỏ qua từ client: gọi API trực tiếp bằng vai trò không có quyền trả về lỗi từ chối 100%. [assumption]
- NFR4 Card hiển thị đủ dùng trên tablet bếp; không cuộn ngang. [assumption]
- NFR5 Chuỗi giao diện và định danh bằng tiếng Anh; lint, type-check và test local xanh trước khi commit. [memory:team Code Style]

## Constraints
- Giữ ngăn xếp hiện tại (Bun, TypeScript strict, SQLite, Biome). Dữ liệu ảnh đã có sẵn trong menu; không thêm lưu trữ ảnh mới.
- Thêm bảng/cột mới (cấu hình quyền) cần migration; sao lưu SQLite trước khi chạy theo quy trình triển khai của nhóm.
- Không dùng dữ liệu khách thật trong demo.

## Assumptions
Các mục đánh dấu `[assumption]` ở trên chưa được xác nhận qua câu hỏi riêng; chúng được giữ ở trạng thái giả định cho tới khi người làm xác nhận ở bước duyệt.

## Out of scope
- Đổi quy trình trạng thái của món (New → Cooking → Ready → Served) và luật chuyển trạng thái hiện có ngoài phần quyền.
- Trang đặt món của khách và upload ảnh món (thuộc công việc khác).
- Phân quyền chi tiết theo từng thao tác hoặc theo từng người dùng.

## Open questions
- Waiter có cần thấy cột/âm báo riêng khi một món chuyển sang Ready? (không thay đổi ở lần này)

## Sources
- [desc] Initial description: yêu cầu cải tiến Kitchen Kanban của người làm.
- [scope] Workflow-selected scope: express.
- [Q1] Bảng quyền theo vai trò. [Q2] SuperAdmin và Manager. [Q3] Ảnh placeholder chung. [Q4] Giữ kéo thả từng món.
- [memory:team] Testing Posture, Code Style.

## Assumptions & Open Questions
- Xem phần Assumptions và Open questions ở trên.
