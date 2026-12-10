# Kế hoạch Code Generation — U7 `u7-recommendations`

## Summary

- Builds: gợi ý cho khách bằng thống kê SQLite, không AI: "Most Ordered" (món được gọi nhiều trong 30 ngày) và "Often ordered together" (món hay đi cùng món trong giỏ), cùng khối "Suggested for you" ở menu; có công tắc `RECOMMENDATIONS_ENABLED` và lỗi gợi ý không ảnh hưởng đặt món
- Touches: `packages/{contracts,core}/`, `apps/server/src/{config,api/routes}.ts`, `apps/web/src/{lib,components}/` (menu và giỏ), `scripts/{demo,load-demo}.ts`, `.env.example`, `scripts/public-env.txt`
- Tests: khoảng 35 test `bun test`: unit lõi (`mostOrdered`, `together`, ngưỡng `MIN_SUPPORT`, bộ đệm 60 giây, loại món Cancelled/Sold out), integration HTTP (quyền, phiên đóng trả rỗng, công tắc tắt, Kitchen 403), giao diện (ẩn khi lỗi); chạy lại toàn bộ test U1–U5

## Assumptions

- Không thêm bảng, cột, migration hay thư viện; chỉ mục `order(created_at)` chỉ thêm nếu đo NFR2.29 (≤ 150 ms) không đạt (khi đó thêm ở Step 2 như một bước riêng).
- Biến công khai `RECOMMENDATIONS_ENABLED` (mặc định bật) không chứa bí mật; ghi vào `.env.example` và `scripts/public-env.txt`.

## Đầu vào

- Tệp Functional Design (BR27–BR29), NFR Requirements, NFR Design và Infrastructure Design của U7; `contract-summary.md` (C7), `unit-of-work.md`, `requirements.md`, `stories.md`;
- mã: `packages/core/src/{ordering,menu-catalog}/index.ts`, `apps/server/src/api/routes.ts`, `apps/web` màn menu và giỏ.

## Phương pháp kiểm thử

Test-after theo lớp (team.md), Standard, không sàn phủ, `bun test` theo đường dẫn ở `unit-test-instructions.md`; cổng `bun run verify`; dữ liệu thử, SQLite tạm.

## Các bước

- [x] **Step 1 — Contract và cấu hình.** `MostOrderedSchema`, `TogetherSuggestionSchema`; `AppConfig.recommendationsEnabled`; `.env.example`, `public-env.txt`. Test: `packages/contracts/test/u7-contracts.test.ts`, `apps/server/test/u7-config.test.ts`. Truy vết: NFR6.38, NFR12.2, NFR12.3, NFR7.8.
- [x] **Step 2 — Lõi.** `Ordering.orderedQuantities`, `Ordering.coOccurrence` (loại món Cancelled), khối `Recommendations` (`mostOrdered` có bộ đệm 60 giây, `together` với `MIN_SUPPORT=2`, trả `source: history|bestPick`, bỏ món Sold out). Test: `packages/core/test/recommendations.test.ts`, `ordering-stats.test.ts`. Truy vết: BR27–BR28, NFR2.29–NFR2.31, NFR4.17, NFR4.18.
- [x] **Step 3 — Route.** Hai route đọc `auth: "any"` kiểm phiên của thiết bị (phiên đóng trả rỗng, Kitchen 403, công tắc tắt trả rỗng), log theo NFR14.26. Test: `apps/server/test/recommendations-routes.test.ts`. Truy vết: NFR6.36, NFR6.37, NFR14.26.
- [x] **Step 4 — Giao diện.** `lib/recommendations.ts` (hook, `suggestedForYou` Best Pick rồi Most Ordered tối đa 6, `fetchSafely` ẩn khi lỗi), `SuggestedStrip`, `TogetherBlock`, `SuggestionCard`, nhãn Most Ordered trên `DishCard`; chỉ hiện "Suggested" khi không tìm kiếm và đang ở nhóm "All". Test: `apps/web/test/u7-ui.test.tsx`. Truy vết: BR29, NFR9.6, NFR10.6, NFR2.32, NFR2.33, NFR3.7.
- [x] **Step 5 — Dữ liệu mẫu, đo, tài liệu.** Mở rộng `scripts/{demo,load-demo}.ts` (dữ liệu tổng hợp), test hiệu năng `apps/server/test/u7-perf.test.ts` (≤ 150 ms ở dữ liệu phóng to), chạy `bun run verify` và toàn bộ test, viết `code-summary.md`, `source-manifest.json`, `traceability.json`. Truy vết: NFR8.16–NFR8.19.

## Testing Contract

```json
{
  "version": 1,
  "methodology": "test-after",
  "source": "team",
  "ordering": "Với mỗi lớp có thể kiểm thử, chúng tôi viết phần cài đặt trước, sau đó viết và chạy test của lớp đó trước khi chuyển sang lớp tiếp theo.",
  "scope": "mvp",
  "test_strategy": "standard",
  "project_type": "greenfield",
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
    "strategy": "standard",
    "strategy_volume": [
      "Five to eight tests per component.",
      "Unit tests plus integration tests for key boundaries.",
      "Add E2E, performance, or security tests when requirements demand them."
    ],
    "scope_floor": [
      "Meet an 80% line-coverage floor.",
      "Run the selected tests in CI before merge."
    ],
    "combination_rule": "Apply every selected-strategy obligation and every scope-floor obligation; neither replaces the other, and a targeted scope regression may add the narrowest necessary test type beyond the strategy default."
  },
  "plan_profile": {
    "methodology": "test-after",
    "runner_step": "Bootstrap the minimal test runner/configuration and record the exact unit-scoped command.",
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
      "Bootstrap the minimal test runner/configuration and record the exact unit-scoped command.",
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
  "input_sha256": "sha256:ea460ab977b8a1c8f41054ce5355b0cda7d554e70eed656960b92168b8d41300",
  "contract_sha256": "sha256:50214350b70f8eefeffe5e0b96ade37a5e13afc3555f4648ee7ac223a5b7f6ad"
}
```
