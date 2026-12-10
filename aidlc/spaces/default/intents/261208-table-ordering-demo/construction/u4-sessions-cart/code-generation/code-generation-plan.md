# Kế hoạch Code Generation — U4 `u4-sessions-cart`

## Summary

- Builds: giỏ chung hoàn chỉnh (thêm không gộp dòng, sửa, xóa, gửi đơn có so `cartVersion`), yêu cầu hủy món Cooking/Ready có ghi chú và rút lại, tranh chấp mã mời và nhận lại thiết bị, trần tốc độ ghi, và các màn khách C1w, tìm món, C3, C4, C6, C7 cùng huy hiệu "Cancel requested" ở M1
- Adds: cột `cancel_request.note` và giá trị `withdrawn` của `decision` (một migration Drizzle `0003_u4_sessions_cart`); bộ đếm tốc độ trong bộ nhớ `apps/server/src/api/rate-limit.ts`; mã lỗi `CANCEL_ALREADY_REQUESTED`, `CANCEL_REQUEST_CLOSED`, `CART_CHANGED` nếu chưa có; route `DELETE /sessions/{id}/cart/lines/{lineId}` và `POST /cancel-requests/{id}/withdraw`; không thêm biến môi trường; 1 data-model element mới (`note`), xem Assumptions
- Touches: `packages/{contracts,db,core}/`, `apps/server/src/api/`, `apps/web/src/{routes,realtime,components}`, `scripts/{demo,seed}`; test U1 về gộp dòng và PATCH luôn tăng version đổi theo BR20.8 và BR20.1
- Tests: khoảng 70 test `bun test`: unit lõi (giỏ, hủy, join, tốc độ), integration qua HTTP (gửi đơn lệch phiên bản, hủy đồng thời, tranh chấp mã, sau checkout 100% bị từ chối, replay), SSE nối lại không mất không nhân đôi, giao diện (C3, C4, C7, C1w, `mergeItem`); chạy lại toàn bộ test U1–U3

## Assumptions

- `cancel_request.note TEXT NULL` (BR21.7, Q2): ghi chú hủy ≤ 200 ký tự; thêm ở Step 2.
- Ghi chú sửa so với NFR Design: bảng `cancel_request` và chỉ mục `cancel_request_one_pending` đã có từ U1, nên migration U4 chỉ thêm cột `note` và giá trị `withdrawn` (theo `entities.md`, "Migration của U4"); các câu "bảng mới" trong `reliability-design.md` mục 6 và `infrastructure-specification.md` được hiểu theo đó.

## Đầu vào

- `functional-spec.md`, `rules.md` (BR19–BR22), `entities.md`, `frontend-components.md` của Functional Design U4;
- sáu tệp NFR Requirements, sáu tệp NFR Design, ba tệp Infrastructure Design của U4;
- `contract-summary.md`, `unit-of-work.md`, `requirements.md`, `stories.md`;
- mã của U1–U3 U4 sửa: `packages/core/src/{shared-cart,ordering,table-sessions,kitchen-workflow}/index.ts`, `packages/db/src/schema/kitchen-workflow.ts`, `apps/server/src/api/{pipeline,routes,idempotency,limited-body}.ts`, `packages/contracts/src/*`, `apps/web/src/routes/{_guest.c1,_guest.c3,_guest.c4,c6,join.$code,_staff.m1}.tsx`, `apps/web/src/realtime/merge.ts`.

## Phương pháp kiểm thử

- **Testing Contract:** test-after (team.md). Với mỗi lớp, viết cài đặt rồi viết và chạy test của lớp đó trước khi sang lớp sau. `bun test` đã có từ U1; lệnh theo đường dẫn ở `unit-test-instructions.md`.
- **Test Strategy:** Standard (5–8 test mỗi khối cộng integration ở ranh giới chính). **Mức phủ:** không đặt sàn (team.md).
- **Cổng kiểm tra:** `bun run verify` xanh sau mỗi bước sửa mã U1–U3.
- **Dữ liệu:** test dùng cơ sở dữ liệu tạm và dữ liệu thử; không đụng `data/app.db`.

