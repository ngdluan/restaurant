# Code Generation Plan — Kitchen Kanban redesign

## Summary

- Builds: bảng bếp danh sách món phẳng theo thứ tự đặt, card món hai cột có ảnh + badge icon, quyền thao tác bảng bếp theo vai trò (có màn Settings)
- Touches: `packages/contracts` (roles, schemas), `packages/db` (schema + migration), `packages/core/src/kitchen-workflow`, `apps/server/src/api/routes.ts`, `apps/web` (kitchen components, `lib/kitchen.ts`, routes `_staff.k1`, `_staff`, màn Settings mới)
- Tests: khoảng 12–15 test mới (1 test mỗi yêu cầu, cấp unit/narrowest) và cập nhật các test đang khoá hành vi cũ; `bun test` theo từng lớp

## Assumptions

- Bảng mới `kitchen_board_access` (cột `role` khoá chính, `allowed`, `updated_at`) là chỗ lưu quyền theo vai trò mà FR4.2 yêu cầu; `updated_at` là cột kỹ thuật chung lý do với bảng này. Thêm ở Step 3.
- `OrderItemView` thêm trường `imageUrl` (nullable) lấy từ ảnh của món (`Dish.imageUrl`, qua join khi dựng view); không lưu thêm cột nào. Thêm ở Step 5 (FR2.7, assumption đã ghi ở requirements).
- Web gộp `KitchenTicket.items` thành danh sách món phẳng rồi sắp xếp ở client; thứ tự ticket phía server (`board()`) giữ nguyên. Lý do: ít thay đổi nhất mà vẫn đúng FR1 vì mọi món đã mang `orderedAt` và `statusChangedAt`.

## Steps

Phương pháp test-after: mỗi lớp cài đặt xong rồi mới viết và chạy test của lớp đó.

