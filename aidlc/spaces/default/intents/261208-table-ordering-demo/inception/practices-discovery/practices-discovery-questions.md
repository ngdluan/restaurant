# Câu hỏi làm rõ — Practices Discovery

Đầu vào: bản nháp `team-practices.md`, `discovered-rules.md`, `evidence.md` (mục "Điểm cần hỏi"); mặc định gợi ý từ `aidlc/spaces/default/memory/org.md`.

Đã chốt ở các bước trước (không hỏi lại): một người làm cùng AI, dưới 2 tuần; monorepo TypeScript dùng Bun cho mọi thứ; chạy local, ra HTTPS qua Cloudflare tunnel; không cần CI; chỉ dùng dữ liệu thử; khoá API chỉ nằm trong `.env`.

## Q1. [Cách làm việc] Code được gộp vào nhánh nào?

Bối cảnh: repo hiện không có nhánh `main` (cả máy bạn lẫn GitHub). Công việc đang ở nhánh `claude`; nhánh mặc định trên GitHub là `codex`.

A. Gộp vào `claude`
B. Tạo nhánh `main` từ `claude` trước khi viết code, sau đó gộp vào `main`
C. Gộp vào `codex`
X. Other (please specify)

[Answer]: A. Gộp vào `claude`

## Q2. [Cách làm việc] Mỗi phần việc được gộp vào nhánh đó như thế nào?

A. Mỗi phần việc làm trên một nhánh ngắn riêng, xong thì gộp thành một commit duy nhất (squash); push lên GitHub sau mỗi lần gộp
B. Như A nhưng không push tự động; bạn tự push khi muốn
C. Làm thẳng trên nhánh chính, không tách nhánh
X. Other (please specify)

[Answer]: X. cứ commit vào nhánh claude là được

## Q3. [Lát cắt đầu-cuối] Có xây một lát cắt mỏng chạy trọn đường trước không? Walking skeleton là phiên bản tối thiểu chạy từ đầu đến cuối, làm trước để chứng minh các phần nối được với nhau rồi mới đưa tính năng thật vào.

Bối cảnh: lát cắt đề xuất gồm đăng nhập → mở phiên + QR → khách đặt món → bếp cập nhật qua SSE → checkout, làm sau khi kiểm chứng S1–S4 (khớp thứ tự rủi ro trước bạn đã duyệt).

A. Có, làm lát cắt này trước, bạn duyệt nó chạy được rồi mới làm tiếp
B. Không, làm lần lượt từng phần cho xong hẳn
X. Other (please specify)

[Answer]: A. Có, làm lát cắt này trước, bạn duyệt nó chạy được rồi mới làm tiếp

## Q4. [Kiểm thử] Viết test trước hay sau khi viết code?

A. Sau: viết xong từng lớp thì viết và chạy test của lớp đó (test-after)
B. Trước: viết test trước rồi viết code cho test chạy qua (TDD)
C. Kết hợp: TDD cho phần quy tắc nghiệp vụ (phiên, quyền đặt món, checkout), test-after cho phần còn lại
X. Other (please specify)

[Answer]: A. Sau: viết xong từng lớp thì viết và chạy test của lớp đó (test-after)

## Q5. [Kiểm thử] Mức phủ test (coverage) và cổng kiểm tra khi không có CI?

Bối cảnh: mặc định cho phạm vi MVP là phủ ít nhất 80% dòng code và chạy trên CI trước khi gộp; bạn đã bỏ CI.

A. Giữ mức 80%, đo trên máy; một lệnh kiểm tra local (lint + type-check + test + coverage) phải xanh trước khi gộp mỗi phần việc
B. Không đặt mức phủ; chỉ cần lệnh kiểm tra local xanh, ưu tiên test cho quy tắc nghiệp vụ và các tiêu chí thành công (từ chối sau checkout, SSE nối lại không mất/trùng đơn)
C. Mức thấp hơn (ví dụ 60%) cộng lệnh kiểm tra local
X. Other (please specify)

[Answer]: B. Không đặt mức phủ; chỉ cần lệnh kiểm tra local xanh, ưu tiên test cho quy tắc nghiệp vụ và các tiêu chí thành công (từ chối sau checkout, SSE nối lại không mất/trùng đơn)

## Q6. [Triển khai] Bản demo được chạy và cập nhật thế nào?

A. Không có staging/production; chạy trên máy bạn, ra HTTPS qua Cloudflare tunnel; cập nhật thủ công (pull, cài thư viện, migration, khởi động lại); trước migration sao lưu file SQLite để quay lui
B. Như A nhưng có thêm một lệnh duy nhất làm hết các bước cập nhật và kiểm tra nhanh sau khi chạy
X. Other (please specify)

[Answer]: A. Không có staging/production; chạy trên máy bạn, ra HTTPS qua Cloudflare tunnel; cập nhật thủ công (pull, cài thư viện, migration, khởi động lại); trước migration sao lưu file SQLite để quay lui

## Q7. [Phong cách code] Dùng công cụ format và lint nào?

A. Prettier + ESLint, TypeScript chế độ strict
B. Biome (một công cụ làm cả format và lint), TypeScript chế độ strict
C. Chưa quan trọng, chọn gì cũng được
X. Other (please specify)

[Answer]: X. công cụ nào tốt hợp thời hơn là ok bạn ơi

## Q8. [Quy trình] Bước "CI Pipeline" trong kế hoạch xử lý thế nào khi bạn không dùng CI?

A. Bỏ qua bước này trong bản demo
B. Giữ bước này nhưng chỉ để ghi tài liệu cho lệnh kiểm tra local (không dựng CI thật)
C. Giữ bước này và dựng CI thật (đổi ý so với trước)
X. Other (please specify)

[Answer]: A. Bỏ qua bước này trong bản demo

## Consolidated Summary Confirmation

Does this all look correct before I generate the artifact?

- Nhánh tích hợp: `claude`; mọi thay đổi commit thẳng vào `claude`, không tách nhánh riêng cho từng phần việc, không squash (Q1, Q2)
- Lát cắt đầu-cuối (walking skeleton): có — đăng nhập → mở phiên + QR → khách đặt món → bếp cập nhật qua SSE → checkout; làm sau kiểm chứng S1–S4, bạn xác nhận chạy được rồi mới làm tiếp (Q3)
- Kiểm thử: test-after — viết xong từng lớp thì viết và chạy test của lớp đó; dùng `bun test` (Q4)
- Mức phủ: không đặt mức phủ tối thiểu (bỏ mức 80% mặc định của MVP); cổng kiểm tra là một lệnh local (lint + type-check + test) phải xanh trước khi commit; ưu tiên test cho quy tắc nghiệp vụ và tiêu chí thành công: từ chối 100% sau checkout, SSE nối lại không mất/trùng đơn (Q5)
- Triển khai: không có staging/production; chạy trên máy bạn, ra HTTPS qua Cloudflare tunnel; cập nhật thủ công (pull, cài thư viện, migration, khởi động lại); sao lưu file SQLite trước migration để quay lui (Q6)
- Phong cách code: bạn để mình chọn công cụ hợp thời — chọn Biome (một công cụ làm cả format và lint, nhanh, hợp với Bun), TypeScript chế độ strict, đặt tên theo thông lệ TypeScript, định danh và chuỗi giao diện bằng tiếng Anh (Q7)
- Bước CI Pipeline: bỏ qua trong bản demo (Q8)
- Quy tắc cứng giữ nguyên từ trước: khoá API chỉ nằm trong `.env`, không ghi cứng, không commit `.env`; chỉ dùng dữ liệu thử

- Looks correct
- Request changes

[Answer]: Looks correct