## Nền: contract, schema, migration

- [x] **Step 1 — `packages/contracts`.** Mã lỗi `CANCEL_ALREADY_REQUESTED` (409), `CANCEL_REQUEST_CLOSED` (409), `CART_CHANGED`/`DISH_UNAVAILABLE`/`CART_LINE_REMOVED` nếu thiếu; `BODY_LIMITS` 8 KB cho `POST/PATCH /cart/lines`, `POST /orders`, `POST /cancel-requests`, `POST /cancel-requests/{id}/withdraw`; `X_ROLES` cho route rút (SA, M, W, G); schema `ItemCommand.note?`, `OrderItemView.{cancelRequest,lastCancelDecision,cancelRevision}`, `PendingCancelInfo`, `deviceLabel` ở kết quả join, `pendingCancelRequests` ở `GET /tables`; cập nhật `contract-summary.md`. Test: `packages/contracts/test/u4-contracts.test.ts`. Truy vết: BR21.1–BR21.8, NFR6.25.
- [x] **Step 2 — Schema và migration (`packages/db`).** `note` và `withdrawn` ở `schema/kitchen-workflow.ts`; migration `0003_u4_sessions_cart` (`ALTER TABLE cancel_request ADD COLUMN note`) do drizzle-kit sinh; chạy hai lần không lỗi; sao lưu qua `db:migrate`. Test: `packages/db/test/migration-0003.test.ts`. Truy vết: BR21.7, NFR14.17, NFR14.2.

## Lõi: giỏ, hủy, join

- [x] **Step 3 — SharedCart.** `addLine` bỏ gộp dòng (BR20.8), ghi `addedBy`; `updateLine` không tăng version khi không đổi (BR20.1); `removeLine` + `CART_LINE_REMOVED` (BR20.4, BR20.5); `getCart` trả `addedBy` với nhãn "Guest N"/vai trò chung (BR20.7); cô lập theo phiên (BR20.11). Test: `packages/core/test/shared-cart-u4.test.ts`. Truy vết: AC3.2.1–AC3.2.4, NFR4.9.
- [x] **Step 4 — Ordering.** `submit` nhận `cartVersion`, kiểm theo thứ tự BR20.3 (idempotency, phiên mở, `CART_CHANGED`, giỏ không rỗng, `DISH_UNAVAILABLE` liệt kê mọi món); `getSellable` thông điệp nhiều món (BR20.10). Test: `packages/core/test/ordering-u4.test.ts` (hai lần gửi đồng thời chỉ một đơn). Truy vết: AC3.3.1–AC3.3.5, NFR4.9.
- [x] **Step 5 — KitchenWorkflow.** `requestCancel` có thân (BR21.1–BR21.7, ghi chú ≤ 200), `withdrawCancel` (BR21.8), `closeCancelRequest(tx, id, decision, actor)` cập nhật có điều kiện `decision IS NULL` và tăng `cancelRevision` (BR21.9), hook `closeCancelRequest("expired")` trong `transition` khi sang Served; `pendingCancelRequests` thật (BR21.10); sự kiện `cancel.requested`/`cancel.decided` sau commit; checkout đóng yêu cầu mở thành `closed` (BR22.6). Test: `packages/core/test/cancel-requests.test.ts` (trùng, đồng thời, rút hai lần, quyền từng vai trò, Kitchen không rút, phiên khác 404, sau checkout). Truy vết: AC3.4.4–AC3.4.6, NFR4.10, NFR5.4, NFR6.24.
- [x] **Step 6 — TableSessions (join).** Tranh chấp một thắng (BR19.3), nhận lại thiết bị cùng phiên không đụng mã (BR19.4), `GET /join` chỉ đọc (BR19.5), `deviceLabel` trong kết quả, `onReplay` theo BR19.8 (cookie khớp, phiên mở, chưa `leftAt`, cửa sổ 60 giây). Test: `packages/core/test/join-u4.test.ts`, `apps/server/test/join-race.test.ts`. Truy vết: AC2.2.4–AC2.2.6, AC2.3.1–AC2.3.3, NFR4.11, NFR6.23, NFR6.27.

