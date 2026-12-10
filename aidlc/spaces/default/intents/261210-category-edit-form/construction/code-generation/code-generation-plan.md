# Code Generation Plan: sửa lỗi form danh mục ở màn menu (M4)

## Summary

- Builds: sửa lỗi Pixabay xoá form danh mục (M4 và M6), tab mặc định Dishes, form danh mục chỉ mở khi cần
- Touches: `apps/web/src/components/image-drawer.tsx`, `menu-admin-view.tsx`, `apps/web/src/routes/_staff.m4.tsx`, và test trong `apps/web/test/`
- Tests: khoảng 8 test web (Minimal, test hồi quy nhắm đúng lỗi), cập nhật 3 test cũ đang khoá hành vi cũ

## Nguồn

- Yêu cầu: `inception/requirements-analysis/requirements.md` (FR1 đến FR4, NFR1 đến NFR3)
- Nguyên nhân gốc (từ bản quét, chưa tái hiện bằng chạy app): form tìm kiếm Pixabay (`image-drawer.tsx:276-282`) nằm trong cây React của form danh mục qua Portal, nên sự kiện submit nổi bọt lên `submitCategory` (`_staff.m4.tsx:66-88`), lưu danh mục ngoài ý muốn rồi `resetCategoryForm()` xoá các ô.
- Không có Unit nào (bugfix, không có units-generation): một lượt làm ở cấp stage.

## Quyết định cho các điểm product lead nêu

Các điểm này được ghi thành quyết định của kế hoạch (người làm duyệt kế hoạch cùng lúc):

- **Lưu lỗi (R-01):** form vẫn mở, giữ nguyên giá trị đã nhập, lỗi hiện như hiện nay (`errors`, banner). Chỉ đóng form khi `submitCategory` thành công. Nếu danh mục đã lưu nhưng ảnh lỗi, form vẫn mở ở chế độ sửa (hành vi hiện có, giữ nguyên).
- **Chuyển trạng thái form (R-02):**
  - Bấm icon sửa danh mục B khi đang sửa A: form chuyển sang B, thay đổi chưa lưu của A bị bỏ.
  - Nút "Add category" ẩn khi form đang mở, nên không có trường hợp bấm nó lúc đang sửa.
  - Chuyển tab khi form đang mở: trạng thái form được giữ (nằm ở route), quay lại tab Categories thì form vẫn mở với dữ liệu cũ.
  - Xoá danh mục đang được sửa: form đóng và reset.
- **M6 (R-03):** sửa ở gốc, trong panel Pixabay dùng chung, nên một thay đổi bao phủ cả M4 và M6. Có test hồi quy cho panel dùng chung. M6 không đổi mã riêng.
- **AI fill và nút xoá ảnh (R-04):** nằm trong form mới và giữ nguyên hành vi.
- **Trạng thái tab (R-05):** tab mặc định Dishes mỗi lần mở màn; không nhớ tab giữa các lần vào màn.

## Các bước

Thứ tự theo Testing Contract (test-after): với mỗi lớp, cài đặt trước rồi viết và chạy test của lớp đó.

