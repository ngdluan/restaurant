# Yêu cầu bảo mật — U4 `u4-sessions-cart`

Nguồn: NFR5, NFR6, NFR7 trong `requirements.md`; BR19–BR22 trong `rules.md`; mục "Bàn giao cho NFR Requirements" trong `functional-spec.md`; nền bảo mật của U1–U3 (NFR6.1–NFR6.22). Mã số nối tiếp mã của U3.

## Mô hình đe dọa của U4

- **Chiếm thiết bị / lấy token người khác:** biết Idempotency-Key của người thắng để lấy lại token (BR19.8); mã mời bị đoán hay dùng lại.
- **Thiết bị đã checkout hoặc đã rời phiên vẫn ghi giỏ, gửi đơn, gửi yêu cầu hủy.**
- **Khách xem hay hủy món của phiên khác** (đoán id món, id yêu cầu hủy).
- **Lạm dụng:** gửi dồn dập ghi giỏ, tạo mã mời liên tục, ghi chú hủy rất dài.
- **XSS lưu trữ:** ghi chú hủy và nhãn thiết bị hiện ở màn bếp/phục vụ.

Ngoài phạm vi, như U1: kẻ tấn công trên máy chủ.

## Yêu cầu

| ID | Yêu cầu | Đo / kiểm |
|---|---|---|
| NFR6.23 | Mọi route giỏ, gửi đơn, hủy món và rút yêu cầu kiểm thiết bị đã vào đúng phiên đang mở (`authenticateDevice`), thiết bị chưa `leftAt`; ngay sau checkout hay khi thiết bị rời phiên, 100% thao tác ghi bị từ chối (`SESSION_CLOSED` hoặc `FORBIDDEN`). Nhánh "cookie khớp" của `POST /join` replay cũng kiểm phiên còn mở và thiết bị chưa rời (BR19.8). | Test gọi mọi route ghi của U4 sau checkout và sau khi rời phiên |
| NFR6.24 | Khách chỉ đọc/ghi món và yêu cầu hủy thuộc phiên của mình; id của phiên khác trả 404 (BR21.1, BR21.8), không phân biệt "không tồn tại" với "của phiên khác". Rút yêu cầu chỉ người gửi (đúng thiết bị) hoặc Waiter, Manager, SuperAdmin (Q3); Kitchen không rút. | Test chéo hai phiên; test từng vai trò rút yêu cầu |
| NFR6.25 | Giới hạn thân: `cart/lines`, `cart/submit`, `cancel-requests`, `withdraw` thêm vào `BODY_LIMITS` với 8 KB; mọi route khác giữ 64 KB. Ghi chú hủy ≤ 200 ký tự, kiểm ở máy chủ. | Test thân 8 KB + 1 byte; ghi chú 201 ký tự bị 400 |
| NFR6.26 | Giới hạn tốc độ kỹ thuật: tối đa 120 yêu cầu ghi mỗi thiết bị mỗi phút (và 120 mỗi tài khoản nhân viên) trên route ghi của U4, quá thì trả `RATE_LIMITED` (429) kèm `Retry-After`; tạo mã mời tối đa 10 mã mỗi thiết bị mỗi phút. Đây chỉ là trần chống lạm dụng, không đổi quyết định nghiệp vụ "không giới hạn" (Q4, Q6). | Test: 121 yêu cầu trong một phút; 11 mã mời |
| NFR6.27 | Mã mời là chuỗi ngẫu nhiên ≥ 128 bit (CSPRNG), dùng một lần, có hạn (NFR6 của U1); `POST /join` không tiết lộ lý do chi tiết quá mức ngoài ba lý do của C6 (BR22.6). Idempotency-Key không băm bí mật nào mới; token thiết bị chỉ cấp lại cho cookie khớp thiết bị. | Test mã đoán sai, mã đã dùng, hết hạn |
| NFR6.28 | Ghi chú hủy, nhãn thiết bị "Guest N" và nhãn nhân viên chung ("Waiter"/"Manager", BR20.7) hiện dưới dạng văn bản, không qua `dangerouslySetInnerHTML`; không lộ `displayName` nhân viên cho khách. | Quét mã `apps/web`; test render ghi chú chứa `<script>` |
| NFR7.6 | U4 không thêm khóa hay bí mật; log không ghi token thiết bị hay nội dung ghi chú hủy đầy đủ. | `scan-secrets` giữ nguyên; test bắt log |

## Quyết định chủ động bỏ qua

- Không dùng CAPTCHA hay chặn IP: trần tốc độ theo thiết bị là đủ ở quy mô demo.
- Cửa sổ 60 giây của BR19.8 là giảm thiểu, không phải bảo đảm tuyệt đối: khóa là UUID ngẫu nhiên không nằm trong URL.
