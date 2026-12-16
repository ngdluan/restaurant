# Code Generation Plan: customer-ui-polish

## Summary

- Builds: header tên quán + logo, thẻ giỏ hàng gọn (nút +/−, note ẩn, giá nổi bật, icon thùng rác), Dialog cố định theo màn hình, thẻ món đã đặt hiện đại
- Touches: `apps/web/src/routes/_guest.tsx`, `routes/__root.tsx`, `components/cart-view.tsx`, `components/orders-view.tsx`, `packages/ui/src/field.tsx`, `packages/ui/src/theme.css`, test liên quan
- Tests: khoảng 8 test markup tĩnh (một test cho mỗi nhóm yêu cầu, cộng cập nhật test cũ)

## Context

Zero-Unit (express): một lần lặp. Mã ứng dụng ở gốc workspace. Brownfield: sửa tại chỗ. Test-after theo từng lớp (team.md): cài đặt lớp xong thì viết và chạy test của lớp đó. Giữ nguyên mọi `data-testid` hiện có (NFR3). Chuỗi UI tiếng Anh.

## Steps

- [ ] Step 1 (FR3.1-FR3.3, NFR2): `packages/ui/src/field.tsx` `Dialog`: lớp `fixed inset-0 z-50 m-auto h-fit max-h-[90vh] overflow-auto` + bóng lan `shadow-[0_0_0_100vmax_rgb(0_0_0/0.45)]` làm nền mờ (không cần `showModal`, giữ tương thích `<dialog open>` và `SessionExpiredDialog` đang dùng `showModal`); thêm prop tùy chọn `onDismiss` gắn vào phím Escape (`onKeyDown`), `tabIndex={-1}` và `autoFocus` để Escape hoạt động. Không dùng hook (test `field.test.tsx` gọi hàm trực tiếp).
- [ ] Step 2 (FR3.1): `packages/ui/src/theme.css`: thêm `body:has(dialog[open]) { overflow: hidden; }` để khoá cuộn trang khi có hộp thoại.
- [ ] Step 3 (FR3.2, FR3.3): `cart-view.tsx` và `orders-view.tsx`: truyền `onDismiss` cho các Dialog (`onCloseConfirm`, `onCloseRemove`, `onCloseDialog`).
- [ ] Step 4: Test lớp UI (Dialog): cập nhật `packages/ui/test/field.test.tsx`: Dialog có lớp `fixed`, `inset-0`, và `onDismiss` được gọi khi Escape.
- [ ] Step 5 (FR1.1-FR1.4): `routes/_guest.tsx`: dùng `useShop()` và `ShopMark` + tên quán (`data-testid="guest-shop-name"`) thay "Table Ordering"; nhãn bàn `guest-label` giữ bên phải. `routes/__root.tsx`: `<title>` đặt theo tên quán khi đã tải bằng `useEffect` trong `ShopProvider`/layout khách (không đổi `head()` tĩnh nếu tránh được; nếu không được, bỏ FR1.4 và ghi vào code-summary).
- [ ] Step 6: Test header: thêm vào `apps/web/test/u4-ui.test.tsx` (hoặc file test mới `guest-layout.test.tsx`) kiểm `GuestHeader` hiện tên quán, logo hoặc chữ cái đầu, nhãn bàn, không còn "Table Ordering". Tách header thành component `GuestHeader` export để test được bằng markup tĩnh.
- [ ] Step 7 (FR2.1-FR2.6): `cart-view.tsx`: tách `CartLineCard` (có `useState` cho ô note). Bố cục: hàng 1 tên món (cho phép xuống dòng) + icon thùng rác (`IconButton`, `ACTION_ICONS.delete.icon`, label `Remove {dishName}`, `data-testid` `c3-remove-*`); hàng 2 "Added by" + note; hàng 3 bộ chỉnh số lượng (nút `size="icon"` bo tròn, khoảng cách `gap-3`, số lượng `min-w-8`) bên trái và giá `whitespace-nowrap text-lg font-bold text-primary tabular-nums` bên phải. Ô note ẩn: nút ghost nhỏ "Add note" (`c3-add-note-*`) hiện ô nhập `c3-note-*` (autoFocus, lưu khi blur như cũ); dòng đã có note hiện chữ + nút ghost "Edit" (`c3-edit-note-*`).
- [ ] Step 8: Test giỏ: cập nhật `u4-ui.test.tsx` cho nút Remove (nay là icon với `aria-label` "Remove {dishName}"), thêm test: ô note ẩn mặc định và có nút "Add note"; dòng có note hiện chữ và "Edit"; giá có `whitespace-nowrap`; nút +/− có vùng chạm `w-11`.
- [ ] Step 9 (FR4.1-FR4.4): `orders-view.tsx`: Card `relative`, bo góc `rounded-2xl`, bóng nhẹ, khối nội dung chừa `pr-10` khi có nút hủy; nút hủy "x" của món New là `IconButton` nhỏ `absolute right-2 top-2` (kích thước hiển thị `h-7 w-7`, vùng chạm mở rộng 44 px bằng lớp `before:absolute before:-inset-2`), giữ `aria-label` và `data-testid="c4-cancel-*"`; giá `whitespace-nowrap text-lg font-bold text-primary`; tên món/số lượng nổi bật, ghi chú và huy hiệu trạng thái xếp dưới.
- [ ] Step 10: Test thẻ đơn: cập nhật `u4-ui.test.tsx` (nút hủy có lớp `absolute`, có `aria-label`, món Cooking không có nút "x" nhưng có "Request cancel", giá `whitespace-nowrap`).
- [ ] Step 11 (NFR6): chạy `bun run verify` (Biome + `tsc --noEmit` + `bun test`) cho đến khi xanh; chạy duyệt bằng mắt nếu server dev chạy được (ghi vào code-summary nếu không chạy được).
- [ ] Step 12: Viết `code-summary.md` và `traceability.json`.

## Assumptions

- `<title>` theo tên quán (FR1.4) chỉ làm nếu không phải đổi cơ chế `head()` của TanStack; nếu không thì bỏ và ghi lại.
- Không thêm phần tử dữ liệu nào (không đổi schema, API, bảng, cột).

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
