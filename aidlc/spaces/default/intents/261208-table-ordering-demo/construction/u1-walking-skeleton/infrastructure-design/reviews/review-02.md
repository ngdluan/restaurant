## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-08
**Iteration:** 2
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261208-table-ordering-demo/construction/u1-walking-skeleton/infrastructure-design/infrastructure-specification.md > Deployment > Ingress; Infrastructure Services > Cloudflare tunnel | Bolt 1–3 dùng quick tunnel (Q1 C) làm đường duy nhất cho điện thoại, nhưng lát cắt phụ thuộc SSE (bếp nhận đơn, khách thấy trạng thái). Theo tài liệu Cloudflare mà reviewer nhớ (chưa kiểm được vì công cụ tra cứu lỗi khoá API), quick tunnel (TryCloudflare) không hỗ trợ Server-Sent Events và giới hạn 200 yêu cầu đồng thời. Nếu đúng, luồng SSE qua điện thoại hỏng ngay ở Bolt 1–3 và thiết kế không có phương án dự phòng; thiết kế cũng không ghi giả định này. | Kiểm tài liệu hiện hành của Cloudflare về SSE qua quick tunnel và ghi kết quả vào spec (hoặc gắn vào spike S1). Nếu SSE không chạy: dùng named tunnel ngay từ Bolt 1, hoặc ghi rõ phương án dự phòng (ví dụ chỉ máy tính qua `localhost`, hoặc client chuyển sang polling) và bước kiểm bằng điện thoại thật. | Resolved (reviewer) |
| R-02 | Major | aidlc/spaces/default/intents/261208-table-ordering-demo/construction/u1-walking-skeleton/infrastructure-design/infrastructure-specification.md > Biến môi trường; cicd-pipeline.md > Phát hành lên máy demo bước 4 | Spec chỉ nói `bun run demo` thêm URL tunnel vào `ALLOWED_ORIGINS`, nhưng không nói máy chủ biết URL công khai nào để dựng đường dẫn `/join/{code}` trong mã QR (UC3). Không có biến như `PUBLIC_BASE_URL` và không có cách truyền URL quick tunnel vào tiến trình máy chủ cho QR. Với quick tunnel URL đổi mỗi lần chạy; khách đã nối bằng URL cũ mất cookie `Secure` gắn với origin cũ, trong khi phiên vẫn mở trong cơ sở dữ liệu. Spec chỉ nêu "QR cũ hết dùng được" trong memory.md, không ghi trong spec hay quy trình vận hành. | Thêm biến (ví dụ `PUBLIC_BASE_URL`, do `demo.ts` đặt khi chạy) vào bảng biến môi trường và nói rõ nơi QR lấy nó. Ghi vào quy trình vận hành: sau khi khởi động lại với quick tunnel, mọi QR/phiên khách cũ không dùng được, cần tạo QR mới và chạy lại thiết bị khách. | Resolved (reviewer) |
| R-03 | Major | aidlc/spaces/default/intents/261208-table-ordering-demo/construction/u1-walking-skeleton/infrastructure-design/infrastructure-specification.md > Biến môi trường; cicd-pipeline.md > Cổng trước commit bước 5 | `scan-secrets.ts` đọc mọi biến trong `.env` trừ `scripts/public-env.txt` và bỏ qua giá trị ngắn hơn 8 ký tự. `DATABASE_PATH` (`data/app.db`), `TUNNEL_HOSTNAME`, `TUNNEL_NAME` có thể dài hơn 8 ký tự và xuất hiện hợp lệ trong file thay đổi (chính spec này nhắc `data/app.db`), nên `bun run verify` đỏ giả và chặn commit. Spec không nói biến nào thuộc danh sách công khai. Ngược lại `SEED_STAFF_PASSWORD` phải thuộc diện quét. | Liệt kê trong spec biến nào vào `public-env.txt` (`PORT`, `DATABASE_PATH`, `ALLOWED_ORIGINS`, `TUNNEL_MODE`, `TUNNEL_NAME`, `TUNNEL_HOSTNAME`, `LOG_LEVEL`) và biến nào là bí mật (`SEED_STAFF_PASSWORD`, khoá AI ở U8). Thêm cột "Bí mật/công khai" vào bảng biến. | Resolved (reviewer) |
| R-04 | Minor | aidlc/spaces/default/intents/261208-table-ordering-demo/construction/u1-walking-skeleton/infrastructure-design/cicd-pipeline.md > Quay lui bước 2–3; Phát hành bước 4 | `bun run demo` chạy `db:migrate` (và `VACUUM INTO`) mỗi lần khởi động. Sau một bản phát hành lỗi, chỉ cần chạy `demo` lại vài lần là bản sao "gần nhất" trong `backups/` đã là bản sau migration, nên bước khôi phục không đưa về trạng thái trước migration. `backups/` cũng không có chính sách giữ lại hay dọn. `git checkout <commit>` còn để HEAD tách rời khỏi `claude`. | Chỉ sao lưu khi có migration chờ chạy, hoặc đặt tên bản sao kèm hash commit/phiên bản schema; ghi chính sách giữ N bản. Dùng `git revert` hoặc nêu bước quay lại nhánh `claude` sau khi checkout. | Resolved (reviewer) |
| R-05 | Minor | aidlc/spaces/default/intents/261208-table-ordering-demo/construction/u1-walking-skeleton/infrastructure-design/monitoring-design.md > Logs & Tracing | `logs/demo-<thời điểm>.log` không có chính sách xoay hay xóa; log được ghi theo giá trị đã lọc nhưng thư mục tăng vô hạn. | Ghi chính sách giữ log (ví dụ xóa file cũ hơn 14 ngày khi `demo` khởi động). | Resolved (reviewer) |
| R-06 | Minor | aidlc/spaces/default/intents/261208-table-ordering-demo/construction/u1-walking-skeleton/infrastructure-design/traceability.json > NFR8.1, NFR11.1 | NFR8.1 trỏ tới "load-demo script" trong `cicd-pipeline`/`monitoring-design`, nhưng hai file chỉ có tên script trong danh sách thư mục ở spec, không mô tả cách chạy. NFR11.1 đánh OK với "iOS 17 và Android 13" nhưng spec không nêu thiết bị hay bước kiểm nào. | Mô tả `load-demo.ts` (60 luồng SSE, 10 phút) trong monitoring-design hoặc cicd-pipeline; thêm bước kiểm tay trên điện thoại cho NFR11.1 hoặc đổi trạng thái hàng này cho đúng. | Resolved (reviewer) |
| R-07 | Minor | aidlc/spaces/default/intents/261208-table-ordering-demo/construction/u1-walking-skeleton/infrastructure-design/infrastructure-specification.md > Infrastructure Services > Cloudflare named tunnel | Named tunnel cần một tên miền do người làm sở hữu và đã đưa vào Cloudflare (`tunnel route dns <hostname>`). Spec không nêu đây là điều kiện tiên quyết cho spike S4 (Bolt 0); nếu chưa có tên miền thì Bolt 0 bị chặn. | Ghi điều kiện tiên quyết (tên miền trên Cloudflare, `cloudflared` đã cài) vào spec hoặc vào spike S4, kèm phương án khi chưa có. | New |
| R-08 | Minor | aidlc/spaces/default/intents/261208-table-ordering-demo/construction/u1-walking-skeleton/infrastructure-design/cicd-pipeline.md > Kiểm tra tay > Tải demo | `load-demo.ts` mở 60 luồng SSE qua `localhost`, nên không kiểm đường tunnel với 60 luồng; spike S4 chỉ kiểm SSE ≥ 10 phút (số luồng không nêu). Rủi ro thấp vì mức 200 yêu cầu của tunnel vẫn lớn hơn 60. | Ghi chú rằng tải 60 luồng chỉ kiểm máy chủ, hoặc cho tùy chọn `--base-url` để chạy qua tunnel một lần. | New |
| R-09 | Minor | aidlc/spaces/default/intents/261208-table-ordering-demo/construction/u1-walking-skeleton/infrastructure-design/cicd-pipeline.md > Quay lui bước 3 | Giữ 10 bản sao nhưng bước khôi phục dựa vào "bản ngay trước migration đó"; nếu có hơn 10 migration sau commit lỗi thì bản cần dùng đã bị xóa. Rất khó xảy ra với bản demo. | Ghi chú giới hạn này hoặc đặt tên bản sao theo phiên bản schema. | New |

