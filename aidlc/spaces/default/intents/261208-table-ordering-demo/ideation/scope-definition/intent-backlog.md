# Intent Backlog — Demo đặt món tại bàn

Đầu vào: `scope-document.md`, `intent-statement.md`, `feasibility-assessment.md`, `constraint-register.md`.

Ưu tiên theo MoSCoW (người yêu cầu xác nhận) và thứ tự rủi ro trước (Scope Q6). Cột "Thứ tự" là thứ tự đề xuất thực hiện.

## Phần 1 — Bản demo (POC)

| Thứ tự | ID | Proto-unit | MoSCoW | Phụ thuộc | Giá trị / lý do |
|---|---|---|---|---|---|
| 1 | IB-01 | Kiểm chứng sớm S1–S4 | Must | — | Giảm rủi ro R2–R5 trước khi chốt thiết kế |
| 2 | IB-02 | Nền repo, môi trường local, dữ liệu mẫu (user theo vai trò, món, nguyên liệu, bàn) | Must | IB-01 | Mọi phần khác dựa vào; dựng được từ repo sạch |
| 3 | IB-03 | Đăng nhập nhân viên theo vai trò (Quản lý / Phục vụ / Bếp) + super admin nạp sẵn | Must | IB-02 | Mỗi vai trò vào đúng màn hình của mình |
| 4 | IB-04 | Mở phiên trên bàn (nhiều phiên/bàn) + QR có thời hạn | Must | IB-03 | Bắt đầu ca phục vụ; nền cho tách đơn 1-A/1-B |
| 5 | IB-05 | Khách xem menu, giỏ, gửi đơn qua QR | Must | IB-04 | Giá trị cốt lõi: khách tự gọi món |
| 6 | IB-06 | Bếp nhận đơn, cập nhật trạng thái; realtime tới khách và phục vụ (SSE, tự khôi phục) | Must | IB-05 | Khép vòng đơn hàng; tiêu chí realtime ổn định |
| 7 | IB-07 | Checkout từng phiên: tổng tiền, thu hồi quyền | Must | IB-05 | Khép ca phục vụ; tiêu chí bị từ chối 100% sau checkout |
| 8 | IB-08 | Phục vụ đặt hộ | Must | IB-05 | Giảm việc khi khách cần hỗ trợ |
| 9 | IB-09 | Quản lý bàn (tạo/sửa) | Must | IB-03 | Quán tự cấu hình bàn |
| 10 | IB-10 | Quản lý menu: món, nhóm món, giá, mô tả, ảnh upload cục bộ, ẩn/hiện | Must | IB-03 | Quán tự cấu hình menu |
| 11 | IB-11 | Cài đặt quán cơ bản: tên, logo, thông tin liên hệ | Must | IB-03 | Quán chưa xác định nên thương hiệu phải đổi được |
| 12 | IB-12 | Super admin: thêm tài khoản nhân viên, đổi vai trò | Must | IB-03 | Quản lý nhân sự tối thiểu |
| 13 | IB-13 | Thẻ món nâng cao: giá gốc + % giảm, "Best Pick", "Most Ordered", kcal | Should | IB-10 | Giống mockup; tăng tiện lợi khi chọn món |
| 14 | IB-14 | Quản lý nguyên liệu + gắn nguyên liệu vào món + trường lưu vector | Should | IB-10 | Thông tin món đầy đủ cho AI tư vấn |
| 15 | IB-15 | AI tư vấn ở màn chọn món (DeepSeek, dự phòng Google; khách xác nhận từng gợi ý) | Should | IB-05, IB-14 | Hỗ trợ khách chọn món; có thể tắt mà không ảnh hưởng ca phục vụ |
| 16 | IB-16 | AI tạo món nhanh (nhập tên, agent điền thông tin và nguyên liệu) | Could | IB-10, IB-14, IB-15 | Giúp quản lý tạo món nhanh |

Mốc "ca phục vụ đầu-cuối" đạt khi IB-01 tới IB-07 xong ở mức tối thiểu.

## Phần 2 — Backlog sau bản demo (thứ tự do người yêu cầu chọn, Scope Q7)

| Thứ tự | ID | Hạng mục | Ghi chú |
|---|---|---|---|
| 1 | BL-01 | Cấu hình quán nâng cao: ngôn ngữ hiển thị, quảng cáo khi không hoạt động, phân quyền chi tiết theo tính năng | Mở rộng từ IB-11 và IB-12 |
| 2 | BL-02 | Kho và nguyên liệu: tồn kho, giới hạn số lượng món ("x left"), trừ nguyên liệu theo tỉ lệ, cảnh báo sắp hết | Mở rộng từ IB-14 |
| 3 | BL-03 | Thiết bị đặt món cố định tại quán, gắn với bàn | Cần IB-04 |
| 4 | BL-04 | Đặt chỗ trước | Cần BL-05 nếu khách phải đăng nhập |
| 5 | BL-05 | SSO và tài khoản khách tự đăng ký (basic auth + SSO) | — |
| 6 | BL-06 | Thanh toán trực tuyến | — |

Ngoài hai danh sách trên (chưa xếp thứ tự): embedding và tìm kiếm vector cho AI, CI, nhiều quán trên một hệ thống, đa ngôn ngữ, lưu ảnh trên dịch vụ ngoài.

## Assumptions & Open Questions

- [assumption] BL-04 (đặt chỗ) có thể phụ thuộc BL-05 (tài khoản khách); docs/brief.md nói khách đăng nhập bằng tài khoản đã đăng ký để đặt chỗ trước. Người yêu cầu vẫn giữ thứ tự đã chọn; phụ thuộc này sẽ được xem lại khi lên kế hoạch backlog.
