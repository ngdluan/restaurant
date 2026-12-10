# Yêu cầu độ tin cậy — U2 `u2-staff-shop-floor`

Nguồn: NFR4, NFR5, NFR14 trong `requirements.md`; BR11.5–BR11.10, BR12.3, BR13.1–BR13.3 trong `rules.md`; migration trong `entities.md`; nền độ tin cậy của U1 (NFR4.1–NFR4.2, NFR14.1–NFR14.6). Mã số nối tiếp mã của U1.

| ID | Yêu cầu | Đo |
|---|---|---|
| NFR4.3 | Tạo tài khoản, đổi vai trò, khóa, đặt lại mật khẩu và xóa hoặc lưu trữ bàn đều là thao tác tất cả hoặc không có gì. Các kiểm tra (quyền, trùng tên, phiên mở của bàn) đọc và ghi trong cùng một giao dịch ghi của U1, nên hai người thao tác đồng thời không tạo trùng tên đăng nhập hay tên bàn, và không xóa bàn vừa có phiên mở (BR11.10, BR13.1, BR13.3). | Test: hai yêu cầu đồng thời cùng tên (đúng một thành công); xóa bàn đồng thời với mở phiên |
| NFR4.4 | Lưu logo không để hệ thống ở trạng thái nửa vời: file mới được ghi xong trước, dòng `ShopSettings` cập nhật trong giao dịch, file cũ xóa sau khi giao dịch thành công. Lỗi ở bất kỳ bước nào thì logo hiện tại vẫn dùng được và hiển thị đúng (BR12.3). | Test giả lỗi ghi file và lỗi giao dịch: logo cũ còn nguyên, không có dòng trỏ tới file không tồn tại |
| NFR4.5 | Yêu cầu gửi lại do mạng (cùng khóa Idempotency, NFR4.2 của U1) cho tạo tài khoản và tạo bàn không tạo bản ghi thứ hai; yêu cầu thay đổi logo hay thông tin quán gửi lại cho cùng kết quả. | Test gửi lại cùng khóa cho `POST /admin/accounts` và `POST /admin/tables` |
| NFR5.2 | Quyền mới có hiệu lực ngay cho mọi yêu cầu HTTP: từ yêu cầu kế tiếp của người bị đổi vai trò, khóa hoặc đặt lại mật khẩu, không có khoảng cho phép nào giữ quyền cũ. Riêng kênh SSE đang mở là ngoại lệ có giới hạn: kênh bị đóng trong ≤ 15 giây (một chu kỳ heartbeat, NFR6.13), và trong khoảng đó người bị khóa vẫn có thể nhận sự kiện đã đẩy sẵn; việc thu hồi chỉ được tính xong khi kênh đóng. | Test: đổi vai trò rồi gọi lại ngay; khóa rồi kiểm cookie cũ và kênh SSE |
| NFR14.7 | Migration của U2 (thêm `logoMime`, `logoVersion`, `nameKey`, đổi chỉ mục tên bàn) chạy qua `db:migrate` của U1, tức là sao lưu `VACUUM INTO` trước khi áp dụng (NFR14.2). Nếu hai bàn chưa lưu trữ trùng `nameKey` thì migration dừng, báo tên trùng và không sửa gì; người vận hành đổi tên rồi chạy lại. `scripts/db-migrate.ts` của U1 chưa có bước kiểm này nên Code Generation của U2 thêm một bước kiểm trùng `nameKey` chạy trước khi áp dụng migration. | Test migration trên dữ liệu có hai bàn trùng tên khác hoa thường: dừng, cơ sở dữ liệu giữ nguyên |

Không đặt SLA khả dụng riêng cho U2: nó chạy chung tiến trình với U1 và thừa hưởng mục tiêu của U1.
