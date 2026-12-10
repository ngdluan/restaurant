# Yêu cầu khả năng mở rộng — U7 `u7-recommendations`

Nguồn: NFR8 trong `requirements.md`; nền của U1–U5 (NFR8.1–NFR8.15); `functional-spec.md` (hai route đọc, truy vấn 30 ngày). Mã số nối tiếp mã của U5.

| ID | Yêu cầu | Đo |
|---|---|---|
| NFR8.16 | Ở quy mô NFR8.1 (20 bàn, 40 phiên, 60 thiết bị, 200 món) cộng 10,000 dòng `order_item` trong 30 ngày và 60 thiết bị cùng mở C1 và C3, hai route đạt NFR2.29; truy vấn nhóm không quét bảng ngoài cửa sổ nếu có chỉ mục `order(created_at)` (xem NFR8.18). | Test dữ liệu phóng to; `load-demo` |
| NFR8.17 | Dữ liệu mẫu phóng to của `demo` và `load-demo` có đơn trải trong hơn 30 ngày (một phần nằm ngoài cửa sổ), món Cancelled, hai món bằng nhau để thử thứ tự, cặp món hay đi cùng đủ điểm ≥ 2, và một giỏ không có lịch sử; không lỗi ràng buộc. | Chạy `bun run demo` và `load-demo` |
| NFR8.18 | Nếu NFR2.29 không đạt ở NFR8.16, thêm chỉ mục `order(created_at)` bằng migration có sao lưu `VACUUM INTO` trước (NFR14.2); không thêm sẵn. Quyết định ghi ở Code Generation kèm số đo. | Số đo trước và sau; `db:migrate` chạy hai lần không đổi |
| NFR8.19 | Bộ nhớ đệm chỉ giữ một khóa (Most Ordered), nhỏ hơn 1 KB; không có bộ nhớ đệm theo phiên nên không tăng theo số phiên. | Xem lại mã |

Không đặt kế hoạch mở rộng ngang: một tiến trình, một máy, như U1. Không giới hạn nghiệp vụ mới (số gợi ý cố định: 5, 3, 6).
