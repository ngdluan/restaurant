# Code Generation Plan: Nút hành động dùng icon

## Summary

- Builds: component `IconButton` dùng chung và chuyển các nút hành động cấp dòng từ chữ sang icon lucide-react
- Touches: `packages/ui` (component, package.json, index), `apps/web` (accounts, ingredients, menu-admin, tables-admin, orders-view, waiter/SessionDetail) và các test liên quan
- Tests: khoảng 8 test mới (1 cho mỗi nhóm yêu cầu, bun test) và cập nhật các khẳng định dựa trên chữ trong test hiện có

Phương pháp test: test-after. Với mỗi lớp, cài đặt trước rồi viết và chạy test của lớp đó (theo Testing Contract). Chiến lược Minimal: 1 test cho mỗi yêu cầu, tối thiểu 1 happy-path cho mỗi component, bộ test hiện có vẫn xanh.

## Plan

### Lớp 0: Sẵn sàng chạy test

- [x] **Step 1**: Xác nhận bộ chạy test và ghi lệnh chạy theo phạm vi vào `unit-test-instructions.md`. Chạy một lần trên cây hiện tại để có mốc (bun test trong `packages/ui` và `apps/web`). Bao phủ: NFR2, NFR4.

### Lớp 1: Component dùng chung (`packages/ui`)

- [x] **Step 2**: Thêm `lucide-react` 1.89.0 vào `dependencies` của `packages/ui/package.json` (cùng phiên bản với `apps/web`) rồi chạy `bun install` để cập nhật `bun.lock`. Bao phủ: FR1.4.
- [x] **Step 3**: Tạo `packages/ui/src/icon-button.tsx` với `IconButton` dựng trên `Button`:
  - props: `icon` (kiểu `LucideIcon`), `label` (bắt buộc, dùng cho `aria-label` và `title`), `showLabel?: boolean` (icon kèm chữ ngắn, dùng kích thước `default` thay vì `icon`), cùng `variant`, `disabled`, `data-testid`, `aria-pressed` và các thuộc tính nút khác được truyền xuống.
  - mặc định dùng `size="icon"` (rộng 44px và cao tối thiểu 44px) để thoả vùng bấm tối thiểu (NFR3).
  - icon có `aria-hidden` và kích thước 18px.
  Bao phủ: FR1.1, FR1.2, FR1.3, NFR1, NFR3.
- [x] **Step 4**: Xuất `IconButton` qua `packages/ui/src/index.ts`. Bao phủ: FR1.1.
- [x] **Step 5**: Tạo bảng ánh xạ hành động sang icon `packages/ui/src/action-icons.ts` (`ACTION_ICONS`): edit (`Pencil`), delete (`Trash2`), lock (`Lock`), unlock (`LockOpen`), reset-password (`KeyRound`), serve (`CheckCheck`), cancel (`X`), request-cancel (`Ban`), withdraw (`Undo2`), sold-out (`PackageX`), back-in-stock (`PackageCheck`), hide (`EyeOff`), show (`Eye`), move-up (`ArrowUp`), move-down (`ArrowDown`). Mỗi mục có `icon` và `label` mặc định bằng tiếng Anh. Bao phủ: FR2.1.
- [x] **Step 6**: Test lớp 1 trong `packages/ui/test/icon-button.test.tsx`:
  - render tĩnh: có `aria-label` và `title` bằng `label`, không có chữ hiển thị khi chỉ icon (FR1.2, NFR1);
  - `showLabel` hiển thị chữ kèm icon (FR1.3);
  - truyền `aria-pressed`, `disabled`, `data-testid` xuống nút (NFR2);
  - mọi mục của `ACTION_ICONS` có icon và nhãn không rỗng (FR2.1).
  Chạy test của lớp này trước khi sang lớp 2.

### Lớp 2: Các bảng quản trị (`apps/web`)

