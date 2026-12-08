# Hạ tầng local U1

Nguồn: [performance-design](../nfr-design/performance-design.md), [security-design](../nfr-design/security-design.md), [scalability-design](../nfr-design/scalability-design.md), [reliability-design](../nfr-design/reliability-design.md), [observability-design](../nfr-design/observability-design.md), [logical-components](../nfr-design/logical-components.md), [components](../../../inception/domain-design/components.md), [functional-spec](../functional-design/functional-spec.md), [contract-summary](../../../inception/contract-design/contract-summary.md).

## Deployment

| Facet | Choice | Rationale |
|---|---|---|
| Compute | Một máy, hai tiến trình Bun web/API | Chạy demo local; không cấp cloud |
| Network | Web HTTP một nguồn, route /api tới API; host/IP cấu hình cho LAN | Cookie cùng nguồn, thiết bị khác quét QR |
| Storage | Một file SQLite local ngoài mã nguồn, migration và seed | Giao dịch đơn; dữ liệu mẫu tái tạo được |
| Environments | Local và môi trường kiểm tra sạch | HTTPS, staging, production để sau |
| IaC | Chưa áp dụng cloud IaC | Không tạo tài nguyên cloud trong U1 |
| Sizing | Không cam kết tài nguyên hay tải | Kiểm thử hiệu năng ở backlog |

## Infrastructure Services

| Service | Role | Configuration | Notes |
|---|---|---|---|
| SQLite | Database | File cấu hình ngoài git, một API writer, backup sản xuất chưa áp dụng | Lỗi ghi không báo thành công |
| Web routing | Ingress local | Một nguồn, chuyển /api và SSE tới API không đệm luồng | Kiểm tra trực tiếp qua thiết bị cùng LAN |
| SSE | Notification | Kết nối trong API và snapshot HTTP | Không hỗ trợ đa tiến trình |
| DNS/TLS/cache/queue | Chưa dùng | HTTPS và tên miền trong backlog | Không đưa dữ liệu thật vào local |

## Shared Infrastructure

| Shared Resource | Owner Unit | Consumer Units | Access Boundary |
|---|---|---|---|
| Hai app và SQLite | U1 | U2–U5 | Chỉ API truy cập dữ liệu, migrations quản lý thay đổi |