- [x] Step 1: Kiểm tra bộ chạy test hiện có (`bun test`, cấu hình ở `package.json`) và ghi lệnh chạy theo phạm vi stage này vào `unit-test-instructions.md` (không cần cấu hình mới).
- [x] Step 2: Frontend behavior, cài đặt panel Pixabay dùng chung (FR1.1, FR1.2, FR1.3, FR4.1, NFR1). Trong `apps/web/src/components/image-drawer.tsx`, tách bộ xử lý submit của form tìm kiếm Pixabay thành hàm được export `submitPixabaySearch(event, search)` gọi `event.preventDefault()` và `event.stopPropagation()` rồi `search()`; `PixabayPanel` dùng hàm này. Không thay đổi hành vi tìm kiếm.
- [x] Step 3: Viết và chạy test cho Step 2 trong `apps/web/test/image-drawer.test.tsx`: test hồi quy kiểm tra bộ xử lý gọi cả `preventDefault` và `stopPropagation` và vẫn gọi tìm kiếm đúng một lần (đây là test hồi quy nhắm đúng lỗi, dùng sự kiện giả vì bộ test hiện chỉ render tĩnh).
- [x] Step 4: Frontend behavior, cài đặt view menu (FR2.1, FR2.2, FR3.1, FR3.2, FR3.3, FR3.5). Trong `apps/web/src/components/menu-admin-view.tsx`: đổi `useState("categories")` thành `useState("dishes")`; thêm prop `categoryFormOpen: boolean` và `onAddCategory: () => void`; chỉ render `<Card><form ...>` khi `categoryFormOpen`; thêm nút "Add category" (`data-testid="m4-add-category"`) ở đầu tab Categories, ẩn khi form đang mở; nút Cancel (`m4-category-cancel`) hiện ở cả chế độ tạo và sửa; nút submit giữ `m4-category-save`.
- [x] Step 5: Viết và chạy test cho Step 4 trong `apps/web/test/menu-admin-tabs.test.tsx` và `apps/web/test/m4.test.tsx`: cập nhật các test đang khoá hành vi cũ (tab Categories mở sẵn; form luôn hiện; Cancel chỉ khi sửa) và thêm test cho FR2.1, FR3.1, FR3.2, FR3.3, FR3.5; thêm prop mới vào hàm `render` của hai file.
- [x] Step 6: Frontend behavior, cài đặt trạng thái route (FR1.3, FR3.3, FR3.4, FR3.5, R-01, R-02). Trong `apps/web/src/routes/_staff.m4.tsx`: thêm state `formOpen`; `onAddCategory` reset form rồi mở form chế độ tạo; `onEditCategory` mở form chế độ sửa; `resetCategoryForm()` đóng form (nên đóng sau lưu thành công và khi Cancel); `submitCategory` chỉ gọi `resetCategoryForm()` khi thành công (giữ nguyên); `deleteCategory` gọi `resetCategoryForm()` khi danh mục bị xoá đang được sửa; truyền `categoryFormOpen` và `onAddCategory` xuống view.
- [x] Step 7: Kiểm tra route: chạy kiểm tra kiểu (`tsc --noEmit` qua `bun run typecheck`) và lint (`bun run lint`) cho Step 6; route không có test render riêng nên hành vi mở/đóng và chuyển trạng thái được ghi vào hướng dẫn kiểm tra thủ công trong `unit-test-instructions.md` (ghi rõ trong `code-summary.md` là phần này chưa chạy tự động).
- [x] Step 8: Cấu hình môi trường/build: không đổi. Chạy `bun run lint` và `bun run typecheck` để xác nhận xanh.
- [ ] Step 9: Tài liệu và truy vết: viết `code-summary.md` và `traceability.json` (mỗi FR/NFR trỏ tới file mã hoặc file test).

## Truy vết yêu cầu tới bước

| Yêu cầu | Bước |
|---|---|
| FR1.1, FR1.2, FR1.3, FR4.1, NFR1 | Step 2, Step 3 |
| FR2.1, FR2.2 | Step 4, Step 5 |
| FR3.1, FR3.2, FR3.3, FR3.5 | Step 4, Step 5 |
| FR3.3, FR3.4, FR3.5 | Step 6, Step 7 |
| NFR2, NFR3 | Step 5, Step 7, Step 8 |

## Testing Contract

```json
{
  "version": 1,
  "methodology": "test-after",
  "source": "team",
  "ordering": "Với mỗi lớp có thể kiểm thử, chúng tôi viết phần cài đặt trước, sau đó viết và chạy test của lớp đó trước khi chuyển sang lớp tiếp theo.",
  "scope": "bugfix",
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
      "Include a targeted regression for the bug or vulnerability.",
      "Keep the existing test suite green."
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
  "input_sha256": "sha256:05c607157e4b961135b66bf23e598784986231df028b43ebb63d1413f90fd8e4",
  "contract_sha256": "sha256:321b0c36bf0bca641b00622a92b4f9e60322c8d374a5a33e03f6121fb294afbf"
}
```
