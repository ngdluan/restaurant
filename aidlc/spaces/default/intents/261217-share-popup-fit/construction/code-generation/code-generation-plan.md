# Code Generation Plan — share-popup-fit

## Summary

- Builds: popup chia sẻ phiên vừa vùng nhìn thấy trên điện thoại, cuộn được, luôn có nút đóng và bấm nền để đóng
- Touches: `packages/ui/src/field.tsx` (Dialog dùng chung), `apps/web/src/components/guest-header.tsx`, `apps/web/src/components/waiter/InviteQrDialog.tsx`, `packages/ui/test/field.test.tsx`, `apps/web/test/guest-header.test.tsx`
- Tests: 5 test đơn vị mới trong hai file test hiện có, giữ nguyên bộ test hiện có

## Context

Zero-Unit (express). Nguồn: `inception/requirements-analysis/requirements.md` (FR1–FR3, NFR1–NFR3), `inception/reverse-engineering/developer-scan.md` và kho mã `aidlc/spaces/default/codekb/poc-claude/`. Không đổi server, contracts, DB, không thêm thư viện. Chuỗi giao diện bằng tiếng Anh. Tailwind 4.3.5, React 19.3.1.

Blast radius: trung bình. `Dialog` dùng chung có khoảng 14 chỗ gọi (InviteQrDialog, ConfirmCheckoutDialog, cart-view, orders-view, OrderingForBar, SessionDetail, SoldOutDialog, DecisionDialog, menu-admin-view, session-expired-dialog). Phải giữ nguyên: `data-testid` hiện có, `id="dialog-title"`, `aria-labelledby`, Escape gọi `onDismiss`, các lớp `fixed` và `inset-0`. `Dialog` KHÔNG được dùng hook, vì `packages/ui/test/field.test.tsx` gọi nó như hàm ngoài React.

## Steps (test-after)

- [x] Step 1: Xác nhận bộ chạy test và ghi lệnh trong `unit-test-instructions.md`. Lệnh: `bun test packages/ui/test/field.test.tsx apps/web/test/guest-header.test.tsx`. Dùng `bun test` có sẵn, không thêm cấu hình.
- [x] Step 2: Frontend, sửa `Dialog` trong `packages/ui/src/field.tsx` (FR1.1, FR1.2, FR2.1, FR2.3, NFR1).
  - Chiều cao tối đa: giữ `max-h-[90vh]` làm phương án dự phòng và thêm `supports-[height:100dvh]:max-h-[calc(100dvh-2rem)]`, chừa lề trên và dưới.
  - Nội dung cuộn được: giữ `overflow-y-auto` trên phần tử `dialog`, thêm `overscroll-contain`.
  - Hàng tiêu đề dính trên cùng (`sticky`, bù padding của hộp thoại, nền `bg-card`) chứa `<h2 id="dialog-title">` và, khi có `onDismiss`, một nút đóng "×" (`type="button"`, `aria-label="Close"`, `data-testid="dialog-close"`, cao tối thiểu 40 px) gọi `onDismiss`. Không có `onDismiss` thì không có nút (giữ nguyên hộp thoại hết phiên).
  - Không dùng hook; giữ `fixed inset-0 m-auto`, `aria-labelledby`, `tabIndex`, `autoFocus` và Escape.
- [x] Step 3: Frontend, viết và chạy test cho Step 2 trong `packages/ui/test/field.test.tsx` (FR1.1, FR1.2, FR2.1, FR2.3, NFR1):
  - [x] Test A (FR1.1, FR1.2): lớp của `dialog` chứa `supports-[height:100dvh]:max-h-[calc(100dvh-2rem)]`, `max-h-[90vh]` và `overflow-y-auto`.
  - [x] Test B (FR2.1): có `onDismiss` thì có nút `data-testid="dialog-close"` với `aria-label="Close"` và bấm gọi `onDismiss`; không có `onDismiss` thì không có nút.
  - [x] Test C (NFR1): `id="dialog-title"` vẫn có và nằm trong hàng tiêu đề; test Escape và `fixed`/`inset-0` hiện có vẫn pass.
- [x] Step 4: Frontend, đưa popup ra khỏi header (FR3.1, FR3.2). Trong `guest-header.tsx`, `GuestHeader` trả về fragment: `<header>` rồi `InviteQrDialog` (khi `inviteOpen`) là anh em của `header`, không nằm trong nó. Trạng thái `menuOpen`/`inviteOpen` và menu giữ nguyên; không có `sessionId` thì vẫn render như cũ.
- [x] Step 5: Frontend, bấm nền tối để đóng (FR2.2). Trong `InviteQrDialog.tsx`: gắn `ref` cho `Dialog` (React 19 nhận `ref` như prop), thêm `useEffect` lắng nghe `pointerdown` trên `document` gọi `onClose` khi chạm ngoài phần tử `dialog`; gỡ listener khi đóng. Nút Close ở đáy và `w1-invite-*` testid giữ nguyên.
- [x] Step 6: Frontend, viết và chạy test cho Step 4–5 trong `apps/web/test/guest-header.test.tsx`:
  - [x] Test D (FR3.1): nguồn `guest-header.tsx` đặt `<InviteQrDialog` sau thẻ đóng `</header>` (đọc file, như test đã làm cho `/c7`).
  - [x] Test E (FR3.2, NFR1): không truyền `sessionId` thì vẫn render `span` `guest-label`; có `sessionId` thì vẫn là nút `guest-label` và chưa có `w1-invite-dialog` khi menu đóng.
  - FR2.2 (bấm nền): kiểm trong test Step 6 bằng cách xác nhận `InviteQrDialog.tsx` đăng ký `pointerdown` trên `document` (đọc nguồn); hành vi thật cần xem trên điện thoại.
- [x] Step 7: Chạy lại test của các màn khác dùng `Dialog` (NFR1, NFR3): `bun test apps/web/test packages/ui/test`, rồi `bun run lint` và `bun run typecheck`.
- [ ] Step 8: Tài liệu và truy vết: JSDoc tham chiếu FR, viết `code-summary.md` và `traceability.json`.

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
