## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-08
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261208-table-ordering-demo/construction/u1-walking-skeleton/nfr-requirements/security-requirements.md > NFR7.2 và observability-requirements.md > NFR15.1 | NFR7.2 nói bước quét bí mật trong thư mục build nằm trong `bun run verify`, nhưng NFR15.1 định nghĩa `verify` chỉ gồm Biome, `tsc --noEmit` và `bun test` (không có bước build hay quét). Hai yêu cầu mâu thuẫn: kiểm tra "không có bí mật trong gói giao diện" không có chỗ chạy nào được cam kết. NFR7.1 ("quét lịch sử git") cũng chưa có bước tự động nào. | Thống nhất định nghĩa của `verify`: thêm bước build giao diện và bước quét giá trị biến bí mật vào NFR15.1 (hoặc nêu rõ lệnh riêng và khi nào chạy); nêu cách quét lịch sử git cho NFR7.1 hoặc ghi là kiểm tay một lần. | New |
| R-02 | Major | aidlc/spaces/default/intents/261208-table-ordering-demo/construction/u1-walking-skeleton/nfr-requirements/performance-requirements.md > NFR3.1, NFR2.3 so với rules.md BR7.4 | NFR3.1 yêu cầu đồng bộ xong ≤ 5 giây sau khi kết nối trở lại, nhưng BR7.4 cho client thử lại với độ trễ 1, 2, 4 rồi tối đa 10 giây, và NFR2.3 chỉ phát hiện mất kết nối sau 30 giây im lặng. Sau khi mạng về, lần thử kế tiếp có thể cách tới 10 giây nên có thể vượt 5 giây; điểm bắt đầu đo ("bật lại") cũng chưa rõ. | Quy định điểm bắt đầu đo (lúc mạng thật sự về hay lúc client mở luồng thành công) và đặt trần độ trễ thử lại phù hợp (ví dụ ≤ 3 giây), hoặc sửa NFR3.1 cho khớp BR7.4. | New |
| R-03 | Minor | aidlc/spaces/default/intents/261208-table-ordering-demo/construction/u1-walking-skeleton/nfr-requirements/security-requirements.md > NFR6.4 và NFR6.3 | Chỉ nêu băm argon2id và QR ≥ 128 bit. Chưa nêu độ ngẫu nhiên và việc chỉ lưu băm của token `staff_session` và token `guest_device` (contract ghi `deviceTokenHash` chỉ lưu băm), chưa nêu tham số argon2id, và chưa nêu giới hạn độ dài mật khẩu/đầu vào đăng nhập (tránh băm chuỗi quá dài). | Thêm yêu cầu: token phiên và token thiết bị ≥ 128 bit, chỉ lưu băm; ghi tham số argon2id; giới hạn độ dài mật khẩu và kích thước thân yêu cầu. | New |
| R-04 | Minor | aidlc/spaces/default/intents/261208-table-ordering-demo/construction/u1-walking-skeleton/nfr-requirements/performance-requirements.md > NFR2.2 | NFR2.2 liệt kê đăng nhập trong nhóm ≤ 300 ms ở p95, nhưng băm argon2id cố ý chậm; chưa có tham số nên chưa chắc đạt cùng lúc với NFR6.4 và NFR6.5. | Ghi tham số argon2id đủ chậm mà vẫn trong 300 ms, hoặc tách đăng nhập khỏi NFR2.2 với mục tiêu riêng. | New |
| R-05 | Minor | aidlc/spaces/default/intents/261208-table-ordering-demo/construction/u1-walking-skeleton/nfr-requirements/security-requirements.md > mục Yêu cầu (thiếu) | Chưa có yêu cầu về CSRF cho thao tác ghi dùng cookie (chỉ dựa vào SameSite=Lax), tiêu đề bảo mật/CSP để giảm tác hại XSS, và cookie `Secure` khi chạy qua `http://localhost` trên Safari. | Thêm yêu cầu tối thiểu (kiểm Origin cho POST/PATCH hoặc ghi rõ chấp nhận SameSite=Lax; CSP cơ bản; cách chạy cookie Secure khi phát triển local). | New |
| R-06 | Minor | aidlc/spaces/default/intents/261208-table-ordering-demo/construction/u1-walking-skeleton/nfr-requirements/security-requirements.md > NFR6.5 | Khóa theo tên đăng nhập cho phép kẻ tấn công khóa tài khoản thật (kể cả super admin) liên tục, và bộ đếm trong bộ nhớ không có giới hạn kích thước với tên không tồn tại. | Ghi nhận rủi ro đã chấp nhận (demo) và đặt trần số mục trong bộ đếm. | New |
| R-07 | Minor | aidlc/spaces/default/intents/261208-table-ordering-demo/construction/u1-walking-skeleton/nfr-requirements/observability-requirements.md > NFR7.3 | Danh sách khóa bị lọc khỏi log chưa gồm token `guest_device`/`staff_session` dưới dạng khác, và stack lỗi 5xx (NFR14.5) có thể mang giá trị bí mật. Mã QR thô nằm trong đường dẫn `/join/{code}`; NFR14.4 đã dùng mẫu route nên ổn, nhưng cần ghi rõ cho log lỗi và stack. | Mở rộng bộ lọc và nêu rằng đường dẫn thật không bao giờ vào log, kể cả trong stack. | New |
| R-08 | Minor | aidlc/spaces/default/intents/261208-table-ordering-demo/construction/u1-walking-skeleton/nfr-requirements/security-requirements.md > NFR5.1, NFR6.2 | Thu hồi quyền chỉ phủ thao tác ghi. Chưa nêu rõ luồng SSE/snapshot của khách phải bị từ chối hoặc đóng sau checkout (BR7.2) và luồng của nhân viên phải đóng khi phiên đăng nhập hết hạn. | Thêm tiêu chí kiểm cho kênh `session:<id>` sau checkout và luồng nhân viên sau hết hạn 12 giờ. | New |
| R-09 | Minor | tích hợp ngoài U1 (không mở file) | NFR12 đánh dấu N/A cho `u8-ai-assistant`; khóa API AI (NFR7.1) và giới hạn câu hỏi thuộc Unit khác. | Đảm bảo U8 kế thừa NFR7.1–NFR7.3 và quét bí mật trong `verify`. | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| Đối chiếu traceability.json với NFR1–NFR16 | Đủ 16 mã; NFR12 N/A có lý do (U8); các mã dẫn xuất (NFR1.1 ... NFR16.1) đều có trong các file yêu cầu | Phủ đầy đủ; NFR1 chỉ phủ phần lát cắt U1 (có ghi U5, U6 làm phần còn lại) |
| Kiểm khớp số liệu với upstream | NFR2/NFR3/NFR8, BR7.4 heartbeat 15/30 giây, idempotency 24 giờ, cookie flags, 15 phút QR đều khớp, ngoại trừ mâu thuẫn trễ thử lại (finding Major thứ hai) | Một mâu thuẫn thực sự |
| Kiểm khớp công nghệ với team.md | Bun, Biome, `tsc --noEmit`, `bun test` khớp; `verify` chưa gồm quét bí mật | Xem finding Major thứ nhất |

### Summary

Các yêu cầu đo được và phủ đủ NFR1–NFR16; kiểm soát bảo mật phủ phân quyền, phiên khách, thu hồi sau checkout, QR, băm mật khẩu, cookie, chống dò mật khẩu, kiểm đầu vào và bí mật. Hai điểm Major cần sửa nhưng không chặn (mức tối đa cho READY): định nghĩa `verify` mâu thuẫn với bước quét bí mật, và mục tiêu đồng bộ ≤ 5 giây mâu thuẫn với độ trễ thử lại tối đa 10 giây.
