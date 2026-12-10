# Yêu cầu độ tin cậy — U7 `u7-recommendations`

Nguồn: NFR3, NFR4, NFR5, NFR12, NFR14 trong `requirements.md`; BR27–BR29 trong `rules.md`; nền của U1–U5 (NFR3.1–NFR3.6, NFR4.1–NFR4.15, NFR5.1–NFR5.5, NFR14.1–NFR14.24). Mã số nối tiếp mã của U5.

| ID | Yêu cầu | Đo |
|---|---|---|
| NFR3.7 | Mất kết nối rồi nối lại: C1 tải lại menu và `most-ordered` cùng lúc (cùng điều kiện snapshot); C3 tải lại `together` ở lần đổi giỏ kế tiếp hoặc khi vào lại. Không có trạng thái treo: kết quả về muộn của yêu cầu cũ bị bỏ (BR29.2). | Test ngắt SSE rồi nối lại; test hai yêu cầu chồng nhau |
| NFR4.16 | Hai route là đọc thuần trong một ảnh chụp nhất quán: `mostOrdered` và `together` đọc trong một lần gọi `read` của ApiLayer (cùng cách `/history`), không ghi, không giao dịch ghi, không phát sự kiện, không khóa ghi. | Xem lại mã; test: số dòng và `version` bảng không đổi sau khi gọi |
| NFR4.17 | Kết quả luôn nhất quán với quy tắc: không bao giờ trả món Hidden, archived, Sold out (với `together`), món trong giỏ, hay đếm món Cancelled; không quá 5 và 3 phần tử; không trùng id. | Test thuộc tính trên dữ liệu ngẫu nhiên có cố định hạt giống |
| NFR4.18 | Hai lần gọi liên tiếp với cùng dữ liệu và cùng `Clock` trả cùng thứ tự (xếp ổn định theo tổng, tên, `dishId`). | Test gọi hai lần so sánh |
| NFR5.6 | Quyền thu hồi sau checkout: `together` của phiên đã đóng trả 200 rỗng (BR28.5); thiết bị đã bị thu hồi bị kiểm quyền như mọi route đọc của phiên (NFR5.1). | Test sau checkout |
| NFR12.2 | Độ bền khi lỗi: máy khách coi mọi lỗi mạng, 4xx, 5xx hay thân sai kiểu của hai route như rỗng; không banner, không vòng thử lại. Thân phản hồi được kiểm bằng schema TypeBox trước khi dùng; id không có trong menu bị bỏ. | Test mô phỏng 500, thời gian chờ, JSON hỏng |
| NFR12.3 | Công tắc `RECOMMENDATIONS_ENABLED=false` đưa cả hai route về rỗng mà không cần khởi động lại màn khách; ứng dụng chạy đủ luồng đặt món khi tắt. | Test với cấu hình tắt: kịch bản đặt món đầy đủ |
| NFR14.25 | U7 không có migration (trừ trường hợp NFR8.18). `bun run db:migrate` chạy hai lần không đổi và vẫn sao lưu trước (NFR14.2). Quay lui: checkout commit trước, tắt công tắc nếu cần; không để lại dữ liệu U7. | Chạy `db:migrate` hai lần; so lược đồ |

Không đặt SLA khả dụng riêng cho U7: chạy chung tiến trình với U1; gợi ý là Should và bỏ đi được.
