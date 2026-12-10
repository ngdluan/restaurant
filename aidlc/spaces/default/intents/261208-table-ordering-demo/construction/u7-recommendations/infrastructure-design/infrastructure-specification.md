# Đặc tả hạ tầng — U7 `u7-recommendations`

Nguồn: tài liệu NFR Design và NFR Requirements của U7; `functional-spec.md` và `entities.md` của U7; đặc tả hạ tầng của U1–U5 (nền cho toàn bản demo).

U7 không có câu hỏi hạ tầng riêng: không thêm tiến trình, dịch vụ ngoài, môi trường, khóa, bảng hay bộ nhớ chia sẻ. Một tiến trình Bun trên máy người làm, Cloudflare named tunnel, SQLite, không IaC, không CI, một môi trường: giữ nguyên.

## Deployment

| Facet | Choice | Rationale |
|---|---|---|
| Compute model | Không đổi: một tiến trình Bun (`apps/server`) | U7 chỉ thêm hàm lõi, hai route đọc và thành phần web trong tiến trình và bản build hiện có |
| Ingress | Không đổi: Cloudflare named tunnel. Hai route `GET /recommendations/most-ordered` và `GET /sessions/*/recommendations/together` đi qua cùng tunnel, không thân | Không cần dòng ingress hay quy tắc mới |
| Realtime | Không thêm kênh hay sự kiện SSE; gợi ý tải bằng HTTP | NFR3.7; giữ tải SSE như NFR8.1 |
| Storage | Không đổi: không bảng, cột hay tệp mới; chỉ mục `order(created_at)` chỉ thêm nếu đo không đạt | NFR14.25, NFR8.18 |
| Bộ nhớ đệm | Một khóa trong tiến trình, TTL 60 giây; mất khi khởi động lại | NFR8.19; không Redis |
| Cấu hình | Thêm biến công khai `RECOMMENDATIONS_ENABLED` (mặc định `true`) vào `scripts/public-env.txt` và `.env.example`; không giá trị bí mật | NFR7.8, NFR12.3 |
| Migration và sao lưu | Không có migration (mặc định); `bun run db:migrate` vẫn sao lưu `VACUUM INTO` trước và chạy lại không đổi | NFR14.25, NFR14.2 |
| Khôi phục | Như `team.md`: checkout commit trước; hoặc đặt `RECOMMENDATIONS_ENABLED=false` rồi khởi động lại để tắt U7 ngay | Rollback đơn giản, không dữ liệu U7 để dọn |
| Dịch vụ ngoài và AI | Không có; không khóa DeepSeek hay Google AI Studio cho U7 | NFR7.8, NFR12.1; AI thuộc U8 |
| Dependency | Không thêm ở cả máy chủ và web | tech-stack-decisions.md |
| Dữ liệu mẫu | `demo` và `load-demo` thêm đơn trong 45 ngày, món Cancelled, hòa hạng, cặp hay đi cùng, giỏ không lịch sử; dữ liệu tổng hợp | NFR8.17 |
| Thiết bị | Điện thoại khách và máy phục vụ qua HTTPS của tunnel (C1, C3, chế độ nhân viên) | NFR11.6, NFR9.6 |

## Dung lượng và quy mô

Một truy vấn nhóm nhỏ mỗi phút cho Most Ordered (nhờ đệm) và một truy vấn mỗi lần đổi giỏ cho `together`, ở quy mô NFR8.16; nằm gọn trong tiến trình hiện có, không cần thêm tài nguyên.
