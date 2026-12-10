# Yêu cầu khả năng mở rộng — U4 `u4-sessions-cart`

Nguồn: NFR8 trong `requirements.md`; nền của U1–U3 (NFR8.1–NFR8.9); Q4 và Q6 trong `functional-spec.md` (không giới hạn số dòng giỏ, số thiết bị). Mã số nối tiếp mã của U3.

| ID | Yêu cầu | Đo |
|---|---|---|
| NFR8.10 | Ở quy mô NFR8.1 (40 phiên, 60 thiết bị), giỏ mỗi phiên tới 50 dòng và 6 thiết bị mỗi phiên vẫn đạt NFR2.16–NFR2.18. Không đặt trần nghiệp vụ; trần kỹ thuật theo NFR6.25 và NFR6.26. | Test integration giỏ 50 dòng, 6 thiết bị |
| NFR8.11 | Số yêu cầu hủy mở mỗi phiên không giới hạn nghiệp vụ; `GET /tables` với 20 bàn, mỗi bàn tới 10 yêu cầu mở vẫn ≤ 300 ms (`pendingCancelRequests` được gộp trong một truy vấn, không một truy vấn cho mỗi bàn). | Test dữ liệu phóng to |
| NFR8.12 | Dữ liệu mẫu phóng to của `demo` và `load-demo` tạo được giỏ, mã mời và yêu cầu hủy theo quy mô trên mà không lỗi ràng buộc. | Chạy `bun run demo` và `load-demo` |

Không đặt kế hoạch mở rộng ngang: một tiến trình, một máy, như U1.
