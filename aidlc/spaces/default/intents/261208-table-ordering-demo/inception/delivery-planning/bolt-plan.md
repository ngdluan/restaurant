# Bolt Plan — Demo đặt món tại bàn

Một **Bolt** là một lượt xây một phần việc, kết thúc bằng thứ chạy được và xem được. Thứ tự dưới đây theo câu trả lời Q1–Q4 ở `delivery-planning-questions.md`, và tôn trọng đồ thị phụ thuộc ở `unit-of-work-dependency.md`. Tên khối trong từng Bolt (StaffAccess, TableSessions, KitchenWorkflow...) theo danh mục ở `components.md`. Ràng buộc một tiến trình và `tx` xuyên khối (ADR-011) áp dụng cho mọi Bolt.

## Thực hành áp dụng (từ `team.md`)

- **Nhánh:** commit thẳng vào `claude`. Không tách nhánh riêng, không squash, không pull request.
- **Walking skeleton:** bật. Walking skeleton là lát cắt mỏng nhất chạy trọn luồng. U1 phải đi hết thiết kế và viết mã, chạy được, và được bạn xác nhận trước mọi Unit khác.
- **Cổng trước commit:** lệnh kiểm tra local (Biome + `tsc --noEmit` + `bun test`) phải xanh trước mỗi commit.
- **Triển khai:** chạy trên máy của bạn và ra HTTPS qua Cloudflare tunnel. Cập nhật thủ công. Sao lưu file SQLite trước mỗi migration.
- **Cách chạy Construction (Q3):** từng Unit một, tuần tự (unit-major, serial).

## Thứ tự Bolt

### Bolt 0 — Spike S1–S4 (trước Construction của U1)

- **Unit:** không thuộc Unit nào; đây là các thử nghiệm kỹ thuật sớm (NFR16).
- **Nội dung:**
  - S1: Bun chạy TanStack Start.
  - S2: Google ADK chạy trên Bun.
  - S3: ADK gọi DeepSeek, tự chuyển sang Google AI Studio khi lỗi.
  - S4: SSE qua Cloudflare tunnel giữ kết nối ≥ 10 phút, có heartbeat 15 giây (C9), và nhận được sự kiện trên điện thoại.
- **Xong khi:** mỗi spike có kết quả **đạt** hoặc **không đạt**, kèm phương án dự phòng đã chọn nếu không đạt. Kết quả ghi ở `<record>/construction/spikes.md`.
- **Giả thuyết:** stack đã chọn chạy được trên Bun và qua tunnel. Nếu S1 hoặc S4 không đạt thì phải đổi kiến trúc trước khi viết U1.
- **Demo:** bốn đoạn mã thử ngắn và bảng kết quả.

### Bolt 1 — U1-a Nền tảng · **walking skeleton, phần 1/4**

- **Unit:** U1 `u1-walking-skeleton`.
- **Nội dung:**
  - monorepo Bun + Turborepo, Biome, TypeScript strict;
  - `packages/contracts` (ErrorCode, schema chung), `packages/ui`;
  - Drizzle + SQLite và migration đầu;
  - ApiLayer: xác thực, kiểm quyền theo `x-roles`, IdempotencyRecord có savepoint;
  - StaffAccess: đăng nhập, Log out, 12 giờ;
  - DemoSetup;
  - màn S1, trang đích K1, M1, W1, A1 dạng khung.
- **Xong khi:**
  - AC1.1.1–AC1.1.3 đạt;
  - test bảng phân quyền chạy cho mọi ô của `x-roles`;
  - lệnh kiểm tra local xanh;
  - `.env.example` không có giá trị thật.
- **Giả thuyết:** khung ApiLayer, idempotency và `x-roles` đủ để mọi Unit sau chỉ thêm route mà không sửa nền.
- **Demo:** đăng nhập bốn tài khoản mẫu, mỗi tài khoản vào đúng màn; gọi một thao tác sai quyền thì bị trả "You don't have access".

