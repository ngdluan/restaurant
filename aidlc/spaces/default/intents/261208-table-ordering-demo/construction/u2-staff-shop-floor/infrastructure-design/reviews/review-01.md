## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-09
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261208-table-ordering-demo/construction/u2-staff-shop-floor/infrastructure-design/infrastructure-specification.md > Infrastructure Services (thư mục `data/uploads/`) và Biến môi trường (`UPLOADS_DIR`) | `purgeOrphanLogos` xóa mọi file `logo-*` không được `ShopSettings.logoPath` của cơ sở dữ liệu đang mở tham chiếu, còn `UPLOADS_DIR` mặc định là `data/uploads` cố định, không gắn với `DATABASE_PATH`. `startServer` (apps/server/src/server.ts) nhận `database` do test truyền vào (DB tạm hoặc in-memory) và `config` riêng; nếu `bun run verify` hay e2e khởi động máy chủ với DB tạm mà `UPLOADS_DIR` vẫn là `data/uploads` thật, lần khởi động đó xóa logo thật của máy demo. Tương tự khi người làm trỏ `DATABASE_PATH` sang DB khác, hoặc khôi phục bản sao lưu cũ rồi khởi động. Đặc tả không nêu cách cô lập. | Ghi trong đặc tả: test và e2e phải đặt `UPLOADS_DIR` về thư mục tạm; `purgeOrphanLogos` chỉ chạy khi `UPLOADS_DIR` do cấu hình cung cấp rõ ràng cho DB đó (ví dụ bỏ qua khi `startServer` nhận `database` truyền vào, hoặc mặc định thư mục uploads nằm cạnh file DB). Thêm test chứng minh chạy `verify` không đụng `data/uploads/`. | New |
| R-02 | Minor | aidlc/spaces/default/intents/261208-table-ordering-demo/construction/u2-staff-shop-floor/infrastructure-design/cicd-pipeline.md > Phát hành lên máy demo, bước 2 | Bước 2 viết "sao lưu `VACUUM INTO` trước, rồi kiểm trùng tên bàn", trong khi nfr-design/reliability-design.md mục 5 nói kiểm trùng chạy trước khi sao lưu ("chưa sao lưu hay sửa gì"). Hai tài liệu mâu thuẫn về thứ tự trong `migrateWithBackup`. | Thống nhất một thứ tự (kiểm trùng trước khi sao lưu cho gọn) và sửa cả hai tài liệu. | New |
| R-03 | Minor | aidlc/spaces/default/intents/261208-table-ordering-demo/construction/u2-staff-shop-floor/infrastructure-design/infrastructure-specification.md > Cấu trúc thư mục liên quan hạ tầng; cicd-pipeline.md > Phát hành | Đặc tả nói `ensureTableKeys` chạy ở mỗi `db:migrate` và chỉ liệt kê `scripts/db-migrate.ts`. Nhưng `scripts/demo.ts` gọi thẳng `migrateWithBackup` (không qua khối `import.meta.main` của db-migrate), và hàm này thoát sớm khi không có migration chờ. Nếu `ensureTableKeys` đặt ở khối main thì `bun run demo` không chạy nó; chỉ còn lần khởi động máy chủ chặn lại. Ngoài ra `UPLOADS_DIR` cần thêm vào `CONFIG_VARS` trong apps/server/src/config.ts, chưa được nhắc. | Ghi rõ `ensureTableKeys` được gọi từ chỗ cả `db-migrate.ts` và `demo.ts` đều đi qua (hoặc thêm `demo.ts` vào bảng), và ghi `config.ts` cần đọc `UPLOADS_DIR`. | New |
| R-04 | Minor | aidlc/spaces/default/intents/261208-table-ordering-demo/construction/u2-staff-shop-floor/infrastructure-design/traceability.json > upstream_ids | NFR14.8 (một dòng `admin.action` mỗi thao tác quản trị) là yêu cầu của U2 và được `monitoring-design.md` dùng làm metric, nhưng không có trong `upstream_ids` lẫn `coverage`. | Thêm NFR14.8 vào `upstream_ids` và một dòng coverage trỏ tới Metrics và Logs & Tracing của monitoring-design.md. | New |
| R-05 | Minor | aidlc/spaces/default/intents/261208-table-ordering-demo/construction/u2-staff-shop-floor/infrastructure-design/monitoring-design.md > Metrics (p95 `GET /uploads/{file}`) | Số đo NFR2.7 dựa vào `durationMs` theo `route` trong nhật ký, nhưng `GET /uploads/:file` được mô tả là route công khai nằm cạnh route web, không qua chuỗi ApiLayer. Chưa có gì bảo đảm nó có dòng nhật ký yêu cầu để `latency-report` tính. | Nêu rõ route uploads được bọc bởi logger yêu cầu của U1 (và có test), hoặc đổi cách đo NFR2.7 sang test integration. | New |
| R-06 | Minor | aidlc/spaces/default/intents/261208-table-ordering-demo/construction/u2-staff-shop-floor/infrastructure-design/cicd-pipeline.md > Quay lui | Quay lui bằng `git revert` mà không khôi phục DB sao lưu sẽ chạy mã U1 trên schema U2 (`name_key NOT NULL DEFAULT ''` cộng chỉ mục duy nhất): bàn thứ hai do mã U1 tạo sẽ trùng khóa rỗng. Văn bản chỉ nói khôi phục khi "commit có migration", chưa nói rõ bắt buộc, và không cảnh báo dữ liệu phát sinh sau migration sẽ mất. Ngoài ra NFR8.6 nói "file logo trong `data/`" trong khi đặc tả dùng `data/uploads/`. | Ghi rõ khôi phục bản sao lưu là bắt buộc khi quay lui qua migration U2 và cảnh báo mất dữ liệu sau migration; đồng bộ cách gọi thư mục logo. | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| Đối chiếu tay `upstream_ids` với nfr-design/traceability.json | NFR14.8 thiếu; các ID U1 (NFR14.6, 6.1, 6.2, 7.3...) không có hàng coverage | Chỉ NFR14.8 là mục của U2; còn lại là nền thừa hưởng từ U1 |
| Đọc scripts/db-migrate.ts, scripts/demo.ts, apps/server/src/server.ts, config.ts, .gitignore | `data/` được git bỏ qua (đúng); `maxRequestBodySize` hiện 64 KB + 1 KB (đúng với phần "hiện trạng"); `demo.ts` gọi `migrateWithBackup` trực tiếp | Khẳng định một phần, nhưng lộ ra rủi ro purge và vị trí gọi `ensureTableKeys` |

### Summary

Lập luận "U2 gia tăng trên hạ tầng U1" nhìn chung đứng vững: thân tối đa 4 MB nằm xa dưới giới hạn tunnel, các hàng N/A thật sự là logic trong mã, ngưỡng giám sát khớp NFR2.5 đến NFR2.9. Rủi ro đáng cân nhắc nhất là `purgeOrphanLogos` dùng thư mục `data/uploads/` cố định nên test hoặc DB khác có thể xóa logo thật; còn lại là mâu thuẫn thứ tự kiểm trùng/sao lưu và vài khoảng trống truy vết, không chặn.
