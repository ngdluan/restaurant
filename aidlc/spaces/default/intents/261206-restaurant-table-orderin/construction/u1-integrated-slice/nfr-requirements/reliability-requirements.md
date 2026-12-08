# Độ tin cậy U1

Nguồn: [functional-spec](../functional-design/functional-spec.md), [rules](../functional-design/rules.md), [requirements](../../../inception/requirements-analysis/requirements.md), [contract-summary](../../../inception/contract-design/contract-summary.md).

| ID | Yêu cầu và cách kiểm tra |
|---|---|
| NFR3.5 | Ghi đơn, các dòng và khóa chống trùng nguyên tử; lỗi ghi không báo thành công. Gửi lại cùng khóa và nội dung trả cùng đơn, khác nội dung trả xung đột. |
| NFR5.1 | Sau ngắt và nối lại bếp tải snapshot được phép, mỗi đơn hợp lệ xuất hiện đúng một lần; thử có đơn mới trong lúc ngắt. |
| NFR5.2 | Khi kết nối SSE còn sống nhưng bỏ lỡ thông báo, đồng bộ snapshot định kỳ 10 giây; kiểm thử đơn vẫn xuất hiện. |

Chưa cam kết SLA, sao lưu tự động hoặc khôi phục thảm họa cho bản local; dữ liệu demo có thể tái tạo bằng seed, không được coi là sao lưu dữ liệu sản xuất.
