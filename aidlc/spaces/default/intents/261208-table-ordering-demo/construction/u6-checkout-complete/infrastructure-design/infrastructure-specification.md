# Đặc tả hạ tầng — U6 `u6-checkout-complete`

Nguồn: tài liệu NFR Design và NFR Requirements của U6; `functional-spec.md` và `entities.md` của U6; đặc tả hạ tầng của U1–U8 (nền cho toàn bản demo).

U6 không có câu hỏi hạ tầng riêng: không thêm tiến trình, dịch vụ ngoài, môi trường, khóa, bảng, cột hay bộ nhớ chia sẻ. Một tiến trình Bun trên máy người làm, Cloudflare named tunnel, SQLite, không IaC, không CI, một môi trường: giữ nguyên.

## Deployment

| Facet | Choice | Rationale |
|---|---|---|
| Compute model | Không đổi: một tiến trình Bun (`apps/server`) | U6 chỉ mở rộng hàm lõi, hai route có sẵn và một màn web trong tiến trình và bản build hiện có |
| Ingress | Không đổi: Cloudflare named tunnel. `GET .../checkout-preview` và `POST .../checkout` đi qua cùng tunnel; thân tối đa vài chục KB | Không cần dòng ingress hay quy tắc mới; ghi `Idempotency-Key` đi qua tunnel như các lệnh ghi khác |
| Realtime | Không thêm kênh hay loại sự kiện SSE; `session.closed`, `item.changed`, `cancel.decided` đã có; M3 nghe kênh `session:{id}` sẵn có | NFR2.47, NFR8.26 |
| Storage | Không đổi lược đồ: dùng cột `checkout_record.item_decisions` và `item_progress.take_away` đã có; thêm một dòng `checkout_record` mỗi phiên (≤ 30 KB, thường < 3 KB) | NFR14.35, NFR8.25 |
| Giao dịch | Một `writeTx` SQLite cho cả checkout; chế độ WAL và `busy_timeout` hiện có của U1 | NFR4.22; không khóa mới |
| Cấu hình | Không biến môi trường mới; `.env.example` và `scripts/public-env.txt` không đổi | NFR7.13 |
| Migration và sao lưu | Không có migration; `bun run db:migrate` vẫn sao lưu `VACUUM INTO` trước và chạy lại không đổi | NFR14.35, NFR14.2 |
| Khôi phục | Như `team.md`: checkout commit trước của `claude` và khôi phục bản sao SQLite. Cần lưu ý nghiệp vụ: phiên đã checkout bằng bản mới không mở lại được; tổng đã thu tại quầy nằm trong `checkout_record` | Rollback đơn giản; không dữ liệu U6 để dọn |
| Dịch vụ ngoài và AI | Không có; không khóa DeepSeek hay Google AI Studio cho U6 | NFR7.13, NFR12.11 |
| Dependency | Không thêm ở cả máy chủ và web | tech-stack-decisions.md |
| Dữ liệu mẫu | `demo` và `load-demo` thêm phiên không đơn, mọi món Served, trộn Take away và Cancel, có yêu cầu hủy chờ; dữ liệu tổng hợp, không dữ liệu khách thật (project.md Forbidden) | NFR8.27 |
| Thiết bị | Quản lý dùng Chrome/Edge trên máy tính hoặc máy tính bảng ≥ 768 px; khách và bếp qua HTTPS của tunnel | NFR11.8 |

## Dung lượng và quy mô

Một giao dịch ghi khoảng 30 lệnh nhỏ cho phiên lớn nhất, một lần cho mỗi phiên; một dòng `checkout_record` mỗi phiên. Nằm gọn trong tiến trình hiện có ở quy mô NFR8.1, không cần thêm tài nguyên.

## Vận hành khi demo

- Trước buổi demo: `bun run demo` nạp dữ liệu mẫu có đủ các tình huống checkout; kiểm bằng lệnh kiểm chứng Construction của nhóm.
- Nếu `CHECKOUT_FAILED` xuất hiện: đọc dòng `checkout.failed` trong nhật ký (có `requestId`), dữ liệu không đổi nên bấm lại được; nếu lặp lại thì khởi động lại tiến trình và kiểm tệp SQLite còn ghi được.
- Khôi phục sau checkout nhầm: bản demo không có thao tác mở lại phiên (FR3.7); mở phiên mới bằng QR mới. Hoàn tiền nằm ngoài phạm vi (BL-11).
