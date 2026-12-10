# Bằng chứng (Evidence) — Practices Discovery

Người viết: `aidlc-pipeline-deploy-agent` (lead). Collaborators đang tắt cho phạm
vi `mvp`, nên không có đóng góp của quality, developer hay devsecops và không có
file trong `contributions/`. Lead làm một mình; bản nháp của lead được chốt qua
buổi phỏng vấn `practices-discovery-questions.md` (Q1–Q8), và người làm đã xác nhận
phần tóm tắt tổng hợp bằng "Looks correct".

## Loại dự án và cách tiếp cận

- Greenfield (`aidlc-state.md`: Project Type = Greenfield, nguồn: workspace scan). Reverse Engineering bị bỏ qua, nên không có artifact upstream nào cho brownfield (`code-structure`, `technology-stack`, `dependencies`, `code-quality-assessment`, `architecture`, `business-overview`). Các mục tiêu upstream đều có điều kiện brownfield, nên việc thiếu chúng không tính là thiếu bao phủ.
- Theo stage file: với greenfield, năm mục tương ứng trong `aidlc/spaces/default/memory/org.md` chỉ là giá trị đề xuất; buổi phỏng vấn mới là nơi chốt thực hành.
- `team.md` và `project.md` đều trống (chỉ có tiêu đề), nên không có baseline của lần chạy trước.

## Đã kiểm tra

| Nguồn | Phát hiện |
|---|---|
| Cây thư mục gốc repo | Chỉ có `docs/` (`brief.md`, `design/*.html`), `aidlc/`, `.claude/`, `.gitignore`, `.mcp.json`. Chưa có `package.json`, chưa có mã nguồn, chưa có cấu hình lint/format/test. |
| `git log` | Một commit duy nhất `3f470df init claude`. Không có lịch sử để suy ra nhịp làm việc hay kiểu merge. |
| `git branch -a`, `git ls-remote --heads origin` | Local: chỉ có `claude`. Remote `origin` (GitHub): `claude` và `codex`. Không có nhánh `main` ở đâu cả. |
| `git ls-remote --symref origin HEAD` | Nhánh mặc định của remote là `codex`, không phải `main`. |
| CI/CD | Không có `.github/workflows/` hay cấu hình pipeline nào. Khớp với quyết định không làm CI. |
| `.gitignore` | Đã bỏ qua `.env`, `.env.*` (trừ `.env.example`), `*.sqlite*`, `coverage/`, `node_modules/`, thư mục build của TanStack (`.output/`, `.vinxi/`, `.tanstack/`). |
| Môi trường máy | Bun 1.4.4 và Node có sẵn (khớp với `feasibility-assessment.md`). |
| `.claude/scopes/aidlc-mvp.md` | `skeleton: on`; giai đoạn Operation bị bỏ qua toàn bộ. |
| `aidlc-state.md` | Test Strategy `Standard`; Construction Checkpoints bật; stage `ci-pipeline` (3.7) đang EXECUTE trong kế hoạch tại thời điểm soạn nháp. |

## Các quyết định đã có từ stage trước (trích dẫn, không quyết lại)

| Quyết định | Nguồn |
|---|---|
| Một người làm cùng trợ lý AI; thời hạn dưới 2 tuần | `constraint-register.md` C-G1, C-G2 |
| Bun cho mọi thứ: workspaces, API, web, build, test | C-T2 |
| ElysiaJS, TanStack Start + shadcn/ui, SQLite + Drizzle, SSE, Google ADK | C-T3–C-T7 |
| Khoá API chỉ trong `.env`, không ghi cứng | C-T11 |
| Chạy local, HTTPS qua Cloudflare tunnel | C-O1 |
| Không có CI; lint, type-check, test chạy bằng lệnh local | C-O2; `scope-document.md` §4 |
| Chỉ dữ liệu thử, không dữ liệu khách thật | C-R1 |
| Giao diện chỉ tiếng Anh | C-T12 |
| Làm theo user story, rủi ro trước; dựng ca phục vụ đầu-cuối tối thiểu trước khi làm dày | `scope-document.md` §1, §6 |

## Quyết định từ buổi phỏng vấn

