# Team-Level Rules

> This team's affirmed practices and corrections. Loaded after `org.md` as
> strict-additive guidance.
> Populated by the practices-discovery affirmation gate. Edit at the gate,
> not directly.

## Way of Working

- **Integration branch**: main
- Khi repo đã được khởi tạo, chúng tôi commit trực tiếp lên `main` sau khi các bước kiểm tra local đạt.
- Chúng tôi chuẩn bị nền repo, cách tái lập môi trường local từ thư mục sạch và các lệnh kiểm tra dùng được trong CI song song với việc làm rõ nghiệp vụ. Chúng tôi dùng TypeScript monorepo. Bun workspaces và một lockfile ở gốc là đề xuất cần kiểm chứng khi dựng nền repo. Phiên bản Bun, Node và runtime cần thiết cho từng phần sẽ được chốt sau khi kiểm tra khả năng tương thích của bản dựng.
- Chúng tôi trình phạm vi, tiêu chí nghiệm thu, thiết kế và thứ tự thực hiện để người dùng duyệt trước khi triển khai tính năng.

## Walking Skeleton

Chúng tôi xây một lát cắt chạy xuyên suốt trước. Quản lý mở một phiên, khách dùng QR để xác nhận một đơn, ứng dụng lưu đơn qua API vào SQLite và màn hình bếp nhận đơn đúng phiên qua SSE. Chúng tôi thống nhất lệnh kiểm chứng, chạy luồng và duyệt kết quả trước khi mở rộng thành ca đầy đủ với hai phiên 1-A và 1-B.

## Testing Posture

- **Methodology**: test-after
- **Methodology evidence**: Người dùng chọn phương án A ở câu Q3 và xác nhận bản tổng hợp. Tiêu chí nghiệm thu được duyệt trước khi triển khai.
- **Ordering**: Chúng tôi triển khai từng lớp có thể kiểm thử, sau đó viết và chạy kiểm thử tự động cho lớp đó.
- Với Test Strategy Standard, chúng tôi dùng kiểm thử đơn vị cho quy tắc nghiệp vụ, kiểm thử tích hợp cho API và SQLite, và kiểm thử trình duyệt cho luồng trọng yếu. Các trường hợp ưu tiên gồm sai quyền hoặc sai phiên, QR hết hạn, thu hồi quyền theo phiên sau checkout, món tạm hết và phục hồi kết nối SSE với danh sách đơn hợp lệ đầy đủ và duy nhất.
- Chúng tôi áp dụng mức tối thiểu 80% độ phủ dòng theo phạm vi MVP. Kế hoạch kiểm thử sẽ ghi rõ cách đo và phạm vi mã được đo. Các lệnh cài theo lockfile, kiểm tra định dạng, lint, kiểm tra kiểu, build, kiểm thử và đo độ phủ dùng được tại máy local và trong CI. Khi chọn nền tảng CI, chúng tôi sẽ cấu hình CI chạy cùng các lệnh khi cập nhật `main`.

## Guard Policy

<!-- Affirmed by the team. Mode: strict, relaxed, or off. Strict here holds for every intent, whatever one person asks in chat; relaxed or off here applies to every intent whose policy came from its scope, unless project.md or the person sets another; changing this line changes it. A section under the retired Change Control heading, written by an earlier release, is still read. -->

## Deployment

Chúng tôi chọn nơi chạy HTTPS trong thiết kế. Bản demo phải qua kiểm tra local trước và được đưa lên URL HTTPS phục vụ ca thử sau khi người dùng xác nhận thời điểm. Ca thử dùng dữ liệu và tài khoản nhân viên mẫu. Trước ca thử, chúng tôi kiểm tra URL và chứng chỉ HTTPS từ điện thoại và tablet ngang trên mạng dùng tại quán, đồng thời kiểm tra luồng QR, gửi đơn và cập nhật bếp qua SSE.

## Code Style

Chúng tôi dùng Prettier để định dạng và ESLint để kiểm tra quy tắc mã, với cấu hình chung tại gốc monorepo. Kiểm tra định dạng và lint dùng cùng cấu hình trên máy local và CI.
## Forbidden

<!-- Team-specific forbidden patterns -->

## Mandated

<!-- Team-specific mandates -->

## Corrections

<!-- Self-learning loop appends here. -->