- [x] **Step 7**: `accounts-view.tsx`: Lock, Unlock, Reset password sang `IconButton` (`lock`, `unlock`, `reset-password`), giữ `data-testid` `a1-lock-*`, `a1-unlock-*`, `a1-reset-*`; thêm `label` có tên người dùng nếu cần phân biệt. Bao phủ: FR3.1, FR2.1.
- [x] **Step 8**: `ingredients-view.tsx`: Edit và Delete sang `IconButton` (`edit`, `delete` với `variant="danger"`), giữ `m6-edit-*` và `m6-delete-*`. Bao phủ: FR3.1, FR2.2.
- [x] **Step 9**: `menu-admin-view.tsx`: Edit, Delete sang `IconButton`; bật/tắt Sold out và Hidden dùng `IconButton` với `aria-pressed`, icon và nhãn đổi theo trạng thái (`sold-out` hoặc `back-in-stock`, `hide` hoặc `show`); Move up/down của danh mục chuyển sang `IconButton` (`move-up`, `move-down`). Giữ mọi `data-testid` (`m4-soldout-*`, `m4-hidden-*`, `m4-edit-*`, `m4-delete-*`). Bao phủ: FR3.1, FR3.2, FR3.3, FR2.2.
- [x] **Step 10**: `tables-admin-view.tsx`: Edit và Delete sang `IconButton`, giữ `m7-edit-*` và `m7-delete-*`. Bao phủ: FR3.1, FR2.2.
- [x] **Step 11**: Cập nhật test của lớp 2 (`a1.test.tsx`, `m4.test.tsx`, `m6.test.tsx`, `m7.test.tsx`): khẳng định theo `aria-label` và `data-testid` thay vì chữ hiển thị (ví dụ `m4.test.tsx` dòng 85-88 với `Back in stock`, `Hidden`, `Sold out`); thêm 1 test cho mỗi bảng kiểm tra các nút hành động có `aria-label`, giữ `aria-pressed` ở M4. Chạy test lớp này trước khi sang lớp 3. Bao phủ: FR3.1, FR3.2, NFR1, NFR2.

### Lớp 3: Danh sách khác (`apps/web`)

- [x] **Step 12**: `orders-view.tsx`: nút Cancel (hành động cấp dòng khi trạng thái New) sang `IconButton` (`cancel`); Request cancel và Withdraw cancel request dùng `IconButton` với `showLabel` vì icon chưa đủ rõ nghĩa. Giữ `c4-cancel-*`, `c4-request-*`, `c4-withdraw-*`. Bao phủ: FR4.1, FR4.2.
- [x] **Step 13**: `waiter/SessionDetail.tsx`: Mark served (`serve`) và Cancel item (`cancel`) sang `IconButton` chỉ icon; Request cancel và Withdraw cancel request dùng `showLabel`. Giữ `w1-item-serve-*`, `w1-cancel-*`, `w1-request-*`, `w1-withdraw-*`. Bao phủ: FR4.1, FR4.2.
- [x] **Step 14**: Cập nhật test lớp 3 (`u4-ui.test.tsx`, `w1.test.tsx`) cho khớp (`Withdraw cancel request` vẫn hiển thị nhờ `showLabel`; `Mark served` kiểm tra bằng `aria-label`), thêm 1 test cho mỗi màn kiểm tra `aria-label` của nút hành động. Chạy test lớp này. Bao phủ: FR4.1, FR4.2, NFR1.

### Lớp 4: Cấu hình, rà soát và cổng kiểm tra

- [x] **Step 15**: Nút chính của form và hộp thoại (Add, Save, Cancel, Keep, Confirm) giữ nguyên chữ, không sửa. Xác nhận bằng rà soát và ghi vào `code-summary.md`. Bao phủ: FR5.1.
- [x] **Step 16**: Chạy cổng kiểm tra local theo team: Biome, `tsc --noEmit` và `bun test` đều xanh. Bao phủ: NFR4.
- [x] **Step 17**: Cấu hình test: không cần tệp cấu hình mới, `bun test` đã chạy được ở `packages/ui` và `apps/web`. Ghi vào `unit-test-instructions.md`.
- [ ] **Step 18**: Viết `code-summary.md` và `traceability.json`.

## Assumptions

- Không thêm bảng, cột hay thực thể dữ liệu nào, nên không có dòng `Adds:`.
- Cần chạy `bun install` ở Step 2 để thêm `lucide-react` vào `packages/ui`; việc này cập nhật `bun.lock` (tệp của người làm, thay đổi chỉ là một mục phụ thuộc).
- Chọn bộ icon ở Step 5 là gợi ý của trợ lý, có thể đổi sau mà không ảnh hưởng chức năng.
- Giả định FR2.2, FR3.3, FR5.1, NFR2, NFR3 của Requirements Analysis được xác nhận khi duyệt bước đó (người làm đã Approve). NFR3 yêu cầu tối thiểu 36px; nút icon dùng `size="icon"` hiện có của dự án (44px) nên thoả yêu cầu.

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
