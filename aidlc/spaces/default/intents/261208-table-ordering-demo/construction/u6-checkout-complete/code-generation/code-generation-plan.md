# Kế hoạch Code Generation — U6 `u6-checkout-complete`

## Summary

- Builds: hoàn thiện checkout cho Staff: màn M3 hai bước (xem hóa đơn, chọn xử lý món chưa phục vụ: Take away / Cancel), `applyCheckoutDecisions` (C14), `unservedItemIds` trong preview, kiểm `expectedTotal`, rollback toàn bộ khi lỗi (`CHECKOUT_FAILED`), và test chứng minh sau checkout 100% lần đặt món của phiên bị từ chối, đua checkout/đặt món không lọt đơn
- Touches: `packages/{contracts,core}/` (checkout, kitchen-workflow, wiring), `apps/server/src/api/{routes,pipeline}.ts`, `apps/web/src/{lib/checkout.ts,routes/_staff.m3.$sessionId.tsx,components/checkout/}`, `scripts/{demo,load-demo}.ts`
- Tests: khoảng 50 test `bun test` (quyết định, rollback bằng điểm chèn lỗi, ma trận mọi route sau checkout, chạy đua, e2e ca làm việc, giao diện M3); chạy lại toàn bộ test U1–U8

## Assumptions

- Không thêm bảng, cột, migration, sự kiện SSE hay mã lỗi; chỉ đổi câu của `CHECKOUT_WAIT`.
- `expectedTotal` và `decisions` là tùy chọn trong thân yêu cầu (tương thích test U1); M3 luôn gửi cả hai. "Keep session open" chỉ xử lý ở giao diện.
- Yêu cầu hủy đang chờ được đóng bằng `superseded` trước khi hủy món; Cancel của checkout không hoàn kho/tiền.
- `Checkout.hooks.afterStep` và `hooks.onFailed` chỉ là điểm chèn lỗi cho test, mặc định không làm gì; `opLog` thêm khóa tùy chọn `counts`.

## Đầu vào

Tệp Functional Design (BR38–BR44), NFR Requirements, NFR Design, Infrastructure Design của U6; `contract-summary.md` (C6, C14), `requirements.md`, `stories.md`; mã `packages/core/src/{checkout,kitchen-workflow,table-sessions,ordering}/index.ts`, `apps/server/src/api/{routes,pipeline}.ts`, `apps/web/src/routes/_staff.m3*`.

## Phương pháp kiểm thử

Test-after theo lớp (team.md), Standard, không sàn phủ, `bun test` theo `unit-test-instructions.md`; cổng `bun run verify`; dữ liệu thử, SQLite tạm.

## Các bước

- [ ] **Step 1 — Contract.** `CheckoutChoice`, `CheckoutDecision`, `CheckoutBodySchema` (`additionalProperties: false`, `maxItems: 200`), `CheckoutPreviewSchema.unservedItemIds`, câu `CHECKOUT_WAIT`. Test: `packages/contracts/test/u6-contracts.test.ts`. Truy vết: NFR6.52, NFR6.53, NFR12.2.
- [ ] **Step 2 — `KitchenWorkflow.applyCheckoutDecisions` (C14).** Đóng yêu cầu hủy `superseded`, Take away, Cancel, lô `toView`; nối dây vào `Checkout` ở `packages/core/src/index.ts`. Test: `packages/core/test/checkout-decisions-kitchen.test.ts`. Truy vết: BR38–BR41, NFR2.45, NFR2.46, NFR4.22, NFR6.51.
- [ ] **Step 3 — `Checkout`.** `preview` thêm `unservedItemIds`/`canConfirm`; `confirm` kiểm quyết định, fingerprint + `expectedTotal`, `wait`, `try/catch` thành `CHECKOUT_FAILED`, ghi `itemDecisions`, `hooks.afterStep`/`onFailed`; chỉ commit khi mọi bước xong. Test: `packages/core/test/checkout-decisions.test.ts`, `checkout-rollback.test.ts`. Truy vết: BR42–BR44, NFR4.22–NFR4.26, NFR6.52, NFR6.53.
- [ ] **Step 4 — Route và quan sát.** Route checkout đọc thân mới, `opLog.counts` cho `checkout.confirmed`, gán `onFailed`. Test: `apps/server/test/checkout-routes.test.ts`, `after-checkout-matrix.test.ts` (gọi MỌI route ghi/đọc của khách sau checkout, 100% bị từ chối), `checkout-race.test.ts`. Truy vết: NFR5.8, NFR5.9, NFR14.35–NFR14.39, NFR2.44.
- [ ] **Step 5 — Giao diện M3.** `lib/checkout.ts` (`useCheckout`, `checkoutTotal`, `reconcileChoices`, `buildBody`), `CheckoutScreen` hai bước tự cập nhật qua `useRealtime`, `CheckoutItemsTable`, `UnservedChoices`, `ChoiceGroup` (không chọn sẵn, Confirm bị vô hiệu tới khi đủ lựa chọn), `TotalBar`, `ConfirmCheckoutDialog`, `CheckoutDone`. Test: `apps/web/test/m3.test.tsx`, `no-raw-html.test.ts`. Truy vết: NFR9.8, NFR10.8, NFR11.8, NFR13.8, NFR2.48, NFR3.9.
- [ ] **Step 6 — Mẫu, e2e, tài liệu.** `scripts/{demo,load-demo}.ts`; test e2e ca làm việc `apps/server/test/e2e/shift.test.ts` (đăng nhập → mở phiên → đặt → bếp → checkout → bị từ chối); chạy `bun run verify` và toàn bộ test; viết `code-summary.md`, `source-manifest.json`, `traceability.json`. Truy vết: NFR8.25–NFR8.27, NFR15.4, NFR1.2.
- [x] **Step 7 — Sửa sau Build and Test (loop-back 1).** (a) Thêm `logger.info("session.closed", {sessionId, reason: "checkout", listeners})` sau commit ở đường checkout (`apps/server/src/api/routes.ts` hoặc `apps/server/src/realtime/index.ts`), chỉ thêm log, không đổi hành vi, kèm một test bắt dòng log (không ghi dữ liệu khách). Truy vết: NFR14.37. (b) Bổ sung AC6.2.1–AC6.2.4, FR5.7, FR8.3, FR8.6, FR8.7 vào `upstream_ids` của U6 trong `traceability.json`, thêm test gọi tên AC6.2.3. (c) Sửa `target` của dòng NFR14.7 trong `../../u2-staff-shop-floor/code-generation/traceability.json` sang `packages/db/src/ensure-name-keys.ts` (chỉ một dòng tài liệu truy vết). (d) Chạy `bun run verify` xanh, cập nhật `code-summary.md` và `source-manifest.json`. Không thay đổi schema, SSE hay mã lỗi.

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
