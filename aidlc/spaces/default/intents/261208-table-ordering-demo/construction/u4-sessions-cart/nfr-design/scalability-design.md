# Thiết kế khả năng mở rộng — U4 `u4-sessions-cart`

Nguồn: `scalability-requirements.md` của U4 (NFR8.10–NFR8.12), nền của U1–U3 (NFR8.1, NFR8.9).

Một tiến trình, một máy; không mở rộng ngang. Mục tiêu NFR8.1 (20 bàn, 40 phiên, 60 thiết bị) của U1 giữ nguyên.

| Việc | Thiết kế | Yêu cầu |
|---|---|---|
| Giỏ 50 dòng, 6 thiết bị | Không trần nghiệp vụ; trần kỹ thuật là thân 8 KB và 120 ghi/phút (`security-design.md` mục 3, 4). Ảnh chụp giỏ tối đa vài chục KB; mỗi thiết bị một kết nối SSE như U1, nên 6 thiết bị chỉ nhân bản sự kiện nhỏ | NFR8.10 |
| `GET /tables` với 10 yêu cầu mở mỗi bàn | Một truy vấn `GROUP BY`, xem `performance-design.md` mục 3 | NFR8.11 |
| Dữ liệu mẫu phóng to | `demo` và `load-demo` thêm giỏ, mã mời và yêu cầu hủy hợp lệ theo ràng buộc `decision IS NULL` duy nhất mỗi món | NFR8.12 |
| Dung lượng đĩa | U4 không thêm tệp; chỉ thêm vài bảng nhỏ vào SQLite | NFR8.9 |
