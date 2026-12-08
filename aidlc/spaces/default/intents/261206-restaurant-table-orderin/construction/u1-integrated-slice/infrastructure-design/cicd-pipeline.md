# Kiểm tra và bàn giao U1

Nguồn: [performance-design](../nfr-design/performance-design.md), [security-design](../nfr-design/security-design.md), [scalability-design](../nfr-design/scalability-design.md), [reliability-design](../nfr-design/reliability-design.md), [observability-design](../nfr-design/observability-design.md), [logical-components](../nfr-design/logical-components.md), [components](../../../inception/domain-design/components.md), [functional-spec](../functional-design/functional-spec.md), [contract-summary](../../../inception/contract-design/contract-summary.md).

| Bước | Gate | Môi trường |
|---|---|---|
| 1. Cài phiên bản Bun và dependency theo lockfile | Cài trong thư mục sạch thành công | Local/CI |
| 2. Format, lint, typecheck | Không có lỗi | Local/CI |
| 3. Build hai app | Build thành công | Local/CI |
| 4. Test nghiệp vụ/API/SQLite và luồng trình duyệt | Các test đạt; đo coverage với mục tiêu tối thiểu 80% theo phạm vi thống nhất | Local/CI |
| 5. Khởi động, migrate, seed dữ liệu mẫu và chạy luồng quản lý → QR → khách đặt → bếp SSE | Lệnh kiểm chứng thật được người dùng duyệt | Local |

Nền tảng CI chưa chốt; các lệnh phải chạy được trong CI khi được cấu hình. Không triển khai tự động, cloud, môi trường promotion hay rollback hạ tầng ở U1. Khi có triển khai tương lai cần thiết kế lại chiến lược phát hành và rollback. Cấu hình local không được commit bí mật; CI dùng kho bí mật của nền tảng khi được chọn.