| Câu | Chủ đề | Câu trả lời của người làm | Ghi vào |
|---|---|---|---|
| Q1 | Nhánh tích hợp | A. Gộp vào `claude` | Way of Working: `- **Integration branch**: claude` |
| Q2 | Cách gộp từng phần việc | X. "cứ commit vào nhánh claude là được" | Way of Working: commit thẳng vào `claude`; không tách nhánh riêng cho từng phần việc, không squash, không pull request. Đề xuất ban đầu của lead (mỗi Bolt một nhánh ngắn, squash-merge) đã bị loại. |
| Q3 | Lát cắt đầu-cuối (walking skeleton) | A. Có, làm lát cắt này trước, duyệt chạy được rồi mới làm tiếp | Walking Skeleton: đăng nhập → mở phiên + QR → khách đặt món → bếp cập nhật qua SSE → checkout, sau S1–S4 |
| Q4 | Phương pháp test | A. test-after | Testing Posture: `- **Methodology**: test-after`; dùng `bun test` |
| Q5 | Mức phủ và cổng kiểm tra | B. Không đặt mức phủ; chỉ cần lệnh kiểm tra local xanh, ưu tiên test cho quy tắc nghiệp vụ và tiêu chí thành công | Testing Posture: không có sàn coverage (bỏ sàn 80% của `mvp` một cách có chủ ý, vì không CI, một người, dưới 2 tuần); cổng = lint + type-check + test xanh trước khi commit |
| Q6 | Triển khai | A. Không staging/production; chạy trên máy, HTTPS qua Cloudflare tunnel; cập nhật thủ công; sao lưu SQLite trước migration để quay lui | Deployment; không deploy on merge |
| Q7 | Công cụ format/lint | X. "công cụ nào tốt hợp thời hơn là ok bạn ơi" | Code Style: người làm giao quyền chọn; orchestrator chọn **Biome** (format + lint trong một công cụ, nhanh, hợp với Bun), TypeScript `strict`, `tsc --noEmit` trong lệnh kiểm tra local, đặt tên theo thông lệ TypeScript, định danh và chuỗi giao diện bằng tiếng Anh. Lựa chọn này nằm trong tóm tắt tổng hợp và được người làm xác nhận. |
| Q8 | Stage CI Pipeline (3.7) | A. Bỏ qua bước này trong bản demo | Quyết định về workflow, không phải mục của `team.md`: orchestrator cần đánh dấu stage `ci-pipeline` là bỏ qua cho intent này. |

Quy tắc cứng (khoá API chỉ trong `.env`, không ghi cứng, không commit `.env`; chỉ dữ liệu thử) giữ nguyên như bản nháp và được nhắc lại trong tóm tắt tổng hợp. Buổi phỏng vấn không nêu ràng buộc cứng mới nào, nên `discovered-rules.md` không thêm quy tắc.

## Điểm chưa chắc chắn còn lại

1. **Worktree của Construction**: mặc định của framework là mỗi Bolt một worktree và squash-merge. Nhóm đã chọn commit thẳng vào `claude`, không squash. Khi orchestrator điều phối Bolt, cách gần nhất là trunk-based với `claude` làm base và target; nếu công cụ worktree vẫn tạo nhánh Bolt, cách gộp phải giữ đúng ý "commit thẳng, không squash" hoặc phải hỏi lại người làm.
2. **Push lên GitHub**: buổi phỏng vấn không chốt việc push sau mỗi commit; mặc định là người làm tự push khi muốn.
3. **Kiểm tra sau khi khởi động (smoke)**: người làm chọn phương án cập nhật thủ công không kèm lệnh kiểm tra nhanh (Q6 A, không chọn B). Việc kiểm tra trang khách qua tunnel, health check API và một sự kiện SSE là gợi ý, chưa phải thực hành đã khẳng định.
4. **Bun chạy TanStack Start (S1)** chưa kiểm chứng; nếu phần web phải chạy bằng Node, công cụ test/build của phần web có thể đổi, ảnh hưởng Testing Posture và Code Style.
5. **Lệnh kiểm tra local** cụ thể (ví dụ `bun run check`) và lệnh kiểm chứng Construction cho walking skeleton sẽ được chốt ở Construction.
6. **Không có người duyệt thứ hai** (C-G1): mọi cổng chất lượng là lệnh tự động ở local cộng với điểm duyệt của người làm.
