# Đặc tả hạ tầng — U5 `u5-kitchen-waiter`

Nguồn: tài liệu NFR Design và NFR Requirements của U5; `functional-spec.md` và `entities.md` của U5; đặc tả hạ tầng của U1–U4 (nền cho toàn bản demo).

U5 không có câu hỏi hạ tầng riêng: không thêm tiến trình, dịch vụ ngoài, môi trường, biến môi trường, khóa hay bảng. Một tiến trình Bun trên máy người làm, Cloudflare named tunnel, SQLite, không IaC, không CI, một môi trường — giữ nguyên.

## Deployment

| Facet | Choice | Rationale |
|---|---|---|
| Compute model | Không đổi: một tiến trình Bun (`apps/server`) | U5 chỉ thêm route, hàm miền và màn hình trong tiến trình và bản build web hiện có |
| Ingress | Không đổi: Cloudflare named tunnel. Ba route mới (`/items/*/revert`, `/items/*/remake`, `/cancel-requests/*/decision`) đi qua cùng tunnel; thân tối đa 8 KB | Không cần dòng ingress hay quy tắc mới |
| Realtime | SSE như U1; `item.changed`, `cancel.decided` đi trên kênh `kitchen`, `staff`, `session:{id}`; K1 và W1 là 6 kết nối thêm ở quy mô NFR8.13 | NFR2.23, NFR3.5; S4 đã kiểm chứng SSE qua tunnel |
| Storage | Không thay đổi: không bảng, cột, chỉ mục hay tệp mới | NFR14.21, NFR8.9 |
| Giới hạn tốc độ | Thêm khóa `item-status` (240 mỗi tài khoản mỗi phút) vào bộ đếm trong bộ nhớ của U4; mất khi khởi động lại (chấp nhận được) | NFR6.32 |
| Migration và sao lưu | Không có migration; `bun run db:migrate` vẫn sao lưu `VACUUM INTO` trước và chạy lại không đổi | NFR14.21, NFR14.2 |
| Khôi phục | Như `team.md`: checkout commit trước và khôi phục bản sao SQLite; U5 không để lại thay đổi lược đồ nên không cần bước thêm | Rollback đơn giản |
| Dependency web | Thêm `@dnd-kit/core` vào `apps/web/package.json`, ghim phiên bản; `bun install` trước build | NFR7.7 |
| Biến môi trường và bí mật | Không thêm | NFR7.7 |
| Dữ liệu mẫu | `demo` và `load-demo` thêm món đủ trạng thái, Remake, yêu cầu hủy các loại quyết định, món Take away | NFR8.15 |
| Thiết bị | K1 trên máy tính hoặc máy tính bảng ngang tại bếp, W1 trên điện thoại hay máy tính bảng phục vụ, qua HTTPS của tunnel | NFR11.5, NFR9.5 |

## Dung lượng và quy mô

6 màn K1 và W1 cùng 60 thiết bị khách (NFR8.13), `kitchen` tới 100 món và `staff` 40 phiên (NFR8.14) nằm gọn trong tiến trình hiện có; không cần thêm tài nguyên.
