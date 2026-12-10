# Risk and Sequencing Rationale — Demo đặt món tại bàn

Một **Bolt** là một lượt xây một phần việc, kết thúc bằng thứ chạy được. **Walking skeleton** (Cockburn) là lát cắt mỏng nhất chạy trọn luồng, dựng trước để chứng minh các phần ghép được với nhau.

## Cách sắp thứ tự

Kế hoạch kết hợp ba cách sắp thứ tự, mỗi cách cho một đoạn:

1. **Rủi ro trước, cho Bolt 0:** bốn spike S1–S4 kiểm những giả định có thể buộc phải đổi kiến trúc (NFR16):
   - Bun chạy TanStack Start;
   - ADK chạy trên Bun;
   - chuyển nhà cung cấp AI;
   - SSE qua tunnel.

   Đây là cách làm rủi ro trước của Cohn: làm sớm việc có độ bất định cao nhất.
2. **Walking skeleton trước, cho Bolt 1–4:** U1 chứng minh trọn luồng đăng nhập → phiên + QR → đặt món → bếp qua SSE → checkout, trên một tiến trình và một SQLite (ADR-011). Đây là thực hành đã chốt ở `team.md`.
   - U1 được chia 4 Bolt (Q2), mỗi Bolt có demo riêng, để phát hiện vấn đề sớm hơn so với một Bolt XL. Review R-06 ở Units Generation đã nêu U1 quá lớn.
   - Bạn chỉ xác nhận lát cắt một lần, sau Bolt 4.
3. **Giá trị trước, cho Bolt 5–11 (Q1 A):**
   - U3 → U4 → U5 → U6 hoàn thành **lần giao đầu**: một ca phục vụ đầy đủ với 1-A, 1-B, QR, đặt hộ, bếp cập nhật, checkout.
   - U2 (cấu hình quán) đi sau. Cho tới lúc đó, tên quán và logo dùng dữ liệu mẫu, đủ cho demo.
   - U7 và U8 (Should/Could) đi cuối, vì bỏ chúng thì lần giao đầu vẫn trọn.

Không dùng mô hình chấm điểm WSJF (giá trị cộng độ gấp cộng giảm rủi ro, chia cho độ lớn; Reinertsen/SAFe): với 8 Unit và một người làm, giải thích bằng lời ở trên đủ rõ và dễ kiểm tra hơn.

## Kiểm theo đồ thị phụ thuộc

| Bolt | Unit | Phụ thuộc (`unit-of-work-dependency.md`) | Đã xong trước? |
|---|---|---|---|
| 1–4 | U1 | — | ✓ |
| 5 | U3 | U1 | ✓ |
| 6 | U4 | U1 | ✓ |
| 7 | U5 | U1, U3, U4 | ✓ (Bolt 1–6) |
| 8 | U6 | U4, U5 | ✓ (Bolt 6, 7) |
| 9 | U2 | U1 | ✓ |
| 10 | U7 | U3 | ✓ |
| 11 | U8 | U3 | ✓ |

Thứ tự là một cách đi hợp lệ theo phụ thuộc: không Unit nào đi trước Unit mà nó phụ thuộc. U2 đi sau U6 dù chỉ cần U1. Đó là lựa chọn theo giá trị (Q1 A), không vi phạm đồ thị.

Engine xây Unit theo đồ thị phụ thuộc và lựa chọn chạy tuần tự từng Unit. Thứ tự trong file này là lý do và kế hoạch đề xuất. Unit đầu tiên engine xây là U1, đúng lát cắt đầu-cuối.

## Rủi ro chính và nơi xử lý

| Rủi ro | Mức | Xử lý ở | Cách giảm |
|---|---|---|---|
| Bun không chạy TanStack Start (S1) | Cao | Bolt 0 | Dự phòng: build web bằng Vite thuần (React + TanStack Router), Elysia phục vụ file tĩnh |
| SSE bị tunnel cắt (S4) | Cao | Bolt 0, 3 | Heartbeat 15 giây; nối lại bằng ảnh chụp (C9); dự phòng là long-polling `/realtime/snapshot` |
| ADK không chạy trên Bun hoặc không gọi được DeepSeek (S2, S3) | Trung bình | Bolt 0, 11 | U8 gọi HTTP trực tiếp, bỏ ADK cho nhà cung cấp đó (Open question C15) |
| U1 quá lớn, lâu mới thấy kết quả | Trung bình | Bolt 1–4 | Chia 4 Bolt có demo riêng |
| Quy tắc hủy (ADR-003) chưa sửa trong requirements và stories | Trung bình | Trước Bolt 6 | Sửa ở đầu Functional Design của U4; test phân quyền dùng `x-roles` làm chuẩn |
| Va chạm mã giữa U4 và U5 ở KitchenWorkflow | Thấp | Bolt 6, 7 | Mỗi hàm hủy một chủ; U5 chạy sau U4 |
| Thời hạn dưới 2 tuần | Trung bình | Toàn bộ | U7, U8 đi cuối và có thể cắt; lần giao đầu xong ở Bolt 8 |

## Điều chưa chắc

- Thời lượng từng Bolt chưa ước lượng. Sau Bolt 4, dùng tốc độ thực tế của U1 để quyết định có cắt U7 và U8 không.
