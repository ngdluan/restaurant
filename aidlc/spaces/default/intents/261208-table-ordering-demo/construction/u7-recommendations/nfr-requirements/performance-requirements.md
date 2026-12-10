# Yêu cầu hiệu năng — U7 `u7-recommendations`

Nguồn: NFR2, NFR8 trong `requirements.md`; BR27–BR29 trong `functional-design/rules.md`; luồng trong `functional-spec.md`, mục "Bàn giao cho NFR Requirements"; nền của U1–U5 (NFR2.1–NFR2.28). Mã số nối tiếp mã của U5.

NFR2.1–NFR2.4 của U1 vẫn áp dụng cho mọi route U7 thêm. U7 chỉ thêm hai route **đọc**, một truy vấn nhóm trong 30 ngày và hai khối giao diện; không có route ghi, không có sự kiện SSE.

| ID | Yêu cầu | Đo |
|---|---|---|
| NFR2.29 | `GET /recommendations/most-ordered` và `GET /sessions/{id}/recommendations/together` trả về trong ≤ 150 ms ở 95% lần đo, tính cả lần không trúng bộ nhớ đệm, với dữ liệu phóng to: 200 món, 40 phiên, 10,000 dòng `order_item` trong 30 ngày (NFR8.1). | Test integration trên dữ liệu phóng to; `latency-report` của U1 theo `route` |
| NFR2.30 | Truy vấn của hai route không phụ thuộc số món hay số đơn theo kiểu N+1: `mostOrdered` dùng đúng một truy vấn nhóm cộng `listOnSale` (ba truy vấn theo NFR2.10); `together` dùng đúng một truy vấn `coOccurrence`, một lần đọc giỏ và `listOnSale`. Số truy vấn không đổi khi giỏ có 1 hay 20 dòng. | Test đếm truy vấn (cùng cách NFR2.10) |
| NFR2.31 | Trúng bộ nhớ đệm (BR27.5) của `most-ordered` trả về trong ≤ 20 ms ở 95% lần đo và không chạm cơ sở dữ liệu. | Test với `Clock` giả: lần hai trong 60 giây không sinh truy vấn |
| NFR2.32 | Gợi ý không làm chậm màn hiện có: thời gian từ lúc mở C1 tới lúc danh sách món hiện đủ không tăng quá 100 ms so với trước U7 (gợi ý tải song song, không chặn vẽ), và thời gian thêm món vào giỏ (NFR2.2) không đổi. | Test render C1 với `most-ordered` chậm 2 giây: danh sách vẫn hiện ngay; chạy lại `latency-report` |
| NFR2.33 | Khối C3 làm mới trong ≤ 1 giây sau khi `cart.version` đổi ở 95% lần đo (300 ms chậm gộp, BR29.2, cộng NFR2.29); nhiều thay đổi giỏ liên tiếp trong 300 ms chỉ sinh một yêu cầu. | Test máy khách với bộ đếm thời gian giả |
| NFR2.34 | NFR2.1 và NFR2.2 vẫn đạt khi bật U7: chạy lại `bun run verify` và `latency-report` trên `load-demo`, không xấu đi. | Chạy lại `bun run verify` |

Không đặt mục tiêu riêng cho độ tươi của nhãn: nhãn có thể trễ tới 60 giây so với đơn mới (BR27.5, quyết định thiết kế).
