# Kế hoạch Code Generation — Form Ingredient / Category hai cột

## Summary

- Builds: bố cục hai cột (ảnh 1 : thông tin 3) cho form Category và Ingredient, tiêu đề form Category, placeholder ảnh bấm được và nút ảnh dạng icon
- Touches: `apps/web/src/components/image-field.tsx`, `image-form-layout.tsx` (mới), `menu-admin-view.tsx`, `ingredients-view.tsx` và test tương ứng trong `apps/web/test/`
- Tests: khoảng 6 test đơn vị (render markup), cập nhật 3 file test hiện có

## Bối cảnh

Chỉ thay đổi giao diện web; không đổi DB, contracts, API (không migration). Yêu cầu: FR1–FR3, NFR1–NFR3 trong `inception/requirements-analysis/requirements.md`.

## Các bước

- [x] Step 1. Kiểm tra bộ chạy test hiện có (`bun test`) và ghi lệnh test theo phạm vi vào `unit-test-instructions.md`. (NFR3)
- [x] Step 2. Frontend — cài đặt `apps/web/src/components/image-form-layout.tsx` (mới): `ImageFormLayout({ image, children })` render lưới `grid gap-4 md:grid-cols-[1fr_3fr]`; cột trái chứa ảnh, cột phải `min-w-0 flex flex-col gap-3`; màn nhỏ xếp chồng. (FR2.1, FR2.2, FR2.3)
- [x] Step 3. Frontend — viết lại `image-field.tsx`: (FR3.1–FR3.4, NFR1, NFR2)
  - Chưa có ảnh: một `<button type="button">` dạng ô dashed vuông (`aspect-square`, `min-h-11`, biểu tượng `ImagePlus` + chữ "Add image", `aria-label`, `data-testid="${idPrefix}-open"`) mở ngăn chọn ảnh; bỏ nút "Add image" riêng và span placeholder không bấm được.
  - Đã có ảnh: ảnh vuông đầy cột trái (`data-testid="${idPrefix}-preview"`), hai `IconButton` (Change image `${idPrefix}-open`, Remove image `${idPrefix}-remove`) đặt `absolute` trên ảnh; ẩn bằng `opacity-0`, hiện khi `group-hover`/`group-focus-within`, luôn hiện trên thiết bị cảm ứng (`pointer-coarse:opacity-100`); dòng "Saved with the form." giữ lại.
  - Giữ nguyên quản lý `blob:` URL và `ImageDrawer` (đặt ngoài vùng bấm, không submit form).
- [x] Step 4. Frontend — `menu-admin-view.tsx`: thêm tiêu đề `<h2>` "Add category"/"Edit category" ở đầu form; bọc các trường (name + nút AI, description) và `ImageField` bằng `ImageFormLayout`; đổi nhãn ô tên thành "Name"; giữ nguyên testid, lỗi, Save/Cancel. (FR1.1, FR1.2, FR2.1, FR2.4)
- [x] Step 5. Frontend — `ingredients-view.tsx`: bọc `ImageField` và các trường name/unit/stock bằng `ImageFormLayout`; giữ tiêu đề, testid, lỗi, Save/Cancel. (FR2.1, FR2.4)
- [x] Step 6. Test frontend (viết và chạy sau khi cài đặt): tạo `apps/web/test/image-form-layout.test.tsx`; cập nhật `menu-admin-tabs.test.tsx`, `m4.test.tsx`, `m6.test.tsx` cho khớp markup mới. (FR1–FR3)
- [x] Step 7. Cấu hình/build: chạy `bun run lint`, `bun run typecheck`, `bun run test` (không đổi cấu hình). (NFR3)
- [ ] Step 8. Tài liệu và truy vết: viết `code-summary.md`, `traceability.json`.

## Test (chiến lược Minimal, test-after)

| Test | Yêu cầu |
|---|---|
| Form Category hiện "Add category" / "Edit category" như tiêu đề | FR1.1 |
| Cả hai form có lưới `md:grid-cols-[1fr_3fr]` | FR2.1, FR2.2 |
| Chưa có ảnh: có nút placeholder `${idPrefix}-open`, không có chữ riêng "Add image" ngoài placeholder và không có preview/remove | FR3.1 |
| Có ảnh: có preview, nút Change/Remove dạng icon có `aria-label`, lớp ẩn/hiện khi hover/focus và hiện trên cảm ứng | FR3.2, FR3.3, NFR1 |
| Nút/placeholder có `min-h-11`/`size` đạt vùng chạm 44px | NFR2 |
| Test hiện có (m4, m6, menu-admin-tabs, no-raw-html) vẫn xanh | FR3.4, NFR3 |

## Assumptions

Không thêm phần tử dữ liệu nào (không cột, bảng hay trường mới).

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