### Bolt 2 — U1-b Phiên, QR và menu khách · walking skeleton, phần 2/4

- **Unit:** U1.
- **Nội dung:**
  - FloorPlan (đọc), TableSessions (mở phiên, JoinCode, GuestDevice);
  - trang "Start ordering", `POST /join` có idempotency và cấp lại cookie;
  - MenuCatalog (đọc);
  - màn M1, M2, C1 (điện thoại), C2.
- **Xong khi:**
  - AC2.1.x, AC2.2.x và AC3.1.x có nhãn Skeleton đạt;
  - mã QR dùng một lần và hết hạn sau 15 phút có test.
- **Giả thuyết:** khách lạ quét QR và tới được menu mà không cần ai hướng dẫn (NFR9).
- **Demo:** mở phiên 1-A và 1-B trên bàn 1; hai điện thoại quét hai QR và thấy menu; quét lại một mã đã dùng thì bị từ chối.

### Bolt 3 — U1-c Đặt món, bếp và realtime · walking skeleton, phần 3/4

- **Unit:** U1.
- **Nội dung:**
  - SharedCart cơ bản, Ordering (tạo đơn idempotent, chốt giá, lịch sử);
  - KitchenWorkflow New → Cooking → Ready → Served;
  - Realtime: bus sau commit, kênh, epoch, seq, Snapshot nhiều kênh;
  - màn C3, C4, K1.
- **Xong khi:**
  - AC3.2.1, AC3.3.x, AC3.4.1, AC4.1.x, AC4.3.1 và AC4.3.2 có nhãn Skeleton đạt;
  - test gửi trùng;
  - test ngắt mạng 30 giây rồi nối lại không mất và không nhân đôi (NFR3).
- **Giả thuyết:** SSE cùng cách nối lại bằng ảnh chụp giữ đúng trạng thái trên hai điện thoại và K1, cập nhật trong ≤ 2 giây (NFR2).
- **Demo:** hai điện thoại cùng thêm món vào một giỏ và gửi đơn; K1 nhận đơn và chuyển trạng thái, điện thoại thấy ngay; tắt mạng một điện thoại rồi bật lại thì vẫn đúng.

### Bolt 4 — U1-d Hủy món New và checkout · walking skeleton, phần 4/4 · **người làm xác nhận**

- **Unit:** U1.
- **Nội dung:**
  - khung hủy dùng chung: lược đồ, `cancelItem` cho món New, chữ ký `requestCancel` và `decideCancel`;
  - Checkout tối thiểu (mọi món chưa hủy đã Served, hoặc phiên chưa có đơn);
  - C6, M3 bước 1.
- **Xong khi:**
  - AC3.4.3, AC6.1.1–AC6.1.3 đạt;
  - test thu hồi quyền 100% sau checkout (NFR5);
  - chạy được kịch bản chốt của U1 ở `unit-of-work.md` trên hai điện thoại thật **qua Cloudflare tunnel**;
  - lệnh kiểm chứng Construction xanh.
- **Giả thuyết:** toàn bộ luồng của một ca phục vụ chạy được đầu-cuối trên kiến trúc một tiến trình.
- **Demo:** kịch bản chốt U1. Bạn xác nhận lát cắt chạy được (skeleton checkpoint).

### Bolt 5 — U3 Menu

- **Unit:** U3 `u3-menu-catalog`.
- **Nội dung:** M4, M5, M6, ảnh, Hidden và Sold out, giảm giá, kcal, Best Pick, API `availability`.
- **Xong khi:** AC của US1.4, US7.1, US8.1 đạt; giới hạn trường và làm tròn giá có test.
- **Giả thuyết:** quản lý tự dựng được menu của quán mà không cần sửa mã.
- **Demo:** tạo một món có ảnh, giảm 15% và có nguyên liệu; món hiện trên C1 với giá đã giảm.

### Bolt 6 — U4 Phiên, QR mời và giỏ đầy đủ