- [x] **Step 1: Project structure and production configuration skeleton.** Không thêm package mới; thêm file `packages/db/src/schema/kitchen-board-access.ts`, `apps/web/src/components/kitchen/KitchenItemCard.tsx`, `apps/web/src/components/kitchen/StatusIconBadge.tsx`, `apps/web/src/components/kitchen-access-view.tsx`, `apps/web/src/routes/_staff.m9.tsx` (màn Settings quyền bảng bếp; kiểm tra số route còn trống trước khi đặt tên). Export bảng mới trong `packages/db/src/schema/index.ts`.
- [x] **Step 2: Verify the existing test runner/configuration and record the exact unit-scoped command.** `bun test` đã dùng sẵn (`package.json` script `test`). Chạy thử một file kitchen hiện có để xác nhận runner xanh trước khi sửa; ghi lệnh vào `unit-test-instructions.md`.
- [x] **Step 3: Data model / database behavior — implement.** Bảng `kitchen_board_access` (`role` text khoá chính với enum 4 vai trò nhân viên, `allowed` integer boolean mặc định 1, `updated_at` text) [FR4.2]. Tạo migration bằng `bun run db:generate` (file `0004_...sql` trong `packages/db/drizzle/`). Seed/bootstrap: hàng thiếu được hiểu là cho phép (mặc định bật) nên không cần seed [FR4.2].
- [x] **Step 4: Data model / database behavior — write and run its tests.** `packages/db/test`: bảng tồn tại sau migrate, đọc thiếu hàng cho kết quả mặc định bật (đặt trong test lớp repository ở Step 6 nếu logic mặc định nằm ở core).
- [x] **Step 5: Repository / data access — implement.** Trong `packages/core/src/kitchen-workflow/index.ts`: `getBoardAccess(db)` trả `{Waiter,Kitchen,Manager,SuperAdmin: boolean}` (thiếu hàng = true), `setBoardAccess(tx, actor, roles)` upsert từng vai trò; `describeItems` (ở `packages/core/src/ordering/index.ts`) join thêm `Dish.imageUrl` và `toView` điền `imageUrl` [FR2.7]. Thêm `imageUrl: Nullable(Type.String())` vào `OrderItemView` trong `packages/contracts/src/schemas.ts` (kiểm tra mọi chỗ dựng `OrderItemView`, kể cả fixtures).
- [x] **Step 6: Repository / data access — write and run its tests.** `packages/core/test/kitchen-access.test.ts`: mặc định cả 4 vai trò bật; `setBoardAccess` đổi và đọc lại; view của món có `imageUrl` khi món có ảnh và `null` khi không [FR4.2, FR2.7].
- [x] **Step 7: Business logic — implement.** Thay các danh sách vai trò cứng bằng kiểm tra quyền: `advance`, `revert`, `remake`, `decideCancel` trong `KitchenWorkflow` chỉ yêu cầu actor là nhân viên có `allowed` trong `kitchen_board_access` (bỏ `NEXT.roles`/`BACK.roles`/quy tắc "Waiter chỉ từ Served"; giữ nguyên bảng chuyển trạng thái `NEXT`/`BACK` và kiểm tra `expectedStatus`/`version`) [FR4.4, FR4.6, NFR3]. Sau checkout vẫn từ chối đặt món như cũ, không đụng [NFR2]. `setBoardAccess` chỉ cho `SuperAdmin`/`Manager` [FR4.3]. Phát sự kiện realtime `kitchen.access_changed` lên kênh `staff` và `kitchen` khi đổi quyền, để màn bếp mở sẵn cập nhật ngay [FR4.7].
- [x] **Step 8: Business logic — write and run its tests.** Cập nhật `packages/core/test/kitchen-workflow.test.ts`, `kitchen-revert-remake.test.ts`, `kitchen-decide.test.ts`, `cancel-requests.test.ts` cho luật mới; thêm trong `kitchen-access.test.ts`: vai trò bị tắt bị `FORBIDDEN` trên advance/revert/remake/decideCancel (100%), vai trò được bật thành công, Manager/SuperAdmin đổi được quyền còn Waiter/Kitchen thì `FORBIDDEN` [FR4.3, FR4.4, NFR3].
- [x] **Step 9: API / endpoint — implement.** `packages/contracts/src/roles.ts`: `GET /kitchen/board` → `["SA","M","W","K"]`; `advance`, `revert`, `remake`, `cancel-requests/{id}/decision` → `["SA","M","W","K"]` (quyền thực do core kiểm tra); thêm `"GET /kitchen/access": ["SA","M","W","K"]` (trả `{ canOperate }` cho người gọi), `"GET /admin/kitchen-access": ["SA","M"]`, `"PUT /admin/kitchen-access": ["SA","M"]`; `CHANNEL_ROLES.kitchen` thêm `"Waiter"` [FR4.1]. `apps/server/src/api/routes.ts`: ba route mới + schema body/response trong `packages/contracts/src/schemas.ts`; route `decision` nhận actor theo quyền.
- [x] **Step 10: API / endpoint — write and run its tests.** Cập nhật `apps/server/test/kitchen-routes.test.ts`, `kitchen-sse.test.ts`, `kitchen-cancel.test.ts`, `realtime.test.ts` (Waiter nay được nhận kênh kitchen); thêm `apps/server/test/kitchen-access.test.ts`: `GET /kitchen/access` đúng theo vai trò, `PUT` do Waiter/Kitchen bị 403, `PUT` do Manager đổi quyền rồi `advance` của Waiter bị 403 ngay không cần đăng nhập lại [FR4.2, FR4.3, FR4.4, FR4.7, NFR3].
- [x] **Step 11: Frontend behavior — implement.**
  - `apps/web/src/lib/kitchen.ts`: thêm `boardItems(tickets, nowMs)` trả danh sách món phẳng theo cột; New/Cooking/Ready sắp `orderedAt` tăng dần rồi `orderItemId`; Served chỉ món hôm nay (giờ VN), sắp `statusChangedAt` giảm dần [FR1.1–FR1.3]. Bỏ `allLabel`, `itemsInColumn`, `advanceAll`, `allSummary`, `DragPayload.kind="ticket"`; `dropItems` chỉ cho món; `canOperateBoard(role)` và `canDecideCancel(role)` nhận cờ `canOperate` từ server thay vì so vai trò; `itemMenuFor(status)` theo trạng thái cho mọi người được thao tác [FR3.1, FR3.2, FR4.2, FR4.6]. `newTicketLabels` đổi thành theo món để hiệu ứng "đơn mới" vẫn chạy.
  - `StatusIconBadge.tsx`: icon + màu cho New, Cooking, Ready, Served và trạng thái cancel requested [FR2.1].
  - `KitchenItemCard.tsx` thay `ItemRow.tsx` và xoá `TicketCard.tsx`: cột trái ảnh (`imageUrl`, ưu tiên biến thể `-w400`, thiếu ảnh dùng placeholder chung) với badge ở góc; cột phải hàng 1 tên món + số lượng với nhãn bàn (`ticketLabel`) đặt `absolute` góc trái trên; hàng 2 ghi chú và khối cancel requested (người yêu cầu, giờ, ghi chú); hàng 3 nhóm nút (bước tiếp theo, menu quay lui/remake, Approve/Reject khi có yêu cầu huỷ). Giữ `TAKE AWAY` và `Remade ×n` ở hàng 1 phía phải, giữ `data-testid` hiện có (`k1-item-*`, `k1-advance-*`, `k1-approve-*`, `k1-reject-*`, `k1-cancel-*`) [FR2.1–FR2.6, NFR4].
  - `KitchenBoard.tsx`: cột là danh sách phẳng `KitchenItemCard`; bỏ "All →" và kéo thả ticket; giữ kéo thả theo món và bàn phím [FR1.1, FR3.1, FR3.2].
  - `apps/web/src/routes/_staff.k1.tsx`: tải `GET /kitchen/access`, truyền `canOperate`; banner chỉ xem khi `false`; làm mới khi nhận sự kiện `kitchen.access_changed` hoặc mỗi 30 giây [FR4.5, FR4.7].
  - `apps/web/src/lib/staff.ts` (`NAV_BY_ROLE`): thêm màn K1 cho Waiter [FR4.1]. `_staff.tsx` `SETUP_NAV`: thêm mục "Kitchen access" cho vai trò quản lý. `kitchen-access-view.tsx` + `_staff.m9.tsx`: bảng 4 vai trò với ô tích, lưu bằng `PUT /admin/kitchen-access` [FR4.2, FR4.3].
  - `apps/web/src/realtime/merge.ts`: không đổi `regroup` (vẫn gộp theo đơn) để SSE nối lại không mất hoặc nhân đôi món [FR1.4].
