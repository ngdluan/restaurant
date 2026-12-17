# Code Generation Plan — guest-table-menu

## Summary

- Builds: menu ở tên bàn trên thanh trên của khách, mở popup chia sẻ phiên (QR, link, mã ngắn)
- Touches: `apps/web/src/components/guest-header.tsx`, `apps/web/src/routes/_guest.tsx`, xoá `apps/web/src/routes/_guest.c7.tsx` và cập nhật `routeTree.gen.ts`, `apps/web/test/guest-header.test.tsx`
- Tests: 4 test đơn vị mới (cùng file test hiện có), giữ nguyên bộ test hiện có

## Context

Zero-Unit (express). Nguồn: `inception/requirements-analysis/requirements.md` (FR1–FR3, NFR1–NFR4) và kho mã `aidlc/spaces/default/codekb/poc-claude/`. Không đổi server, contracts, DB. Mọi chuỗi giao diện bằng tiếng Anh theo quy ước nhóm.

Blast radius: thấp. `GuestHeader` chỉ được `_guest.tsx` và `guest-header.test.tsx` dùng. `_guest.c7.tsx` không có liên kết nào trỏ tới trong `src/` ngoài `routeTree.gen.ts`. `InviteView` và `join-store` giữ nguyên vì `InviteQrDialog`, màn Home và Staff còn dùng.

## Steps (test-after: mỗi lớp cài đặt xong rồi viết và chạy test của lớp đó)

- [x] Step 1: Xác nhận bộ chạy test và ghi lệnh trong `unit-test-instructions.md`. Lệnh: `bun test apps/web/test/guest-header.test.tsx`. Đã dùng được sẵn, không cần cấu hình thêm. (Test configuration: dùng cấu hình `bun test` hiện có của repo, không thêm file mới.)
- [x] Step 2: Frontend, cài đặt `GuestHeader` (FR1.1, FR1.2, FR1.3, FR2.1, NFR2, NFR3).
  - Thêm prop tuỳ chọn `sessionId?: string`.
  - Không có `sessionId`: render như cũ (`span` có `data-testid="guest-label"`), để test hiện có và render tĩnh không cần router hay context vẫn chạy.
  - Có `sessionId`: tên bàn là một `button` (`data-testid="guest-label"`, `aria-haspopup="menu"`, nhãn có ▾, cao tối thiểu 40 px) bọc trong `Popover`. `PopoverContent` (căn phải, rộng vừa màn 360 px) chứa một mục `button` "Share this session" (`data-testid="guest-menu-share"`, `role="menuitem"`).
  - Chọn mục: đóng menu rồi mở `InviteQrDialog` (`sessionId`, `label=tableLabel`). Dialog render ngoài DOM của `Popover` (anh em trong fragment) để mousedown trong dialog không bị coi là bấm ra ngoài menu.
  - Dùng lại `InviteQrDialog` từ `components/waiter/` như hiện có, không đổi `data-testid` `w1-invite-*`.
- [x] Step 3: Frontend, nối vào layout (FR2.1). `_guest.tsx`: truyền `sessionId={info.sessionId}` cho `GuestHeader`.
- [x] Step 4: Frontend, dọn trang cũ (FR3.1). Xoá `apps/web/src/routes/_guest.c7.tsx`; gỡ import, khai báo route và mọi tham chiếu `GuestC7Route` / `/_guest/c7` / `/c7` trong `apps/web/src/routeTree.gen.ts` bằng tay cho khớp với file được sinh ra. Giữ `InviteView`, `join-store`.
- [x] Step 5: Frontend, viết và chạy test cho Step 2–4 trong `apps/web/test/guest-header.test.tsx` (FR1.1–FR1.3, FR2.1, NFR2):
  - [x] Test A (NFR2, hành vi cũ): không truyền `sessionId` thì vẫn là `span` `guest-label` và không có `button`.
  - [x] Test B (FR1.1, FR1.3): có `sessionId` thì `guest-label` là `button` có ▾ và `aria-haspopup`; menu đóng nên chưa có mục chia sẻ trong markup.
  - [x] Test C (FR1.2, FR1.3, FR2.1): `GuestHeaderMenu` (phần menu, tách ra để render ở trạng thái mở) chứa đúng một mục `guest-menu-share`.
  - [x] Test D (FR3.1): file `routes/_guest.c7.tsx` không còn và `routeTree.gen.ts` không chứa `/_guest/c7`.
  - FR2.2 (popup hiện QR, link, mã ngắn) và FR2.4 (lỗi) đã được phủ bởi test hiện có của `InviteQrDialog` (`w1.test.tsx`) và `InviteView` (`home-invite.test.tsx`, `u4-ui.test.tsx`); không viết lại.
- [x] Step 6: Chạy lệnh kiểm tra cục bộ: `bun run lint`, `bun run typecheck`, `bun test` toàn bộ phải xanh (NFR4). Đây là việc của Build and Test; Step này chỉ chạy test của Step 5 và `tsc` cho `apps/web`.
- [ ] Step 7: Tài liệu và truy vết: viết `code-summary.md`, `traceability.json` và ghi chú trong code (JSDoc tham chiếu FR).

## Assumptions

None. Plan không thêm đối tượng, bảng hay cột dữ liệu nào.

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
