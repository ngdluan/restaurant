# Kế hoạch Code Generation — U5 `u5-kitchen-waiter`

## Summary

- Builds: bếp quyết định yêu cầu hủy (Approve/Reject, `decideCancel`), lùi trạng thái và Remake món, màn bếp K1 đầy đủ (kéo thả, "All →", chỉ đọc cho Manager/SuperAdmin) và màn phục vụ W1 đầy đủ (Ready to serve, danh sách phiên, hủy/yêu cầu hủy, mã mời, Sold out, đặt hộ khách)
- Touches: `packages/{contracts,core}/`, `apps/server/src/api/{routes,rate-limit}.ts`, `apps/web/src/{routes,components/kitchen,components/waiter}`, `apps/web/package.json` (+ `bun.lock`), `scripts/{demo,load-demo}.ts`
- Tests: khoảng 60 test `bun test`: unit lõi (`decideCancel`, `revert`, `remake`, `board`), integration HTTP (ba route mới, quyền từng vai trò, tranh chấp Approve/rút), trần tốc độ riêng, giao diện K1/W1; chạy lại toàn bộ test U1–U4

## Assumptions

- Dependency web mới `@dnd-kit/core` (NFR7.7, NFR11.5) cho kéo thả K1; cài ở Step 5 bằng `bun add`. API cảm biến (PointerSensor, TouchSensor, KeyboardSensor) được kiểm lại theo tài liệu khi cài.
- U5 không thêm bảng, cột, migration, mã lỗi hay sự kiện SSE (xem `nfr-design/logical-components.md`).

## Đầu vào

- `functional-spec.md`, `rules.md` (BR23–BR26), `entities.md`, `frontend-components.md`, các tệp NFR Requirements, NFR Design, Infrastructure Design của U5 và phần "U5 nhận gì từ U4";
- `contract-summary.md`, `unit-of-work.md`, `requirements.md`, `stories.md`;
- mã: `packages/core/src/kitchen-workflow/index.ts`, `apps/server/src/api/{routes,rate-limit}.ts`, `apps/web/src/routes/{_staff.k1,_staff.w1}.tsx`, `apps/web/src/realtime/merge.ts`.

## Phương pháp kiểm thử

- **Testing Contract:** test-after (team.md): cài đặt từng lớp rồi viết và chạy test của lớp đó. `bun test` đã có; lệnh theo đường dẫn ở `unit-test-instructions.md`.
- **Test Strategy:** Standard. **Mức phủ:** không đặt sàn. **Cổng:** `bun run verify` xanh sau bước sửa mã U1–U4.
- **Dữ liệu:** SQLite tạm, dữ liệu thử.

## Hợp đồng

- [x] **Step 1 — `packages/contracts`.** Thêm `CancelDecisionBody { decision: approve|reject, version }`, thân revert/remake, `BODY_LIMITS` 8 KB cho ba route mới, `X_ROLES` (revert/remake: Kitchen, Waiter, theo BR23; decision: Kitchen), cập nhật `contract-summary.md`. Test: `packages/contracts/test/u5-contracts.test.ts`. Truy vết: BR23, BR24, NFR6.31.

## Lõi

- [x] **Step 2 — KitchenWorkflow.** `decideCancel` (Approve → Cancelled, Reject; bỏ qua version khi còn Cooking/Ready; yêu cầu đã đóng → `CANCEL_REQUEST_CLOSED`; dùng `closeCancelRequest`), `revert` và `remake` (BR23, đóng yêu cầu chờ bằng `expired` khi lùi Cooking → New, `remakeCount`), hook `to = New` trong `transition`, `board()` thêm nhánh Take away. Test: `packages/core/test/kitchen-decide.test.ts`, `kitchen-revert-remake.test.ts`, `kitchen-board-takeaway.test.ts` (quyền từng vai trò, tranh chấp, sự kiện sau commit). Truy vết: AC4.1.x, AC4.2.x, NFR4.12, NFR4.13, NFR4.15, NFR6.29, NFR6.30.

## ApiLayer

- [x] **Step 3 — Route và trần tốc độ.** `POST /items/{id}/revert`, `POST /items/{id}/remake`, `POST /cancel-requests/{id}/decision` kèm `Idempotency-Key`, log `admin.action`/thao tác (NFR14.22); khóa `item-status` 240 lệnh/tài khoản/phút cho nhóm chuyển trạng thái (NFR6.32). Test: `apps/server/test/kitchen-routes.test.ts`, `kitchen-rate-limit.test.ts`, `kitchen-sse.test.ts`. Truy vết: NFR2.22, NFR6.32, NFR14.22, NFR3.5.

## Giao diện

- [x] **Step 4 — Dữ liệu bàn bếp.** Hiển thị `placedByLabel`, đảm bảo `board()`/kênh `kitchen` trả đủ trường cho K1 và W1; reuse `mergeItem`/`regroup`. Test: `apps/web/test/u5-merge.test.ts`.
- [x] **Step 5 — K1.** Cài `@dnd-kit/core`; tách `components/kitchen/{KitchenBoard,TicketCard,ItemRow,ItemMenu,DecisionDialog}`; kéo thả có bàn phím và nút thay thế, "All →" (vòng lặp từng món), vòng sáng đơn mới có `aria-live`, chỉ đọc cho Manager/SuperAdmin, lỗi tại chỗ, `data-testid`. Test: `apps/web/test/k1.test.tsx`.
- [x] **Step 6 — W1 và đặt hộ.** `components/waiter/{ServiceScreen,ReadyList,SessionList,SessionDetail,InviteQrDialog,SoldOutDialog}`, thanh `OrderingForBar` trên C1/C3 chế độ nhân viên; Cancel item/Request cancel/Withdraw/Mark served/Back/Remake theo vai trò; chữ qua JSX. Test: `apps/web/test/w1.test.tsx`, `ordering-for.test.tsx`, `no-raw-html.test.ts` chạy lại. Truy vết: AC5.1.x–AC5.3.x, NFR9.5, NFR10.5, NFR11.5, NFR13.5.

## Hoàn tất

- [x] **Step 7 — Seed, đo, tài liệu.** Mở rộng dữ liệu mẫu (`scripts/{demo,load-demo}.ts`, NFR8.15), test hiệu năng `apps/server/test/u5-perf.test.ts` (NFR2.22–2.28), cập nhật test U1–U4 bị ảnh hưởng, chạy `bun run verify` và toàn bộ test, viết `code-summary.md`, `source-manifest.json`, `traceability.json`.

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
