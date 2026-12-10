# Đặc tả hạ tầng — U4 `u4-sessions-cart`

Nguồn: tài liệu NFR Design và NFR Requirements của U4; `functional-spec.md` và `entities.md` của U4; đặc tả hạ tầng của U1–U3 (nền cho toàn bản demo).

U4 không có câu hỏi hạ tầng riêng: không thêm tiến trình, dịch vụ ngoài, môi trường, biến môi trường hay khóa. Một tiến trình Bun trên máy người làm, Cloudflare named tunnel, SQLite, không IaC, không CI, một môi trường — giữ nguyên.

## Deployment

| Facet | Choice | Rationale |
|---|---|---|
| Compute model | Không thay đổi: một tiến trình Bun (`apps/server`) | U4 chỉ thêm route, hàm miền và màn hình trong tiến trình và bản build web hiện có |
| Ingress | Không thay đổi: Cloudflare named tunnel. Route mới (`/cart/*`, `/cancel-requests/*`, `/join`) đi qua cùng tunnel; thân tối đa 8 KB, nhỏ hơn rất nhiều giới hạn của Cloudflare | Không cần dòng ingress hay quy tắc mới |
| Realtime | SSE như U1; `cart.changed` và `cancel.*` đi trên cùng kênh phiên | NFR2.17, NFR3.4; S4 đã kiểm chứng SSE qua tunnel |
| Storage | Một bảng mới `cancel_request` và hai chỉ mục trong `data/app.db`; không thêm tệp | NFR8.9, NFR14.17 |
| Giới hạn tốc độ | Bộ đếm trong bộ nhớ tiến trình; mất khi khởi động lại (chấp nhận được, chỉ là trần chống lạm dụng) | NFR6.26 |
| Migration và sao lưu | `bun run db:migrate` sao lưu `VACUUM INTO` trước khi áp dụng; migration U4 chạy lại không đổi | NFR14.17, NFR14.2 |
| Khôi phục | Như `team.md`: checkout commit trước và khôi phục bản sao SQLite; bảng `cancel_request` biến mất cùng bản sao cũ, không ảnh hưởng dữ liệu U1–U3 | Rollback đơn giản |
| Biến môi trường và bí mật | Không thêm | NFR7.6 |
| Dữ liệu mẫu | `demo` và `load-demo` thêm giỏ, mã mời, yêu cầu hủy hợp lệ | NFR8.12 |

## Dung lượng và quy mô

Giỏ 50 dòng, 6 thiết bị mỗi phiên, 10 yêu cầu hủy mở mỗi bàn (NFR8.10, NFR8.11) nằm gọn trong tiến trình hiện có; không cần thêm tài nguyên.
