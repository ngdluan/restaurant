# Yêu cầu hiệu năng — U5 `u5-kitchen-waiter`

Nguồn: NFR2, NFR8 trong `requirements.md`; BR23–BR26 trong `functional-design/rules.md`; luồng trong `functional-spec.md`; mục "Bàn giao cho NFR Requirements"; mục tiêu nền của U1–U4 (NFR2.1–NFR2.21). Mã số nối tiếp mã của U4.

NFR2.1–NFR2.4 của U1 vẫn áp dụng cho mọi route U5 thêm và không lặp lại. U5 thêm ba route ghi (`revert`, `remake`, `decision`), thao tác "All →" nhiều lệnh, kéo thả và hai màn nhân viên dày.

| ID | Yêu cầu | Đo |
|---|---|---|
| NFR2.22 | `POST /items/{id}/revert`, `POST /items/{id}/remake` và `POST /cancel-requests/{id}/decision` trả về trong ≤ 300 ms ở 95% lần đo (cùng cách đo NFR2.2), kể cả khi hook `closeCancelRequest` chạy trong giao dịch. | Test integration; `latency-report` của U1 |
| NFR2.23 | Sau lùi, Remake, Approve hoặc Reject, mọi màn liên quan (K1, W1 tab Ready và Sessions, chi tiết phiên, C4 của khách) cập nhật trong ≤ 2 giây ở 95% lần đo, qua 20 lần (AC4.3.3, NFR2.1). | Test hai kết nối SSE trở lên; so với `latency-report` |
| NFR2.24 | "All →" trên thẻ tới 10 món (BR26.1): từ lúc bấm tới lúc mọi món đã chuyển và K1 vẽ xong ≤ 2 giây ở 95% lần đo (10 lệnh tuần tự, mỗi lệnh theo NFR2.22). | Test integration với thẻ 10 món |
| NFR2.25 | Kéo thả ở K1 phản hồi trực quan (nhấc, sáng cột kế) trong ≤ 100 ms sau khi bắt đầu kéo, trên thiết bị đích của NFR11, với 40 thẻ và 100 món đang hiện. Thả đúng cột thì món đổi sau ≤ NFR2.23. | Đo `performance.now` trong test render; kiểm tay trên máy tính bảng |
| NFR2.26 | Ảnh chụp kênh `kitchen` ≤ 64 KB với 40 phiên mở và 100 món chưa Cancelled (cùng ngưỡng NFR2.17); K1 cập nhật một sự kiện `item.changed` ≤ 50 ms xử lý ở máy khách. | Test đo kích thước; đo render |
| NFR2.27 | Kênh `staff` tải lại ảnh chụp ở mỗi sự kiện (hành vi U1, BR26.10): `GET /realtime/snapshot?channels=staff` ≤ 300 ms ở 95% lần đo với 20 bàn, 40 phiên mở và 60 món Ready; W1 vẽ lại ≤ 2 giây sau sự kiện. | Test dữ liệu phóng to; `latency-report` |
| NFR2.28 | NFR2.1 và NFR2.2 vẫn đạt sau khi `transition` thêm hook expired khi `to = New` và `board` thêm nhánh Take away: chạy lại `bun run verify` và `latency-report`, không xấu đi. | Chạy lại `bun run verify` |

Không đặt mục tiêu hiệu năng riêng cho hộp thoại Invite QR và Sold out ngoài NFR2.1–NFR2.3 của U1 và U3.