## ApiLayer và route

- [x] **Step 7 — Trần tốc độ.** `apps/server/src/api/rate-limit.ts` (cửa sổ cố định, 120 ghi/phút theo thiết bị hoặc tài khoản, 10 mã mời/phút/thiết bị, dọn khóa cũ), nối ở `pipeline.ts` sau xác thực và trước `write`; `RATE_LIMITED` kèm `Retry-After`; log `rate_limited` tối đa một dòng mỗi khóa mỗi phút. Test: `apps/server/test/rate-limit.test.ts`. Truy vết: NFR6.26, NFR14.20.
- [x] **Step 8 — Route.** Cài đặt `DELETE .../cart/lines/{lineId}`, gửi đơn có `cartVersion`, `POST /items/{id}/cancel-requests` (có `note`), `POST /cancel-requests/{id}/withdraw`; `GET /tables` trả `pendingCancelRequests`; log thao tác theo NFR14.18, lỗi theo NFR14.19; `x-roles` và `BODY_LIMITS`. Test: `apps/server/test/cart-routes.test.ts`, `cancel-routes.test.ts`, `u4-sse.test.ts` (nối lại không mất không nhân đôi), `u4-after-checkout.test.ts` (100% ghi bị từ chối). Truy vết: NFR2.16–NFR2.19, NFR6.23–NFR6.25, NFR14.18, NFR14.19, NFR3.4.

## Giao diện

- [x] **Step 9 — `mergeItem` và realtime.** Một hàm `mergeItem` so cặp (version, cancelRevision) ở `apps/web/src/realtime/merge.ts`, dùng ở `reduceSession`, `regroup`, `details.item` của lỗi, nạp History (BR22.7). Test: `apps/web/test/merge.test.ts`. Truy vết: NFR3.4.
- [x] **Step 10 — Màn khách.** C3 đầy đủ (hộp xác nhận "Send N items to the kitchen?" ghi `cartVersion`, xóa dòng, `addedBy`, tô món Sold out, "Cart changed, please review"), C4 đầy đủ ("Request cancel" có ghi chú, "Withdraw cancel request", nhãn "Cancel requested"), C7 mời (QR từ `joinUrl`, đếm ngược, "New code"), C6 ba lý do, `join.$code` chuyển C6 theo BR22.6, C1w từ 768 px và ô tìm lọc ở máy khách không phân biệt hoa thường và dấu (debounce 150 ms), `data-testid` cho phần tử tương tác; M1 có huy hiệu "Cancel requested (N)" (BR22.8). Chữ qua JSX, không `dangerouslySetInnerHTML`. Test: `apps/web/test/{c3,c4,c7,c6,c1w,m1-badge}.test.tsx`, `no-raw-html.test.ts` chạy lại. Truy vết: AC3.1.4, AC3.1.5, AC3.2.x, AC3.3.x, AC3.4.x, NFR2.20, NFR6.28, NFR9.4, NFR10.4, NFR13.4.

## Dữ liệu mẫu, đo và tài liệu

- [x] **Step 11 — Seed, đo, tài liệu.** `scripts/demo`/`load-demo` thêm giỏ, mã mời, yêu cầu hủy hợp lệ (NFR8.12); test hiệu năng giỏ 30–50 dòng, `GET /tables` 20 bàn × 10 yêu cầu (`apps/server/test/u4-perf.test.ts`); cập nhật test U1 về gộp dòng và PATCH; chạy lại `bun run verify` và toàn bộ test U1–U3; viết `code-summary.md` và `traceability.json`. Truy vết: NFR2.21, NFR8.10–NFR8.12.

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
