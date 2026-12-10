# Yêu cầu hiệu năng — U4 `u4-sessions-cart`

Nguồn: NFR2, NFR8 trong `requirements.md`; BR19–BR22 trong `rules.md`; luồng trong `functional-spec.md`; mục tiêu nền của U1–U3 (NFR2.1–NFR2.15). Mã số nối tiếp mã của U3.

NFR2.1–NFR2.4 của U1 vẫn áp dụng cho mọi route U4 thêm và không lặp lại. U4 thêm các thao tác giỏ, gửi đơn có so phiên bản, yêu cầu hủy món và mã mời.

| ID | Yêu cầu | Đo |
|---|---|---|
| NFR2.16 | Các route ghi giỏ (`POST/PATCH/DELETE /cart/lines`) và `POST /cart/submit` trả về trong ≤ 300 ms ở 95% lần đo, với giỏ 30 dòng, cùng cách đo với NFR2.2. | Test integration có giỏ 30 dòng; `latency-report` của U1 |
| NFR2.17 | Sự kiện `cart.changed` tới mọi thiết bị khác của phiên trong ≤ 2 giây (cùng mức NFR2.1). Kích thước thân sự kiện với giỏ 30 dòng ≤ 16 KB; ảnh chụp `GET` giỏ/History ≤ 64 KB với 40 phiên mở. | Test: hai kết nối SSE, đo thời gian và kích thước |
| NFR2.18 | `POST /cancel-requests`, `POST /cancel-requests/{id}/withdraw` và `GET /tables` (có `pendingCancelRequests`) trả về ≤ 300 ms ở 95% lần đo; huy hiệu M1 và cờ "Cancel requested" hiện trên màn nhân viên trong ≤ 2 giây sau khi gửi hay rút. | Test integration hai kết nối SSE; `latency-report` |
| NFR2.19 | `POST /join` và `GET /join` (chuyển phiên, nhận lại thiết bị, xem trước liên kết) trả về ≤ 300 ms ở 95% lần đo; tranh chấp hai thiết bị cùng mã phân xử trong một `writeTx` (BR19.3) mà không thêm vòng chờ. | Test tranh chấp 2 thiết bị đồng thời |
| NFR2.20 | Tìm món ở C1w lọc phía máy khách (Q1): phản hồi ≤ 100 ms trên 200 món sau mỗi lần gõ, không gọi máy chủ. | Test render với 200 món; đo `performance.now` trong test |
| NFR2.21 | NFR2.1 và NFR2.2 vẫn đạt sau khi `mergeItem` đổi sang so cặp (version, cancelRevision) (BR22.7): `bun run verify` và `latency-report` chạy lại và không xấu đi. | Chạy lại `bun run verify` |

Không đặt mục tiêu hiệu năng riêng cho C7 (mời) ngoài các mục trên.
