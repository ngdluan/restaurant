# Lý do thứ tự và rủi ro

Căn cứ: [yêu cầu](../requirements-analysis/requirements.md), [câu chuyện](../user-stories/stories.md), [giao diện](../refined-mockups/mockups.md), [thành phần](../domain-design/components.md), [phần việc](../units-generation/unit-of-work.md), [phụ thuộc](../units-generation/unit-of-work-dependency.md), [ánh xạ](../units-generation/unit-of-work-story-map.md), [hợp đồng](../contract-design/contract-summary.md) và [cách làm](../practices-discovery/team-practices.md).

Một **Bolt** là một đợt xây dựng một phần việc có kết quả chạy được. Kế hoạch bắt đầu bằng lát cắt nhỏ chạy xuyên suốt để kiểm chứng tích hợp. Sau đó ưu tiên trải nghiệm khách, đồng thời giữ kiểm tra an toàn nghiệp vụ trong từng phần. Thứ tự U1 → U2 → U3 → U4 → U5 tôn trọng DAG đã duyệt. Đây là lựa chọn theo phụ thuộc và giá trị người dùng, không có điểm số thời gian hay chi phí chưa được cung cấp.

| Rủi ro | Phần xử lý | Bằng chứng trước khi hoàn thành |
|---|---|---|
| Gửi đơn đồng thời với bắt đầu checkout | U4 | Chủ sở hữu giao dịch, thử đồng thời và thử lại không tạo đơn trùng hoặc đơn sau khóa. |
| SSE phát thất bại hoặc nối lại | U1 và U3 | Có cách phát hiện hoặc đồng bộ khi bếp bỏ lỡ thông báo, kiểm tra đơn xuất hiện đúng một lần. |
| Hai suất cùng món có quyết định khác nhau | U3 và U4 | Mỗi suất có trạng thái và lựa chọn riêng, bếp thấy kết quả đúng. |
| Hợp đồng còn thiếu schema và thao tác | U1–U4 | Làm rõ request/response, lỗi, xác thực, snapshot và idempotency trước khi xây từng luồng. |
| Các câu chuyện trải nhiều Unit | U1–U5 | Phân bổ tiêu chí và kiểm chứng lát cắt đầu tiên độc lập; theo dõi các nhận xét đã duyệt về ánh xạ và loại Unit. |
| Tương thích Bun và phụ thuộc | U1 | Cài sạch, chạy web/API và kiểm tra bản build với phiên bản ghim. |

Các điểm này được trình để xử lý trong thiết kế và kế hoạch mã nguồn, không coi là đã kiểm chứng.
