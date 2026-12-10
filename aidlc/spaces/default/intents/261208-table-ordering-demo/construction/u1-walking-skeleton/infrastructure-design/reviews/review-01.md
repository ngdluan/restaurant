## Review

**Verdict:** NOT-READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-08
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261208-table-ordering-demo/construction/u1-walking-skeleton/infrastructure-design/infrastructure-specification.md > Deployment > Ingress; Infrastructure Services > Cloudflare tunnel | Bolt 1–3 dùng quick tunnel (Q1 C) làm đường duy nhất cho điện thoại, nhưng lát cắt phụ thuộc SSE (bếp nhận đơn, khách thấy trạng thái). Theo tài liệu Cloudflare mà reviewer nhớ (chưa kiểm được vì công cụ tra cứu lỗi khoá API), quick tunnel (TryCloudflare) không hỗ trợ Server-Sent Events và giới hạn 200 yêu cầu đồng thời. Nếu đúng, luồng SSE qua điện thoại hỏng ngay ở Bolt 1–3 và thiết kế không có phương án dự phòng; thiết kế cũng không ghi giả định này. | Kiểm tài liệu hiện hành của Cloudflare về SSE qua quick tunnel và ghi kết quả vào spec (hoặc gắn vào spike S1). Nếu SSE không chạy: dùng named tunnel ngay từ Bolt 1, hoặc ghi rõ phương án dự phòng (ví dụ chỉ máy tính qua `localhost`, hoặc client chuyển sang polling) và bước kiểm bằng điện thoại thật. | New |
| R-02 | Major | aidlc/spaces/default/intents/261208-table-ordering-demo/construction/u1-walking-skeleton/infrastructure-design/infrastructure-specification.md > Biến môi trường; cicd-pipeline.md > Phát hành lên máy demo bước 4 | Spec chỉ nói `bun run demo` thêm URL tunnel vào `ALLOWED_ORIGINS`, nhưng không nói máy chủ biết URL công khai nào để dựng đường dẫn `/join/{code}` trong mã QR (UC3). Không có biến như `PUBLIC_BASE_URL` và không có cách truyền URL quick tunnel vào tiến trình máy chủ cho QR. Với quick tunnel URL đổi mỗi lần chạy; khách đã nối bằng URL cũ mất cookie `Secure` gắn với origin cũ, trong khi phiên vẫn mở trong cơ sở dữ liệu. Spec chỉ nêu "QR cũ hết dùng được" trong memory.md, không ghi trong spec hay quy trình vận hành. | Thêm biến (ví dụ `PUBLIC_BASE_URL`, do `demo.ts` đặt khi chạy) vào bảng biến môi trường và nói rõ nơi QR lấy nó. Ghi vào quy trình vận hành: sau khi khởi động lại với quick tunnel, mọi QR/phiên khách cũ không dùng được, cần tạo QR mới và chạy lại thiết bị khách. | New |
| R-03 | Major | aidlc/spaces/default/intents/261208-table-ordering-demo/construction/u1-walking-skeleton/infrastructure-design/infrastructure-specification.md > Biến môi trường; cicd-pipeline.md > Cổng trước commit bước 5 | `scan-secrets.ts` đọc mọi biến trong `.env` trừ `scripts/public-env.txt` và bỏ qua giá trị ngắn hơn 8 ký tự. `DATABASE_PATH` (`data/app.db`), `TUNNEL_HOSTNAME`, `TUNNEL_NAME` có thể dài hơn 8 ký tự và xuất hiện hợp lệ trong file thay đổi (chính spec này nhắc `data/app.db`), nên `bun run verify` đỏ giả và chặn commit. Spec không nói biến nào thuộc danh sách công khai. Ngược lại `SEED_STAFF_PASSWORD` phải thuộc diện quét. | Liệt kê trong spec biến nào vào `public-env.txt` (`PORT`, `DATABASE_PATH`, `ALLOWED_ORIGINS`, `TUNNEL_MODE`, `TUNNEL_NAME`, `TUNNEL_HOSTNAME`, `LOG_LEVEL`) và biến nào là bí mật (`SEED_STAFF_PASSWORD`, khoá AI ở U8). Thêm cột "Bí mật/công khai" vào bảng biến. | New |
| R-04 | Minor | aidlc/spaces/default/intents/261208-table-ordering-demo/construction/u1-walking-skeleton/infrastructure-design/cicd-pipeline.md > Quay lui bước 2–3; Phát hành bước 4 | `bun run demo` chạy `db:migrate` (và `VACUUM INTO`) mỗi lần khởi động. Sau một bản phát hành lỗi, chỉ cần chạy `demo` lại vài lần là bản sao "gần nhất" trong `backups/` đã là bản sau migration, nên bước khôi phục không đưa về trạng thái trước migration. `backups/` cũng không có chính sách giữ lại hay dọn. `git checkout <commit>` còn để HEAD tách rời khỏi `claude`. | Chỉ sao lưu khi có migration chờ chạy, hoặc đặt tên bản sao kèm hash commit/phiên bản schema; ghi chính sách giữ N bản. Dùng `git revert` hoặc nêu bước quay lại nhánh `claude` sau khi checkout. | New |
| R-05 | Minor | aidlc/spaces/default/intents/261208-table-ordering-demo/construction/u1-walking-skeleton/infrastructure-design/monitoring-design.md > Logs & Tracing | `logs/demo-<thời điểm>.log` không có chính sách xoay hay xóa; log được ghi theo giá trị đã lọc nhưng thư mục tăng vô hạn. | Ghi chính sách giữ log (ví dụ xóa file cũ hơn 14 ngày khi `demo` khởi động). | New |
| R-06 | Minor | aidlc/spaces/default/intents/261208-table-ordering-demo/construction/u1-walking-skeleton/infrastructure-design/traceability.json > NFR8.1, NFR11.1 | NFR8.1 trỏ tới "load-demo script" trong `cicd-pipeline`/`monitoring-design`, nhưng hai file chỉ có tên script trong danh sách thư mục ở spec, không mô tả cách chạy. NFR11.1 đánh OK với "iOS 17 và Android 13" nhưng spec không nêu thiết bị hay bước kiểm nào. | Mô tả `load-demo.ts` (60 luồng SSE, 10 phút) trong monitoring-design hoặc cicd-pipeline; thêm bước kiểm tay trên điện thoại cho NFR11.1 hoặc đổi trạng thái hàng này cho đúng. | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| Đối chiếu NFR design (PRAGMAs, một kết nối, `BEGIN IMMEDIATE`, ping 15 s với `idleTimeout` 60 s, giới hạn 64 KB, `VACUUM INTO`, cookie `Secure`, `ALLOWED_ORIGINS`) | Khớp | Các giá trị hạ tầng nhất quán với NFR design; `idleTimeout` 60 s lớn hơn chu kỳ ping 15 s. |
| Cấu trúc bảng theo stage (Deployment, Infrastructure Services, Metrics, Alerts, SLIs/SLOs) | Khớp | Đủ các bảng bắt buộc. |
| Bảng biến môi trường và quy tắc bí mật của project.md | Khớp một phần | Không có giá trị bí mật, `.env.example` chỉ có tên; còn thiếu phân loại biến công khai/bí mật (xem Major thứ ba). |
| Các lệnh validate/sensor của engine | Không chạy | Brief không nêu lệnh; reviewer không chạy công cụ ngoài việc đọc file. |
| Tra cứu tài liệu Cloudflare (context7) | Không dùng được | Lỗi khoá API; nhận định về SSE qua quick tunnel chưa được xác minh. |

### Summary

Thiết kế hạ tầng nhất quán với NFR design và có đủ các bảng, nhưng có ba điểm Major: nguy cơ quick tunnel không hỗ trợ SSE mà lát cắt phụ thuộc, thiếu nguồn URL công khai cho mã QR cùng hệ quả khi URL đổi, và danh sách biến công khai của `scan-secrets` chưa xác định nên cổng `verify` có thể đỏ giả. Sửa ba điểm này rồi duyệt lại.

NOT-READY
