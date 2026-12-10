# Code Generation Plan — common-data-table

## Summary

- Builds: bảng dữ liệu dùng chung (tìm kiếm, lọc, sắp xếp, phân trang) và áp dụng cho 4 màn quản trị A1, M4, M6, M7
- Touches: `apps/web/src/components/` (4 file bảng, `table.tsx`, `popover.tsx`, màn A1/M4/M6/M7), `apps/web/src/lib/` (logic bảng), `packages/ui/src/components.tsx`, `apps/web/package.json`
- Tests: khoảng 12 test (`bun test`, một test cho mỗi nhóm yêu cầu), cộng cập nhật test cũ của A1, M4, M6, M7

Conversation language: Vietnamese. Chuỗi giao diện và định danh trong mã bằng tiếng Anh (team.md).

## Assumptions

- Thêm `@tanstack/react-table` vào `apps/web/package.json` (Q2). Không thêm thư viện nào khác: `Popover` là component nhẹ tự viết (mở/đóng, Esc, bấm ra ngoài), thay cho `@radix-ui/react-popover` mà `data-table-filters.tsx` kiểu shadcn thường dùng (FR1.4, Constraints).
- Thêm hai size cho `Button` trong `@app/ui` (`sm`, `icon-xs`) và export `buttonVariants`, vì 4 file bảng đã dùng chúng (FR1.4). Nút điều khiển chính (sắp xếp, phân trang, hành động hàng) giữ vùng bấm 44 px (NFR2); chỉ nút xoá nhỏ trong ô tìm kiếm và chip lọc (`icon-xs`) nhỏ hơn, vì đã có cách thay thế bằng bàn phím (xoá chữ, "Clear filters").
- `DataTable` được mở rộng nhỏ: thêm `testId` cho bảng và `getRowProps` cho hàng để giữ `data-testid` cũ của các màn (NFR1). Đây là thay đổi API của file người dùng đưa vào.
- `PaginationLink` đổi từ `<a>` sang `<button>` vì phân trang chạy phía client, không điều hướng (FR1.2).
- Danh mục M4 giữ thứ tự do quản lý chọn (lên/xuống), nên bảng danh mục tắt sắp xếp và phân trang; bảng món có đủ tìm kiếm, lọc, sắp xếp, phân trang (FR2.2).
- Trạng thái tìm/lọc/trang chỉ giữ trong bộ nhớ của màn, không đưa vào URL (Open questions của requirements).

## Steps

