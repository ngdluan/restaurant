# Thiết kế khả năng mở rộng — U3 `u3-menu-catalog`

Nguồn: `scalability-requirements.md` của U3 (NFR8.7–NFR8.9) và nền của U1 và U2 (một tiến trình, một kết nối SQLite; NFR8.1, NFR8.6; `construction/u2-staff-shop-floor/nfr-design/scalability-design.md`).

U3 không thêm tải đáng kể: nó quản lý dữ liệu menu và thêm kích thước cho `GET /menu`. Không có kiến trúc mở rộng mới, không bộ nhớ đệm, không phân vùng, không tự mở rộng; mục tiêu nền (20 bàn, 40 phiên, 60 thiết bị, 200 món, NFR8.1) do U1 giữ.

| Vấn đề | Quyết định |
|---|---|
| Quy mô menu (NFR8.7, NFR8.1) | 200 món, 15 nhóm, 60 nguyên liệu, mỗi món ≤ 30 nguyên liệu. `GET /menu` ba câu đọc cố định không phụ thuộc số món (`performance-design.md` mục 1). M4 và C1 vẽ trọn danh sách, không phân trang, không ảo hóa; ảnh nạp lười (`performance-design.md` mục 6). Kiểm tay trên điện thoại khi chạy tải |
| Chỉ mục (NFR8.7) | Chỉ thêm ba chỉ mục duy nhất trên `name_key` (nhóm và món chưa lưu trữ, nguyên liệu); chỉ mục `dish_category` của U1 giữ. Không thêm chỉ mục cho `hidden`, `archived`: 200 dòng quét toàn bảng nhanh hơn việc duy trì chỉ mục |
| Dữ liệu mẫu phóng to (NFR8.8) | Trình sinh của `demo` và `load-demo` dựng tên món `"<tên gốc> <số thứ tự>"` (số có đệm không), nên khóa `nameKey` khác nhau theo số thứ tự; nguyên liệu tương tự; nhóm giữ tên mẫu của `seed.ts`. Sinh qua đường ghi có `nameKey` (hàm `nameKey` dùng chung, `reliability-design.md` mục 6), không bypass bằng SQL thô. Kiểm: `bun run demo` rồi `load-demo` với 200 món, không lỗi `NAME_TAKEN`, chạy lại lần hai cũng không lỗi (tìm món theo `nameKey` trước khi thêm) |
| Đĩa cho ảnh món (NFR8.9, NFR8.6) | `data/uploads/` có thể chứa tới 200 ảnh 5 MB (1 GB) ở trường hợp xấu nhất; không đặt hạn mức đĩa ở bản demo. Mỗi món giữ **đúng một** file đang dùng cộng tối đa một file đang thay thế trong lúc tải (≤ 5 MB); file cũ xóa sau commit và file mồ côi dọn khi khởi động (`reliability-design.md` mục 3). Tài liệu vận hành (`infrastructure-specification.md` của U3, stage kế tiếp) ghi dung lượng tối đa, lệnh xem dung lượng và cách dọn tay. Không có bộ biến đổi ảnh nên cũng không có nhiều phiên bản kích thước của mỗi ảnh |
| Bộ nhớ khi tải ảnh | Mỗi lần `PUT` ảnh giữ tối đa 5 MB + 64 KB trong bộ nhớ (`readLimited`, `security-design.md` mục 2). Chỉ Quản lý trở lên gọi được và `prepare` chạy sau xác thực, nên số lần tải đồng thời bị giới hạn bởi số Quản lý (≤ vài người); trần cứng 6 MB của Bun chặn thân lớn hơn |
| Phát sự kiện (NFR3.3) | `dish.availability_changed` gửi tới kênh `staff` và mọi kênh `session:<id>` đang mở: ≤ 40 phiên, nên tối đa 41 phong bì mỗi lần đổi cờ. Một lần phát cho 41 kênh là việc trong bộ nhớ của `Realtime.publish`, không thêm tải đáng kể so với `cart.changed` của U1 (`reliability-design.md` mục 2) |
| Nhiều quán | Ngoài phạm vi, như ở U1 và U2: một bản cài một quán |

Không có ngưỡng tự động mở rộng, phân vùng dữ liệu hay phân phối tải.