- **Unit:** U4 `u4-sessions-cart`.
- **Điều kiện trước:** đã sửa `requirements.md` và `stories.md` theo ADR-003 (hủy món).
- **Nội dung:** C7, các tình huống biên của QR, giỏ có version, xóa dòng, `requestCancel`, C1w, tìm món.
- **Xong khi:** AC của US2.3 và phần U4 của US2.2, US3.1–US3.4 đạt; các xung đột ở FR4.10 có test.
- **Giả thuyết:** nhiều điện thoại dùng chung một giỏ mà không ai mất thay đổi của mình.
- **Demo:** khách mời thêm một điện thoại bằng QR; hai điện thoại sửa cùng một dòng; khách gửi yêu cầu hủy một món đang Cooking.

### Bolt 7 — U5 Bếp và phục vụ

- **Unit:** U5 `u5-kitchen-waiter`.
- **Nội dung:** lùi trạng thái, Remake, `decideCancel`, kéo thả trên K1, W1, đặt hộ, Mark served, Sold out từ W1; W2 nếu kịp (Could).
- **Xong khi:** AC của US4.2, US5.1–US5.3 và phần U5 của US4.1 đạt; tranh chấp FR5.6 có test.
- **Giả thuyết:** bếp và phục vụ phối hợp được trên màn thật, kể cả khi cần sửa thao tác bấm nhầm.
- **Demo:** phục vụ đặt hộ phiên 1-B; bếp duyệt yêu cầu hủy; phục vụ đánh dấu Served rồi lùi lại.

### Bolt 8 — U6 Checkout đầy đủ · **xong lần giao đầu**

- **Unit:** U6 `u6-checkout-complete`.
- **Nội dung:** Take away, Cancel và Wait; fingerprint; rollback toàn bộ khi lỗi; yêu cầu hủy đang chờ được đóng là "superseded by checkout".
- **Xong khi:**
  - AC của US6.2 và phần U6 của US6.1 đạt;
  - kịch bản một ca phục vụ ở `user-flow.md` chạy 3 lần liên tiếp không lỗi (NFR1).
- **Giả thuyết:** quản lý checkout được ngay cả khi bếp chưa làm xong món.
- **Demo:** ca phục vụ đầy đủ của lần giao đầu: hai phiên 1-A và 1-B, QR, đặt hộ, bếp cập nhật, checkout có Take away.

### Bolt 9 — U2 Tài khoản, quán và bàn

- **Unit:** U2 `u2-staff-shop-floor`.
- **Nội dung:** A1, hộp thoại "Session expired", M8 (tên, logo, màu chính), M7 (bàn).
- **Xong khi:** AC của US1.2, US1.3, US1.5 và phần U2 của US1.1 đạt.
- **Giả thuyết:** quán tự cấu hình được thương hiệu và tài khoản (yêu cầu ban đầu).
- **Demo:** đổi tên, logo và màu quán; mọi màn đổi theo ở lần tải trang kế tiếp.

### Bolt 10 — U7 Gợi ý (Should)

- **Unit:** U7 `u7-recommendations`.
- **Xong khi:** AC của US7.2 đạt.
- **Giả thuyết:** gợi ý không làm chậm hay hỏng việc đặt món.
- **Demo:** nhãn Most Ordered trên C1; khối "Often ordered together" trên C3.

### Bolt 11 — U8 Trợ lý AI (Should/Could)

- **Unit:** U8 `u8-ai-assistant`.
- **Nội dung:** C5 với `menuAdvisor`; (Could) nút mic và `dishFill`.
- **Xong khi:**
  - AC của US9.1–US9.3 đạt;
  - bộ câu hỏi tấn công cố định bị từ chối đúng;
  - chuyển nhà cung cấp dự phòng có test với nhà cung cấp giả lập;
  - khóa API không xuất hiện trong bản build web (NFR7).
- **Giả thuyết:** AI tư vấn món an toàn, và lỗi AI không ảnh hưởng tới việc đặt món.
- **Demo:** khách hỏi "món nào không cay, dưới 500 kcal?", rồi bấm `Confirm & add`.