- [ ] Step 1: Project structure and production configuration skeleton. Thêm `@tanstack/react-table` vào `apps/web/package.json` rồi chạy `bun install`; kiểm tra `lucide-react` đã có. (FR1.1, Q2)
- [ ] Step 2: Verify the existing test runner/configuration and record the exact unit-scoped command: `bun test apps/web/test/<file>` đã chạy được; ghi các lệnh vào `unit-test-instructions.md`. (NFR4)
- [ ] Step 3: Business logic - implement. Tạo `apps/web/src/lib/data-table-search.ts`: kiểu `DataTableFilter`, `DataTableFilterOperator` (`exact`, `like`, `gte`, `lte`, `between`), hàm thuần `applyTableQuery` (tìm bỏ dấu qua `normalizeSearch` của `lib/search.ts`, lọc, sắp xếp ổn định, cắt trang) và hook `useTableQuery` giữ state search/filters/sorting/page/pageSize. Tạo `apps/web/src/lib/utils.ts` re-export `cn` từ `@app/ui`. (FR1.2, FR1.3)
- [ ] Step 4: Business logic - write and run its tests. `apps/web/test/data-table-query.test.ts`: tìm bỏ dấu, từng toán tử lọc, sắp xếp tăng/giảm ổn định, cắt trang và số trang khi kết quả rỗng. (FR1.2, NFR3)
- [ ] Step 5: Frontend behavior - implement the shared components. Mở rộng `Button` trong `packages/ui/src/components.tsx` (export `buttonVariants`, size `sm`, `icon-xs`); thêm `components/button.tsx`, `input.tsx` (re-export từ `@app/ui`), `table.tsx` (`Table`, `TableHeader`, `TableBody`, `TableRow`, `TableHead`, `TableCell` với `<table>` ngữ nghĩa, cuộn ngang trong khung), `popover.tsx` (tự viết). Sửa `data-table.tsx` (`testId`, `getRowProps`, `aria-sort`, trạng thái đang tải), `pagination.tsx` (`<button>`, thêm `DataTablePagination` có chọn kích thước trang và nhãn "Showing x-y of n"), giữ `data-table-search.tsx`, `data-table-filters.tsx` và sửa import cho biên dịch được. (FR1.1, FR1.3, FR1.4, FR3.1, FR3.3, NFR2)
- [ ] Step 6: Frontend behavior - write and run its tests. `apps/web/test/data-table.test.tsx` (SSR): hàng và tiêu đề có `aria-sort`, trạng thái rỗng, phân trang hiển thị đúng trang; `packages/ui/test`: `buttonVariants` có size mới. Chạy `bun run typecheck` và `bun run lint`. (FR1.1, FR1.3, FR1.4, NFR2)
- [ ] Step 7: Frontend behavior - implement A1. Viết lại danh sách trong `accounts-view.tsx` bằng `DataTable`: cột Display name, Username, Role, Status, Actions (đổi vai trò, Lock/Unlock, Reset password); form đặt lại mật khẩu là hàng mở rộng; bộ lọc Role và Status; tiêu đề trang và thanh công cụ; giữ `a1-accounts`, `a1-account-<username>` và mọi `data-testid` hành động. (FR2.1, FR2.5, FR3.1, FR3.2)
- [ ] Step 8: Frontend behavior - implement M4. `menu-admin-view.tsx`: bảng danh mục (lên/xuống, không phân trang) và bảng món (tìm theo tên, lọc theo danh mục và trạng thái, sắp xếp tên, phân trang), giữ `m4-categories`, `m4-dishes`, `m4-dish-<id>` và `dishCountText`. (FR2.2, FR2.5, FR3.1, FR3.2)
- [ ] Step 9: Frontend behavior - implement M6 and M7. `ingredients-view.tsx` (tìm tên, sắp xếp, `usedInText`, giữ `m6-ingredients`) và `tables-admin-view.tsx` (cột tên, chỗ ngồi, khu vực, lọc khu vực, giữ `m7-tables`, `m7-table-<name>`). (FR2.3, FR2.4, FR2.5, FR3.1, FR3.2)
- [ ] Step 10: Frontend behavior - write and run its tests. Cập nhật `a1.test.tsx`, `m4.test.tsx`, `m6.test.tsx`, `m7.test.tsx` cho cấu trúc bảng (giữ mọi `data-testid`); thêm mỗi màn một test cho tìm kiếm/lọc và một cho phân trang; chạy `bun test apps/web/test`, `bun test apps/web/test/no-raw-html.test.ts`. (FR2.1-FR2.5, FR3, NFR1)
- [ ] Step 11: Environment/build configuration. Chạy `bun run build:web` để chắc Vite biên dịch được bảng; không đổi API, contracts hay DB. (NFR4, NFR5)
- [x] Step 12a: Maintainability cleanup (từ yêu cầu của người làm: 4 file đưa vào chỉ để tham khảo, bản đã chỉnh là bản chính). Bỏ file chỉ re-export (`components/button.tsx`, `components/input.tsx`, `lib/utils.ts`) bằng cách import thẳng từ `@app/ui` trong 4 file bảng; bỏ prop/mã thừa trong `data-table.tsx`, `pagination.tsx`, `data-table-filters.tsx`; thêm chú thích ngắn cho mỗi component và hàm công khai (mục đích, cách dùng); thống nhất tên file và export theo quy ước dự án (kebab-case, `.tsx`/`.ts` extension trong import, Biome sạch); chạy lại lint, typecheck, `bun run test`, `bun run build:web`. (NFR4)
- [ ] Step 12: Documentation and traceability. Viết `code-summary.md` và `traceability.json`; ghi lệnh kiểm tra local đầy đủ (`bun run lint`, `bun run typecheck`, `bun run test`). (NFR4)

## Testing Contract

