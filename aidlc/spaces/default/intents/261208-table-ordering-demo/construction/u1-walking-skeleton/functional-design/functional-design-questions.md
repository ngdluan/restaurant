# Functional Design — U1 `u1-walking-skeleton` — câu hỏi

Đầu vào:
- `unit-of-work.md` (U1);
- `unit-of-work-story-map.md`: US1.1, US1.6, US2.1, US2.2, US3.1, US3.3, US4.1, US4.3, US6.1 chính; phần Skeleton của US3.2, US3.4;
- `stories.md`, `requirements.md`, `components.md`, `contract-summary.md` (C1, C9–C12, Idempotency, `x-roles`).

## Những điều đã cố định, không hỏi lại

- **Phạm vi U1:** phạm vi theo `unit-of-work.md`. Các AC sau thuộc Unit khác và được ghi trong `traceability.json` với Unit đó làm đích:
  - U4: giỏ có version (AC3.3.5), từ chối món vừa Sold out khi gửi (AC3.3.4), màn rộng và tìm món (AC3.1.4, AC3.1.5), yêu cầu hủy (AC3.4.4, AC3.4.5 theo ADR-003);
  - U2: hộp thoại "Session expired" và đổi vai trò (AC1.1.4, AC1.1.5);
  - U3: Sold out trên menu (AC3.1.3);
  - U5: đặt hộ trong kịch bản đầy đủ (AC6.1.6);
  - U6: rollback và các lựa chọn khi còn món chưa phục vụ.
- **Phiên đăng nhập:** 12 giờ cố định từ lúc đăng nhập, không gia hạn khi dùng.
- **Tên phiên:** chọn chữ nhỏ nhất chưa có trong các phiên **đang mở** của bàn (A…Z, AA…). Phiên đã đóng không giữ chữ.
- **Checkout ở U1:** chỉ cho checkout khi mọi món chưa hủy đã Served, hoặc phiên chưa có đơn. Nếu còn món chưa phục vụ, M3 báo "Some items are not served yet" và chặn; các lựa chọn Take away, Cancel, Wait là việc của U6.
- **Tranh chấp thao tác:** theo `expectedStatus` và `version`. Thao tác tới trước thắng; thao tác tới sau nhận `STATUS_CONFLICT` kèm trạng thái hiện tại.

## Q1. [Nghiệp vụ] Một điện thoại đang ở phiên 1-A quét QR của một phiên khác (ví dụ 1-B, hoặc phiên của bàn khác) thì sao?

A. **Chuyển sang phiên mới:** mã của phiên mới được dùng như bình thường và cookie thiết bị đổi sang phiên mới. Điện thoại không còn thao tác được ở 1-A; giỏ và đơn của 1-A giữ nguyên.
B. **Từ chối:** báo "This phone is already in session 1-A". Muốn chuyển thì phải đợi 1-A checkout.
C. **Hỏi khách:** hiện "Leave session 1-A and join 1-B?"; đồng ý thì làm như A.
X. Other (please specify)

[Answer]: C. Hỏi khách

## Q2. [Dữ liệu mẫu] Mật khẩu của các tài khoản mẫu lấy từ đâu (AC1.6.1, NFR7)?

A. **Một mật khẩu chung trong `.env`** (`SEED_STAFF_PASSWORD`) cho mọi tài khoản mẫu. Thiếu biến thì lệnh nạp dừng và báo lỗi.
B. **Mỗi tài khoản một mật khẩu ngẫu nhiên**, in ra màn hình đúng một lần khi nạp; chạy lại thì không đổi mật khẩu đã có.
C. **Mật khẩu riêng cho từng tài khoản trong `.env`** (`SEED_SUPERADMIN_PASSWORD`, `SEED_MANAGER_PASSWORD`...).
X. Other (please specify)

[Answer]: A. Một mật khẩu chung

## Q3. [Dữ liệu mẫu] Tên món mẫu viết thế nào?

A. **Tiếng Việt không dấu**, như trong các tiêu chí chấp nhận: "Pho Bo", "Tra Da", "Bun Cha"; mô tả tiếng Anh ngắn.
B. **Tiếng Việt có dấu**: "Phở Bò", "Trà Đá"; mô tả tiếng Việt.
C. **Tên tiếng Việt có dấu kèm tên tiếng Anh**: "Phở Bò (Beef Pho)".
X. Other (please specify)

[Answer]: C. Có dấu + tiếng Anh

## Q4. [Giao diện] Mã QR trên màn M2 hết hạn sau 15 phút thì sao?

A. **Hiện đếm ngược và báo hết hạn:** M2 đếm ngược tới 0:00; hết hạn thì mờ QR, hiện "Expired" và nút "New QR"; người làm bấm để tạo mã mới.
B. **Tự tạo mã mới** khi mã cũ hết hạn, nếu M2 vẫn đang mở.
C. **Không đếm ngược:** chỉ ghi giờ hết hạn; quét mã hết hạn thì khách thấy C6.
X. Other (please specify)

[Answer]: A. Đếm ngược + New QR

## Consolidated Summary Confirmation

**Đổi phiên (Q1 C):**
- Điện thoại đang ở 1-A mở QR của phiên khác thì thấy "Leave session 1-A and join 1-B?".
- Đồng ý: mã mới được dùng, thiết bị chuyển sang phiên mới, và không còn thao tác được ở 1-A. Giỏ và đơn của 1-A giữ nguyên.
- Không đồng ý: ở lại 1-A, và mã mới **chưa bị dùng**.
- Nếu 1-A đã đóng thì không hỏi, vào thẳng phiên mới.

**Dữ liệu mẫu (Q2 A, Q3 C):**
- Mọi tài khoản mẫu dùng một mật khẩu lấy từ `SEED_STAFF_PASSWORD` trong `.env`. Thiếu biến thì lệnh nạp dừng và báo lỗi.
- Tên món có dấu, kèm tên tiếng Anh, ví dụ "Phở Bò (Beef Pho)"; mô tả bằng tiếng Anh.
- Hệ quả cho U4: tìm món phải không phân biệt dấu, để "pho" tìm ra "Phở Bò".

**QR trên M2 (Q4 A):**
- Đếm ngược 15:00 → 0:00. Hết hạn thì QR mờ, hiện "Expired" và nút "New QR".
- Máy chủ vẫn là bên quyết định hết hạn: đúng mốc 15:00 là hết hạn.

**Phạm vi U1** giữ như phần "Những điều đã cố định": checkout chỉ khi mọi món chưa hủy đã Served; giỏ có version, Sold out, màn rộng và yêu cầu hủy thuộc các Unit sau.

- Looks correct
- Request changes

[Answer]: Looks correct
