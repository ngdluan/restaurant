# Code Generation Plan — Kitchen card icon buttons

## Summary

- Builds: nút trên thẻ món K1 xếp đúng chiều cột (quay lại trái, bước kế phải, Remake ngoài cùng phải) và dùng icon lucide-react.
- Touches: `apps/web/package.json` (+ `bun.lock`), `apps/web/src/components/kitchen/KitchenItemCard.tsx`, `apps/web/src/lib/kitchen.ts`, các test của thẻ K1 trong `apps/web/test/`.
- Tests: cập nhật các test K1 hiện có và thêm vài test nhỏ cho thứ tự nút, `aria-label`, và việc không còn nhãn chữ (khoảng 4–6 test).

Công việc không có Unit (express): một lượt triển khai, ghi dưới `construction/code-generation/`.

## Plan steps

- [x] Step 1 — Cấu hình dự án: chạy `bun add lucide-react` trong `apps/web` (FR4); xác nhận build/typecheck vẫn chạy. (FR4)
- [x] Step 2 — Xác nhận test runner hiện có (`bun test`) và ghi lệnh test theo phạm vi vào `unit-test-instructions.md`.
- [x] Step 3 — Frontend: triển khai trong `lib/kitchen.ts` các hằng/hàm thuần cho thẻ K1: tên cột đích của nút quay lại / nút bước kế (dùng để tạo `aria-label` và `title`, ví dụ "Move to Ready", "Back to New", "Remake"). Giữ nguyên `itemMenuFor` và `BACK_LABEL` vì `ItemMenu` (màn Waiter) vẫn dùng chúng. (FR2.3, ràng buộc phạm vi)
- [x] Step 4 — Frontend: sửa `KitchenItemCard.tsx`: thứ tự nút là revert (ArrowLeft) → advance (ArrowRight) → remake (RotateCcw); chỉ icon, có `aria-label` + `title`; giữ `data-testid` `k1-revert-*`, `k1-advance-*`, `k1-remake-*`, trạng thái `disabled` khi `busy`, nút Approve/Reject không đổi; kích thước nút không nhỏ hơn hiện tại. (FR1, FR2, FR3, NFR1)
- [x] Step 5 — Frontend: viết và chạy test cho phần này: cập nhật `kitchen-card.test.tsx`, `k1.test.tsx`, `u5-merge.test.ts` (nếu cần) theo thứ tự nút mới và không còn nhãn chữ; thêm test: thứ tự [revert, advance, remake], mỗi nút có `aria-label`, thẻ New không có revert, thẻ Served không có advance. `w1.test.tsx` chỉ sửa nếu nó thực sự dùng thẻ K1. (NFR2)
- [x] Step 6 — Chạy `bun run lint`, `bun run typecheck`, `bun test apps/web/test`; sửa lỗi (kể cả `no-raw-html.test.ts` nếu chặn SVG của lucide, mà không nới lỏng quy tắc).
- [ ] Step 7 — Tài liệu và truy vết: viết `code-summary.md`, `traceability.json`.

## Traceability (step → requirement)

| Step | Requirement |
|---|---|
| 1 | FR4 |
| 3 | FR2.3 |
| 4 | FR1.1, FR1.2, FR1.3, FR2.1, FR2.2, FR2.3, FR3, NFR1 |
| 5, 6 | NFR2 |

## Assumptions

- `lucide-react` mới nhất tương thích React 19.3.1; ghim phiên bản chính xác như các thư viện khác trong `apps/web/package.json`.
- Không có yếu tố dữ liệu nào mới (không đổi DB, API hay contract).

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