```json
{
  "version": 1,
  "methodology": "test-after",
  "source": "team",
  "ordering": "Với mỗi lớp có thể kiểm thử, chúng tôi viết phần cài đặt trước, sau đó viết và chạy test của lớp đó trước khi chuyển sang lớp tiếp theo.",
  "scope": "express",
  "test_strategy": "minimal",
  "project_type": "brownfield",
  "applicable_notes": [
    {
      "layer": "org",
      "text": "We treat tests as a first-class deliverable in every Bolt. The specific\nmethodology (TDD, BDD, ATDD, or classic test-after) is affirmed at\npractices-discovery and recorded in `team.md` under this heading with explicit\n`Methodology` and `Ordering` fields; Code Generation resolves those fields\nindependently from coverage, tooling, and scope notes.\n\nWhen no posture has been affirmed, our default per scope is:\n- **Methodology**: test-after\n- **Ordering**: implement each applicable testable layer, then write and run\n  that layer's tests.\n- `mvp`, `enterprise`, `feature`, `infra` add an 80% line-coverage\n  floor and CI execution before merge.\n- `bugfix`, `security-patch` add a targeted regression for the specific\n  bug/vulnerability and require the existing suite to remain green.\n- `express` uses the Minimal strategy: requirement-driven unit tests (one per\n  requirement, with a happy-path floor per component); existing tests remain\n  green.\n- `poc`, `refactor`, `workshop`, `classic` add no extra new-test floor and require the\n  existing suite to remain green.\n\nThe active `Test Strategy` still applies in every scope and determines test\nvolume/types. Scope floors are additive; they never reduce or replace the\nselected strategy.\n\nBuild and Test verifies defined coverage floors and affirmed quality targets;\nthey may not be weakened to make a step pass.\n\nAffirm a stricter posture in `team.md` if the team commits to one."
    },
    {
      "layer": "team",
      "text": "- **Methodology**: test-after\n- **Methodology evidence**: Người làm chọn viết test sau từng lớp (Q4). Phù hợp với bối cảnh một người, dưới 2 tuần, làm theo thứ tự rủi ro trước.\n- **Ordering**: Với mỗi lớp có thể kiểm thử, chúng tôi viết phần cài đặt trước, sau đó viết và chạy test của lớp đó trước khi chuyển sang lớp tiếp theo.\n- Công cụ: `bun test` cho unit và integration test.\n- Mức phủ: chúng tôi **không đặt mức phủ tối thiểu**. Đây là lựa chọn có chủ ý của nhóm, bỏ sàn 80% line coverage mặc định của phạm vi `mvp` (Q5), vì không có CI, chỉ một người làm và thời hạn dưới 2 tuần.\n- Cổng kiểm tra: một lệnh kiểm tra local (lint + type-check + test) phải xanh trước mỗi commit vào `claude`. Lệnh này thay cho \"chạy trên CI trước khi merge\".\n- Ưu tiên test cho quy tắc nghiệp vụ và các tiêu chí thành công: sau checkout, mọi lần đặt món của phiên bị từ chối 100%; SSE mất kết nối rồi nối lại không mất và không nhân đôi đơn.\n- Test Strategy của workflow vẫn áp dụng cho số lượng và loại test."
    }
  ],
  "obligations": {
    "strategy": "minimal",
    "strategy_volume": [
      "One verifiable test per requirement at the narrowest effective level.",
      "At least one happy-path unit test per component.",
      "Unit tests are the default; a bugfix/security scope floor may require an integration or E2E regression when that is the narrowest level that reproduces the defect."
    ],
    "scope_floor": [
      "Keep the existing test suite green.",
      "This scope adds no extra new-test floor beyond the selected test strategy."
    ],
    "combination_rule": "Apply every selected-strategy obligation and every scope-floor obligation; neither replaces the other, and a targeted scope regression may add the narrowest necessary test type beyond the strategy default."
  },
  "plan_profile": {
    "methodology": "test-after",
    "runner_step": "Verify the existing test runner/configuration and record the exact unit-scoped command.",
    "runner_ready_before_first_test": true,
    "testable_layers": [
      "Data model / database behavior",
      "Repository / data access",
      "Business logic",
      "API / endpoint",
      "Frontend behavior"
    ],
    "steps": [
      "Project structure and production configuration skeleton.",
      "Verify the existing test runner/configuration and record the exact unit-scoped command.",
      "Data model / database behavior - implement.",
      "Data model / database behavior - write and run its tests after implementation.",
      "Repository / data access - implement.",
      "Repository / data access - write and run its tests after implementation.",
      "Business logic - implement.",
      "Business logic - write and run its tests after implementation.",
      "API / endpoint - implement.",
      "API / endpoint - write and run its tests after implementation.",
      "Frontend behavior - implement.",
      "Frontend behavior - write and run its tests after implementation.",
      "Environment/build configuration.",
      "Documentation and traceability."
    ]
  },
  "input_sha256": "sha256:d70674a42d32fa2e45de32feb1028a81f95de993ff244f4cd8a0dc0417e56644",
  "contract_sha256": "sha256:8d9ac9c4e6c1052f4960867c6eed39c789c1f98c0920c5f455f337112d5d7b10"
}
```
