# Code Generation Plan: admin-page-layout

## Summary

- Builds: Table setup ẩn form cho tới khi bấm "Add table", và hàng công cụ một dòng (tab + search/filter + Add) trên Menu, Ingredients, Table setup, Users, cùng độ rộng `max-w-6xl`.
- Touches: `apps/web/src/components/{tabs,query-table,tables-admin-view,menu-admin-view,ingredients-view,accounts-view}.tsx`, `apps/web/src/routes/_staff.{m7,m9}.tsx`, các test M4/M6/M7/A1/menu-admin-tabs trong `apps/web/test/`.
- Tests: khoảng 8 test đơn vị (một cho mỗi nhóm yêu cầu cộng sàn happy-path cho từng component), cập nhật test hiện có; không đổi API hay schema.

## Context

- Yêu cầu: `inception/requirements-analysis/requirements.md` (FR1.1-FR1.5, FR2.1-FR2.6, FR3.1, NFR1-NFR3).
- Hiện trạng: `aidlc/spaces/default/codekb/poc-claude/architecture.md`, mục "Bố cục thanh công cụ các màn admin".
- Phạm vi: chỉ `apps/web`. Zero-Unit (express): không có Unit, không có `source-manifest.json`.
- Không có thay đổi mô hình dữ liệu, bảng, cột hay trường nào, nên không có mục `## Assumptions` và không có dòng `Adds:`.

## Thiết kế

- `Tabs` tách danh sách tab thành `TabList` dùng được ở nơi khác. Mỗi panel đặt `TabList` vào hàng công cụ của chính nó; `TabList` chỉ render trong panel đang chọn, nên DOM luôn có đúng một tablist và các `data-testid` tab (`m4-tab-*`, `m9-tab-*`) không bị trùng.
- Sau khi đổi tab bằng phím mũi tên, focus phải nằm lại trên tab vừa chọn (đặt focus trong effect, vì nút tab được dựng lại trong panel mới).
- `QueryTable` nhận `toolbarLead?: ReactNode` đặt TRƯỚC search/filter; `toolbarExtra` (nút Add) giữ đặt sau cùng với `ml-auto`. Hàng công cụ là `flex flex-wrap items-center gap-2`, ô search co giãn.
- Panel không có `QueryTable` hoặc không có search (Menu Categories, Users Permissions) tự dựng hàng gồm `TabList` và Add bằng cùng lớp CSS; có thể dùng một component nhỏ dùng chung nếu tránh được lặp lại.
- Form Add/Edit của Table setup theo mẫu Ingredients: cờ `formOpen` và `onAdd` nằm ở route `_staff.m7.tsx`, `TablesAdminView` nhận `formOpen`, `onAdd`.
- Mọi `data-testid` hiện có giữ nguyên; thêm `m7-add`.

## Các bước

- [x] Step 1: Kiểm tra bộ chạy test hiện có (`bun test`, Biome, `tsc`) và ghi lệnh vào `unit-test-instructions.md` (không đổi cấu hình). Chạy các test web liên quan để lấy baseline xanh trước khi sửa.
- [x] Step 2: Frontend (FR2.1, FR2.2, FR2.5, NFR2) - cài đặt thành phần dùng chung: tách `TabList` trong `tabs.tsx` (kèm sửa focus sau đổi tab) và thêm `toolbarLead` vào `query-table.tsx`; giữ `min-h-11`.
- [x] Step 3: Frontend - viết và chạy test cho thành phần dùng chung: `apps/web/test/admin-toolbar.test.tsx` (tab, search và Add cùng một hàng `flex`; `TabList` chỉ render trong panel đang chọn; `flex-wrap` có mặt).
- [x] Step 4: Frontend (FR1.1-FR1.5, FR2.1, FR2.3) - Table setup: thêm `formOpen`, `onAdd` và nút `m7-add` vào `tables-admin-view.tsx`; route `_staff.m7.tsx` giữ state `formOpen` (mở khi Add hoặc sửa; đóng khi Cancel hoặc lưu thành công); nút Add ẩn khi form mở; Cancel luôn hiện khi form mở; đưa search/filter và Add vào cùng một hàng; đổi vỏ sang `max-w-6xl`.
- [x] Step 5: Frontend - viết và chạy test Table setup: cập nhật `apps/web/test/m7.test.tsx` (mặc định không có `m7-form`, có `m7-add`; với `formOpen` có form, không có `m7-add`, có `m7-cancel`; sửa mở form với dữ liệu hàng).
- [x] Step 6: Frontend (FR2.1-FR2.4, FR3.1) - Menu M4: đưa `TabList` vào hàng công cụ trong từng panel (Categories: tab + Add; Dishes: tab + search + filter + Add); đổi vỏ `max-w-6xl` giữ nguyên.
- [x] Step 7: Frontend - viết và chạy test Menu: cập nhật `apps/web/test/m4.test.tsx` và `apps/web/test/menu-admin-tabs.test.tsx` (tab và Add cùng hàng; giữ `m4-add-category`, `m4-add-dish`, `m4-tab-*`).
- [x] Step 8: Frontend (FR2.1, FR2.3, FR3.1) - Ingredients M6: nút Add `m6-add` chuyển vào `toolbarExtra` cùng hàng với search, bỏ hàng Add riêng; đổi vỏ sang `max-w-6xl`.
- [x] Step 9: Frontend - viết và chạy test Ingredients: cập nhật `apps/web/test/m6.test.tsx`.
- [x] Step 10: Frontend (FR2.1, FR2.4, FR3.1) - Users M9/A1: `accounts-view.tsx` đặt `a1-add` vào `toolbarExtra` và `TabList` (khi nhúng trong M9) vào `toolbarLead`; panel Permissions chỉ có `TabList`; cập nhật `_staff.m9.tsx`; vỏ `max-w-6xl` cho cả `PageShell` và `EmbeddedShell`.
- [x] Step 11: Frontend - viết và chạy test Users: cập nhật `apps/web/test/a1.test.tsx` và test M9 liên quan (`user-management.test.tsx` nếu bị ảnh hưởng).
- [x] Step 12: Cấu hình build/kiểm tra - chạy `bun run lint`, `bun run typecheck` và toàn bộ `bun test apps/web/test`; sửa mọi lỗi do thay đổi này gây ra (NFR3).
- [ ] Step 13: Tài liệu và truy vết - viết `code-summary.md` và `traceability.json` (`aidlc engine sensor-traceability --stage code-generation --output-path <record>/construction/code-generation/traceability.json --write-upstream`, rồi điền `status` và `target`).

## Truy vết yêu cầu sang bước

| Yêu cầu | Bước |
|---|---|
| FR1.1-FR1.5 | 4, 5 |
| FR2.1, FR2.2, FR2.5 | 2, 3 |
| FR2.3 | 4, 6, 8, 10 |
| FR2.4 | 6, 10 |
| FR2.6 | 2, 4, 6, 8, 10 |
| FR3.1 | 4, 6, 8, 10 |
| NFR1 | 5, 7, 9, 11 |
| NFR2 | 2, 3 |
| NFR3 | 12 |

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