- [x] **Step 12: Frontend behavior — write and run its tests.** Cập nhật `apps/web/test/k1.test.tsx`, `u4-ui.test.tsx`, `u5-merge.test.ts`, `realtime-merge.test.ts`, `w1.test.tsx`, `a1.test.tsx`, `m8.test.tsx` cho luật và layout mới; thêm `apps/web/test/kitchen-flat.test.ts` (thứ tự từng cột, Served mới nhất trước, lọc hôm nay VN) [FR1.1–FR1.3], `apps/web/test/kitchen-card.test.tsx` (ảnh + badge, placeholder khi thiếu ảnh, nhãn bàn absolute, hàng note có cancel requested, nút theo `canOperate`, không còn "All →") [FR2.1–FR2.5, FR3.1, FR4.5], `apps/web/test/kitchen-access-view.test.tsx` (hiển thị 4 vai trò, lưu gọi đúng API) [FR4.2, FR4.3].
- [x] **Step 13: Environment/build configuration.** Không đổi cấu hình runner/build. Chạy `bun run db:migrate` trên bản sao DB dev sau khi sao lưu file SQLite (theo quy trình triển khai của nhóm); chạy `bun run lint` và `bun run typecheck`; cập nhật `.env.example` nếu không cần thì ghi rõ "không đổi" trong `code-summary.md`.
- [ ] **Step 14: Documentation and traceability.** Cập nhật `docs/RUNNING-AND-MANUAL-TESTING.md` mục thao tác bảng bếp và cách đổi quyền; ghi `code-summary.md`; sinh `traceability.json` bằng `aidlc engine sensor-traceability`.

## Traceability (yêu cầu → bước)

| Yêu cầu | Bước |
|---|---|
| FR1.1–FR1.3 | 11, 12 |
| FR1.4 | 11, 12 |
| FR2.1–FR2.6 | 11, 12 |
| FR2.7 | 5, 6, 11, 12 |
| FR3.1–FR3.2 | 11, 12 |
| FR4.1 | 9, 11 |
| FR4.2 | 3, 5, 6, 9, 10, 11, 12 |
| FR4.3 | 7, 8, 10, 11, 12 |
| FR4.4, FR4.6 | 7, 8, 9, 10 |
| FR4.5 | 11, 12 |
| FR4.7 | 7, 10, 11 |
| NFR1 | 10 (kiểm tra SSE hiện có vẫn xanh) |
| NFR2 | 7 (giữ nguyên), Build and Test chạy bộ test checkout |
| NFR3 | 7, 8, 10 |
| NFR4 | 11 |
| NFR5 | 13 |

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
