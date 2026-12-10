# Yêu cầu hiệu năng — U1 `u1-walking-skeleton`

Nguồn: NFR2, NFR3, NFR8 trong `requirements.md`; BR7.x trong `rules.md`; luồng realtime trong `functional-spec.md`; SSE và AsyncAPI trong `contract-summary.md`; câu trả lời Q2 trong `nfr-requirements-questions.md`.

Mọi mục tiêu đo ở quy mô NFR8: 20 bàn, 40 phiên mở, 60 thiết bị kết nối realtime, 200 món.

| ID | Yêu cầu | Đo |
|---|---|---|
| NFR2.1 | Một thay đổi (gửi đơn, đổi trạng thái món, đổi giỏ, checkout) hiện trên các màn liên quan trong ≤ 2 giây ở 95% lần đo, qua mạng local hoặc tunnel. Sự kiện đẩy ngay sau commit, không gom lô (BR7.5). | 20 lần đo từ lúc bấm tới lúc màn khác đổi |
| NFR2.2 | API thường (mở phiên, tạo QR, xem menu, giỏ, gửi đơn, đổi trạng thái, checkout) trả về trong ≤ 300 ms ở 95% lần đo, đo tại máy chủ từ lúc nhận yêu cầu tới lúc gửi xong phản hồi (Q2 A). | Thời gian xử lý ghi trong log (`durationMs`), tính phân vị 95 trên một lượt chạy kịch bản NFR1 |
| NFR2.4 | Đăng nhập (băm argon2id cố ý chậm) trả về trong ≤ 1 giây ở 95% lần đo. | Như NFR2.2 |
| NFR2.3 | Heartbeat SSE 15 giây; client coi là mất kết nối sau 30 giây không nhận gì (BR7.4). | Test với đồng hồ giả |
| NFR3.1 | Tính từ lúc luồng SSE mới mở được (mạng đã có lại), màn đồng bộ xong trong ≤ 5 giây: lấy ảnh chụp, áp dụng sự kiện còn thiếu (BR7.3). Khi trình duyệt báo có mạng lại (`online`) hoặc tab hiện lại, client thử nối ngay, không chờ hết backoff; backoff tối đa 10 giây (BR7.4) chỉ áp dụng khi máy chủ không trả lời. | Ngắt mạng 30 giây trong lúc có 3 thay đổi, rồi bật lại |
| NFR8.1 | Với dữ liệu mẫu phóng to theo NFR8, NFR2.1 và NFR2.2 vẫn đạt. | Chạy kịch bản với 60 kết nối SSE mô phỏng |

Không đặt mục tiêu thông lượng hay hiệu năng cao hơn NFR8.
