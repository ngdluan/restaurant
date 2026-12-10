# Team-Level Rules

> This team's affirmed practices and corrections. Loaded after `org.md` as
> strict-additive guidance.
> Populated by the practices-discovery affirmation gate. Edit at the gate,
> not directly.

## Way of Working

Chúng tôi là một người làm cùng trợ lý AI, nên không dùng pull request và không có
người duyệt thứ hai; người làm tự duyệt tại các điểm review của AI-DLC.

Chúng tôi commit thẳng vào nhánh `claude`. Không tách nhánh riêng cho từng phần
việc, không squash, không mở pull request: mỗi thay đổi là một commit bình thường
trên `claude`. Repo không có nhánh `main`, và `claude` là nhánh chúng tôi đang làm
việc, nên `claude` là nhánh tích hợp duy nhất.

- **Integration branch**: claude

## Walking Skeleton

Chúng tôi xây một lát cắt mỏng chạy trọn đường trước khi làm dày tính năng. Sau khi
kiểm chứng xong các spike S1–S4, Unit đầu tiên là lát cắt đầu-cuối tối thiểu:
đăng nhập → mở phiên + QR → khách đặt món → bếp nhận và cập nhật trạng thái qua
SSE → checkout.

Lát cắt này đi qua mọi stage theo Unit, kể cả Code Generation, được kiểm chứng
bằng lệnh kiểm chứng Construction do người làm chọn, và người làm phải xác nhận nó
chạy được trước khi bắt đầu các Unit tiếp theo.

## Testing Posture

- **Methodology**: test-after
- **Methodology evidence**: Người làm chọn viết test sau từng lớp (Q4). Phù hợp với bối cảnh một người, dưới 2 tuần, làm theo thứ tự rủi ro trước.
- **Ordering**: Với mỗi lớp có thể kiểm thử, chúng tôi viết phần cài đặt trước, sau đó viết và chạy test của lớp đó trước khi chuyển sang lớp tiếp theo.
- Công cụ: `bun test` cho unit và integration test.
- Mức phủ: chúng tôi **không đặt mức phủ tối thiểu**. Đây là lựa chọn có chủ ý của nhóm, bỏ sàn 80% line coverage mặc định của phạm vi `mvp` (Q5), vì không có CI, chỉ một người làm và thời hạn dưới 2 tuần.
- Cổng kiểm tra: một lệnh kiểm tra local (lint + type-check + test) phải xanh trước mỗi commit vào `claude`. Lệnh này thay cho "chạy trên CI trước khi merge".
- Ưu tiên test cho quy tắc nghiệp vụ và các tiêu chí thành công: sau checkout, mọi lần đặt món của phiên bị từ chối 100%; SSE mất kết nối rồi nối lại không mất và không nhân đôi đơn.
- Test Strategy của workflow vẫn áp dụng cho số lượng và loại test.

## Guard Policy

<!-- Affirmed by the team. Mode: strict, relaxed, or off. Strict here holds for every intent, whatever one person asks in chat; relaxed or off here applies to every intent whose policy came from its scope, unless project.md or the person sets another; changing this line changes it. A section under the retired Change Control heading, written by an earlier release, is still read. -->

## Deployment

Chúng tôi không có môi trường staging hay production. Bản demo chạy trên máy của
người làm, từ nhánh `claude`, và được đưa ra HTTPS qua Cloudflare tunnel để điện
thoại của khách truy cập được. Không deploy tự động khi commit.

- Cập nhật thủ công: pull commit mới nhất của `claude`, cài thư viện, chạy migration, khởi động lại tiến trình.
- Trước khi chạy migration, chúng tôi sao lưu file SQLite.
- Quay lui: checkout commit trước đó của `claude` và khôi phục bản sao file SQLite đã sao lưu, rồi khởi động lại.
- Không có bước duyệt production vì không có production.

## Code Style

- Format và lint: Biome (một công cụ làm cả format và lint, nhanh, hợp với Bun), cấu hình ở gốc repo (`biome.json`).
- Type-check: TypeScript chế độ `strict`, chạy `tsc --noEmit`.
- Biome và `tsc --noEmit` nằm trong lệnh kiểm tra local phải xanh trước mỗi commit.
- Đặt tên theo thông lệ TypeScript: camelCase cho biến và hàm, PascalCase cho kiểu và component.
- Định danh trong mã và chuỗi giao diện bằng tiếng Anh.
- Khi cấu hình Biome đã bao phủ một quy tắc, gợi ý về style của agent không lặp lại quy tắc đó.
## Forbidden

<!-- Team-specific forbidden patterns -->

## Mandated

<!-- Team-specific mandates -->

## Corrections

<!-- Self-learning loop appends here. -->
