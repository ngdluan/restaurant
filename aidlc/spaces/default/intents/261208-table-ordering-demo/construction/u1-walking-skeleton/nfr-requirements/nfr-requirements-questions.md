# NFR Requirements — U1 `u1-walking-skeleton` — câu hỏi

Đầu vào:
- `functional-spec.md`, `rules.md` của U1;
- `requirements.md` (NFR1–NFR16);
- `contract-summary.md` (Idempotency, SSE, mã lỗi).

## Những điều đã cố định, không hỏi lại

- **Quy mô:** 20 bàn, 40 phiên mở, 60 thiết bị realtime, 200 món (NFR8). Không đặt mục tiêu cao hơn.
- **Realtime:** thay đổi hiện trên màn khác ≤ 2 giây ở 95% lần đo (NFR2); nối lại đồng bộ xong ≤ 5 giây, không mất và không nhân đôi đơn (NFR3).
- **Toàn vẹn:** gửi đơn, checkout, tạo tài khoản là tất cả hoặc không có gì; khóa idempotency giữ 24 giờ (NFR4, contract).
- **Bảo mật:** mã QR ≥ 128 bit, hết hạn 15 phút, dùng một lần; mật khẩu băm có salt; cookie HttpOnly, Secure, SameSite; bí mật chỉ đọc từ `.env` (NFR6, NFR7).
- **Tiền và thời gian:** số nguyên VND; lưu UTC, hiển thị UTC+7 (NFR13).
- **Vận hành:** chạy trên máy người làm, qua Cloudflare tunnel; sao lưu file SQLite trước mỗi migration (NFR14, team.md).
- **Kiểm tra:** `bun run verify` (Biome + `tsc --noEmit` + `bun test`) xanh trước mỗi commit; không đặt mức phủ tối thiểu (NFR15, team.md).

## Q1. [Bảo mật] Có chặn đoán mật khẩu ở màn đăng nhập S1 không?

A. **Giới hạn nhẹ:** sai 5 lần trong 1 phút với cùng tên đăng nhập thì khóa tạm tên đó 1 phút; vẫn trả cùng thông báo sai (BR1.1). Đếm trong bộ nhớ, khởi động lại thì xóa.
B. **Không chặn:** bản demo chạy ngắn, chỉ dùng tài khoản mẫu.
C. **Giới hạn theo địa chỉ IP:** 20 lần sai mỗi phút cho mỗi IP. Qua tunnel, mọi yêu cầu có thể mang cùng IP, nên cần đọc header của Cloudflare.
X. Other (please specify)

[Answer]: A. Giới hạn nhẹ

## Q2. [Hiệu năng] Ngoài NFR2 (≤ 2 giây cho realtime), có cần mục tiêu thời gian phản hồi riêng cho API không?

A. **Có, mức demo:** ở quy mô NFR8, API đọc và ghi thường (đăng nhập, mở phiên, giỏ, gửi đơn, đổi trạng thái, checkout) trả về trong ≤ 300 ms ở 95% lần đo, đo tại máy chủ.
B. **Không:** chỉ giữ NFR2; nếu NFR2 đạt thì API đủ nhanh.
C. **Có, chặt hơn:** ≤ 100 ms ở 95% lần đo.
X. Other (please specify)

[Answer]: A. Có, mức demo

## Q3. [Quan sát] Log của máy chủ ghi ra đâu và theo dạng nào (NFR14)?

A. **JSON từng dòng ra stdout:** mỗi dòng có thời điểm, mức, loại lỗi, route, mã yêu cầu; không ghi bí mật, mật khẩu, cookie hay mã QR. Muốn giữ thì chuyển hướng stdout ra file khi chạy.
B. **JSON ra stdout và file xoay vòng** trong thư mục `logs/` (giữ 7 ngày).
C. **Chữ thường dễ đọc ra stdout**, không theo cấu trúc.
X. Other (please specify)

[Answer]: A. JSON từng dòng ra stdout

## Q4. [Độ bền dữ liệu] SQLite chạy thế nào để không mất dữ liệu khi tiến trình dừng đột ngột?

A. **WAL + đồng bộ NORMAL:** bật chế độ WAL; chỉ sao lưu trước migration như team.md. Dừng đột ngột có thể mất tối đa giao dịch cuối chưa ghi xuống đĩa, nhưng không hỏng file.
B. **WAL + đồng bộ FULL:** mọi giao dịch đã commit đều nằm trên đĩa; chậm hơn một chút, vẫn trong mục tiêu ở quy mô demo.
C. **Như A, thêm sao lưu tự động mỗi lần khởi động** (giữ 5 bản gần nhất).
X. Other (please specify)

[Answer]: B. WAL + đồng bộ FULL

## Consolidated Summary Confirmation

Không có câu trả lời mơ hồ hay mâu thuẫn; mọi mục tiêu đều có con số.

- **Đăng nhập (Q1 A):** sai 5 lần trong 1 phút với cùng tên đăng nhập thì khóa tạm tên đó 1 phút. Thông báo vẫn là "Wrong username or password", không lộ việc bị khóa. Bộ đếm nằm trong bộ nhớ.
- **Hiệu năng API (Q2 A):** ở quy mô NFR8, API thường trả về ≤ 300 ms ở 95% lần đo tại máy chủ. Realtime vẫn ≤ 2 giây (NFR2), nối lại ≤ 5 giây (NFR3).
- **Log (Q3 A):** JSON từng dòng ra stdout, gồm thời điểm, mức, loại lỗi, route và mã yêu cầu. Không bao giờ ghi bí mật, mật khẩu, cookie hay mã QR.
- **SQLite (Q4 B):** WAL với `synchronous=FULL`: giao dịch đã commit không mất khi dừng đột ngột. Sao lưu file trước mỗi migration như team.md.
- **Giữ nguyên:** quy mô NFR8, toàn vẹn NFR4, thu hồi quyền NFR5, bảo mật NFR6 và NFR7, kiểm tra `bun run verify` trước commit.

- Looks correct
- Request changes

[Answer]: Looks correct
