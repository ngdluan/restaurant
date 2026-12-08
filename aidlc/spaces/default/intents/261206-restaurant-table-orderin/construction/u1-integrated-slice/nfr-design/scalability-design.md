# Thiết kế quy mô

Nguồn: [performance-requirements](../nfr-requirements/performance-requirements.md), [security-requirements](../nfr-requirements/security-requirements.md), [scalability-requirements](../nfr-requirements/scalability-requirements.md), [reliability-requirements](../nfr-requirements/reliability-requirements.md), [observability-requirements](../nfr-requirements/observability-requirements.md), [tech-stack-decisions](../nfr-requirements/tech-stack-decisions.md), [functional-spec](../functional-design/functional-spec.md) và [contract-summary](../../../inception/contract-design/contract-summary.md).

Một tiến trình API và một SQLite local là ranh giới U1. SSE trong tiến trình không được xem là cơ chế phân phối đa tiến trình; mở rộng ngang, phân vùng, cache và kiểm thử tải nằm trong backlog. Trước mở rộng cần đánh giá giới hạn SQLite, kết nối SSE và mô hình chia sẻ sự kiện.
