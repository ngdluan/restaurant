# Câu hỏi thống nhất cách làm cho MVP

## Q1. [Phát triển] Nhánh tích hợp

Khi khởi tạo Git, bạn muốn tập hợp các thay đổi của demo trên nhánh nào và theo cách nào?

- A. Dùng nhánh `main`, mỗi thay đổi làm trên nhánh ngắn, review và gộp thành một commit khi hợp nhất.
- B. Dùng nhánh `main` và commit trực tiếp sau khi chạy các bước kiểm tra tại máy local.
- X. Other (please specify)

[Answer]: B

## Q2. [Phát triển] Lát cắt chạy xuyên suốt

Bạn muốn xây một lát cắt chạy xuyên suốt trước không? Đây là bản tối giản chứng minh các phần nối được với nhau, ví dụ mở một phiên, khách dùng QR gửi một đơn và bếp nhận đơn.

- A. Có. Chạy và duyệt lát cắt đầu tiên, sau đó mở rộng thành ca đầy đủ với 1-A và 1-B.
- B. Không. Xây theo thứ tự các phần phụ thuộc rồi kiểm tra đầu cuối sau khi ghép luồng.
- X. Other (please specify)

[Answer]: A

## Q3. [Kiểm thử] Thời điểm viết kiểm thử

Tiêu chí nghiệm thu được duyệt trước khi triển khai. Với kiểm thử tự động của từng lớp, bạn muốn nhóm làm theo nhịp nào?

- A. Triển khai từng lớp có thể kiểm tra, sau đó viết và chạy kiểm thử cho lớp đó.
- B. Viết bài kiểm thử lỗi trước, rồi triển khai vừa đủ để bài kiểm thử qua và chỉnh lại mã khi cần.
- C. Viết kịch bản hành vi trước, triển khai để đạt kịch bản, sau đó bổ sung kiểm thử đơn vị.
- X. Other (please specify)

[Answer]: A

## Q4. [Vận hành] Bản chạy thử HTTPS tại quán

Sau khi bản local qua kiểm tra, ai hoặc điều gì quyết định thời điểm đưa bản demo lên URL HTTPS cho ca chạy thử?

- A. Chuẩn bị điểm chạy thử sau khi chốt thiết kế và chỉ đưa bản demo đã kiểm tra lên sau khi bạn xác nhận thời điểm.
- B. Dùng môi trường thử sẵn có và theo quy trình của bạn. Ghi tên môi trường và điều kiện phát hành.
- X. Other (please specify)

[Answer]: A

## Q5. [Phát triển] Định dạng và lint TypeScript

Các gói trong monorepo cần kiểm tra định dạng và quy tắc mã bằng công cụ nào?

- A. Dùng Prettier để định dạng và ESLint để kiểm tra quy tắc mã, với cấu hình chung tại gốc repo.
- B. Dùng Biome cho định dạng và kiểm tra quy tắc mã, với cấu hình chung tại gốc repo.
- X. Other (please specify)

[Answer]: A

## Consolidated Summary Confirmation

- Dùng nhánh chính `main` và commit trực tiếp sau khi các bước kiểm tra local đạt.
- Xây lát cắt chạy xuyên suốt trước. Mở một phiên, khách dùng QR gửi một đơn và bếp nhận đơn. Duyệt lượt chạy này trước khi mở rộng sang hai phiên.
- Triển khai từng lớp có thể kiểm thử, rồi viết và chạy kiểm thử tự động cho lớp đó. Các tiêu chí nghiệm thu vẫn được duyệt trước khi triển khai.
- Chốt nơi chạy HTTPS trong thiết kế. Đưa bản demo đã qua kiểm tra lên khi bạn xác nhận thời điểm chạy thử.
- Dùng Prettier và ESLint với cấu hình chung tại gốc monorepo.

Các quyết định trên đã đúng để tôi ghi lại cách làm dự án chưa?

- Looks correct
- Request changes

[Answer]: Looks correct
