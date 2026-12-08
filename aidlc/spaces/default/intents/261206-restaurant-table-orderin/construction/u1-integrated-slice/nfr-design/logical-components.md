# Thành phần logic và phạm vi lỗi

Nguồn: [performance-requirements](../nfr-requirements/performance-requirements.md), [security-requirements](../nfr-requirements/security-requirements.md), [scalability-requirements](../nfr-requirements/scalability-requirements.md), [reliability-requirements](../nfr-requirements/reliability-requirements.md), [observability-requirements](../nfr-requirements/observability-requirements.md), [tech-stack-decisions](../nfr-requirements/tech-stack-decisions.md), [functional-spec](../functional-design/functional-spec.md) và [contract-summary](../../../inception/contract-design/contract-summary.md).

| Thành phần | Trách nhiệm | Lỗi và phạm vi ảnh hưởng |
|---|---|---|
| Web | Màn quản lý, khách, bếp; gọi cùng nguồn | Lỗi giao diện ảnh hưởng thiết bị; giữ giỏ khi thất bại. |
| API | Xác thực, kiểm tra quyền, xác nhận đơn và SSE | API dừng thì không xác nhận thành công; kết nối SSE nối lại sau khi API hồi phục. |
| SQLite | Nguồn dữ liệu đơn và quyền, giao dịch chống trùng | Lỗi ghi từ chối đơn; không phát thông báo trước commit. |
| Đồng bộ snapshot | Tải danh sách được phép khi mở, nối lại, định kỳ | Bỏ thông báo SSE được bù ở lần snapshot kế tiếp. |

**NFR1.1:** Đường đi và điều khiển có nhãn, dùng được bàn phím, trạng thái bằng chữ trên điện thoại/tablet; kiểm thử trình duyệt. **NFR2.1:** Cấu hình địa chỉ gốc web truy cập được qua mạng local; HTTPS và domain thuộc backlog. **NFR4.1–NFR4.3:** Turborepo, Bun workspaces, hai app, SQLite/Drizzle và shadcn/ui; cài theo lockfile, format/lint/typecheck/build/test/coverage dùng local và CI. Chốt phiên bản sau kiểm chứng; mục tiêu coverage 80% theo phạm vi đã duyệt.
