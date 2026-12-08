# Thiết kế quan sát

Nguồn: [performance-requirements](../nfr-requirements/performance-requirements.md), [security-requirements](../nfr-requirements/security-requirements.md), [scalability-requirements](../nfr-requirements/scalability-requirements.md), [reliability-requirements](../nfr-requirements/reliability-requirements.md), [observability-requirements](../nfr-requirements/observability-requirements.md), [tech-stack-decisions](../nfr-requirements/tech-stack-decisions.md), [functional-spec](../functional-design/functional-spec.md) và [contract-summary](../../../inception/contract-design/contract-summary.md).

- **NFR5.3:** Log có cấu trúc gồm timestamp, mức độ, event, mã lỗi và correlationId do server tạo hoặc kiểm tra; gắn cùng ID vào phản hồi lỗi. Ghi lỗi ghi đơn, snapshot, phát SSE và kết nối lại; không log payload thô.
- **NFR5.4:** Loại bỏ QR, token, cookie, mật khẩu và khóa chống trùng khỏi log/URL được ghi. Kiểm thử bằng giá trị giả và xác nhận không xuất hiện.
- Theo dõi local qua log và trạng thái kết nối bằng chữ; chưa đặt SLO, dashboard, distributed tracing hoặc ngưỡng cảnh báo cho demo.