> R-01 Reviewer note: Spec ghi rõ Quick Tunnel không hỗ trợ SSE và giới hạn 200 yêu cầu (tài liệu Cloudflare). Ingress đổi sang named tunnel từ spike S4 (Bolt 0) theo Q1.1 A, kèm kiểm SSE giữ ≥ 10 phút qua tunnel và chạy thử trên `localhost` trước khi có tunnel.

> R-02 Reviewer note: Thêm `PUBLIC_BASE_URL` làm nguồn duy nhất cho link QR `/join/{code}` và được thêm vào `ALLOWED_ORIGINS`. Named tunnel giữ URL cố định nên QR và cookie `guest_device` không hỏng khi khởi động lại. Có mô tả trường hợp chỉ chạy `localhost`.

> R-03 Reviewer note: Bảng biến môi trường có cột "Loại" (public/secret). `scripts/public-env.txt` chứa đúng các biến public; mặc định biến mới là `secret`; `SEED_STAFF_PASSWORD` là secret; khóa AI của U8 sẽ là secret.

> R-04 Reviewer note: Chỉ sao lưu khi có migration chưa áp dụng, giữ 10 bản mới nhất. Quay lui dùng `git revert` trên `claude`, nên HEAD không bị tách.

> R-05 Reviewer note: `logs/` giữ 10 file mới nhất; `bun run demo` xóa file cũ khi khởi động.

> R-06 Reviewer note: Có bảng kiểm tay (điện thoại iOS 17+ và Android 13+, `load-demo.ts --minutes 10`, `latency-report.ts`) với tiêu chí đạt. `traceability.json` trỏ đúng tới các bước này.

### Validation Tool Results

| Tool | Result | Interpretation |
| --- | --- | --- |
| Đọc đối chiếu 3 file thiết kế và `traceability.json` | Khớp | Cả 6 finding trước đã có sửa tương ứng trong file; các giá trị hạ tầng nhất quán với NFR design. |
| Lệnh validate của engine | Không chạy | Brief không nêu lệnh; đây là ghi chú để người duyệt cân nhắc, không phải lý do NOT-READY. |

### Summary

Cả sáu finding của lượt 1 đã được xử lý: named tunnel từ Bolt 0, `PUBLIC_BASE_URL` cho QR, phân loại biến public/secret, sao lưu có điều kiện, giữ log và bảng kiểm tay. Chỉ còn ba điểm Minor, không chặn.

READY
