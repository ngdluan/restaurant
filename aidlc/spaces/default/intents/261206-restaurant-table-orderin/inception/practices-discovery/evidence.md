# Căn cứ cho cách làm của MVP

## Nguồn đã đối chiếu

| Nguồn | Kết quả |
| --- | --- |
| [Trạng thái dự án](../../aidlc-state.md) | Dự án greenfield thuộc phạm vi MVP và dùng Test Strategy Standard. Kế hoạch có thiết kế hạ tầng, build/test và CI. |
| Quy tắc tổ chức và cấu hình phạm vi MVP | Phạm vi MVP bật lát cắt chạy xuyên suốt và giữ sàn 80% độ phủ dòng. Quy tắc tổ chức cung cấp các phương án để hỏi về nhánh, nhịp viết kiểm thử, triển khai và quy tắc mã. Hai tệp thực hành của nhóm và dự án ban đầu chỉ có mẫu chú thích trong năm mục liên quan. |
| [Phạm vi đã duyệt](../../ideation/scope-definition/scope-document.md), [ràng buộc C-02, C-03, C-06 và C-07](../../ideation/feasibility/constraint-register.md) | Ghi nhận yêu cầu chuẩn bị nền repo, local và các lệnh kiểm tra dùng được trong CI, các điểm review trước khi triển khai tính năng, cùng điều kiện HTTPS và dữ liệu mẫu cho ca thử. Các mục S-01 đến S-06 ghi nhận luồng nghiệp vụ và ranh giới quyền cần kiểm chứng. |
| Kiểm tra workspace khi soạn và khi tổng hợp | Kiểm tra ban đầu ghi nhận workspace chưa có manifest ứng dụng và máy local có Bun 1.4.4, Node v26.12.1. Khi kiểm tra lại HEAD để ghi mốc phát hiện, Git cho biết workspace chưa phải repo Git. Mốc phát hiện ghi `at commit unavailable` vì chưa có SHA của HEAD. |

## Câu trả lời đã xác nhận

Người dùng đã xác nhận bản tổng hợp trong [biên bản phỏng vấn](./practices-discovery-questions.md).

| Câu | Quyết định |
| --- | --- |
| Q1 · B | Commit trực tiếp lên `main` sau khi kiểm tra local đạt. |
| Q2 · A | Xây và duyệt lát cắt một phiên, khách gửi đơn bằng QR và bếp nhận đơn, rồi mở rộng ca thử sang hai phiên. |
| Q3 · A | Triển khai từng lớp trước khi viết và chạy kiểm thử tự động cho lớp đó. Duyệt tiêu chí nghiệm thu trước khi triển khai. |
| Q4 · A | Chọn nơi chạy HTTPS trong thiết kế. Đưa bản demo đã kiểm tra lên khi người dùng xác nhận thời điểm. |
| Q5 · A | Dùng Prettier và ESLint với cấu hình chung ở gốc monorepo. |

## Các quyết định còn mở

| Nội dung | Nguồn và trạng thái |
| --- | --- |
| Bun workspaces và một lockfile ở gốc | Bun workspaces là phương án người dùng yêu cầu đề xuất và được ghi ở C-04. Một lockfile ở gốc là đề xuất trong bản nháp. Cần kiểm tra khả năng tái lập môi trường trước khi chốt. |
| Phiên bản ghim và runtime của ứng dụng | Bun 1.4.4 và Node v26.12.1 là số phiên bản quan sát trên máy local. Runtime web, khả năng tương thích của ElysiaJS, TanStack Start và SQLite/Drizzle, cùng phiên bản cần ghim vẫn chờ kiểm chứng. |
| Nền tảng CI | C-06 yêu cầu lệnh kiểm tra chạy được trong CI. Chưa chọn nền tảng CI. |
| Nơi chạy HTTPS | Q4 và C-02 đưa quyết định chọn nơi chạy vào thiết kế. Khả năng truy cập và chứng chỉ trên mạng dùng tại quán sẽ được kiểm tra trước ca thử. |
| Lệnh kiểm chứng lát cắt và cách đo độ phủ | Q2 xác nhận luồng và điểm duyệt. Quy tắc MVP xác lập sàn 80% độ phủ dòng. Lệnh cụ thể và phạm vi đo cần ghi trong kế hoạch kiểm thử. |
