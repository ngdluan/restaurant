# Theo dõi local

Nguồn: [performance-design](../nfr-design/performance-design.md), [security-design](../nfr-design/security-design.md), [scalability-design](../nfr-design/scalability-design.md), [reliability-design](../nfr-design/reliability-design.md), [observability-design](../nfr-design/observability-design.md), [logical-components](../nfr-design/logical-components.md), [components](../../../inception/domain-design/components.md), [functional-spec](../functional-design/functional-spec.md), [contract-summary](../../../inception/contract-design/contract-summary.md).

## Metrics & KPIs

| Metric | Source | Threshold | Why it matters |
|---|---|---|---|
| Lỗi ghi đơn/snapshot/SSE | Log API | Mỗi lỗi được ghi | Nhận biết lỗi ca thử |
| Trạng thái SSE | Web bếp | Hiện khi mất kết nối | Nhân viên biết trạng thái |

## Alerts

| Alert | Condition | Severity | Routes to |
|---|---|---|---|
| Lỗi thao tác | Ghi đơn hoặc snapshot thất bại | Lỗi | Giao diện và log local |

## SLIs / SLOs

| SLI | SLO target | Measurement window |
|---|---|---|
| Chưa cam kết | Không áp dụng demo local | Không áp dụng |

Log cấu trúc gồm thời điểm, sự kiện, mã lỗi, correlationId; không có QR/token/cookie/mật khẩu. Không cấu hình dashboard, tracing phân tán hoặc cảnh báo cloud ở U1.
