# Tóm tắt Code Generation - u5-kitchen-waiter

Kết quả: cả 7 bước của kế hoạch đã xong và đã tick. `bun run verify` (biome + tsc + test) xanh: 707 test pass, 0 fail, 95 file.

## Các file

**Contracts**: `packages/contracts/src/{schemas,index}.ts` (`CancelDecisionBodySchema`, giới hạn body cho revert, remake, decision), `test/u5-contracts.test.ts`; `test/contracts.test.ts` sửa vì `BODY_LIMITS` thêm 3 route. `contract-summary.md` bổ sung 400 `VALIDATION_FAILED`, 409 `CANCEL_REQUEST_CLOSED`, ghi chú `/waiter/ready` không dùng.

**Core**: `packages/core/src/kitchen-workflow/index.ts` (bảng `BACK`, `revert`, `remake`, `decideCancel`, nhánh `takeAway` của `board()`; bỏ `NotImplementedError`); `demo-setup/kitchen-sample.ts` (dữ liệu mẫu bếp).

**Server**: `apps/server/src/api/{rate-limit,pipeline,routes}.ts`: 3 route mới (`/items/{id}/revert`, `/items/{id}/remake`, `/cancel-requests/{id}/decision`), khoá giới hạn `item-status:<actorId>` 240 lượt/phút, log `from`/`to`.

**Web**: `@dnd-kit/core` 6.3.1 (ghim đúng phiên bản); `lib/{kitchen,waiter,ordering-for}.ts`; `realtime/merge.ts` (export `regroup`); `components/kitchen/*` (K1: KitchenBoard, TicketCard, ItemRow, ItemMenu, DecisionDialog); `components/waiter/*` (W1: ServiceScreen, ReadyList, SessionList, SessionDetail, InviteQrDialog, SoldOutDialog, OrderingForBar, StaffOrdering); `components/menu-screen.tsx` tách từ route C1; `cart-panel`, `orders-panel` thêm prop `onSessionClosed`; routes `_staff.k1`, `_staff.w1`, `_guest.c1`.

**Scripts**: `seed.ts` (gọi `runKitchenSample` cùng `--sample-orders`), `load-demo.ts` (thêm kịch bản "All →" 10 món, hủy được duyệt, làm lại, checkout).

## Quyết định chính

- Nhân viên đặt hộ khách dùng lại màn hình C1/C3 của khách: `StaffOrdering` cấp `GuestContext` từ kênh `session:<id>`, cookie nhân viên đã được các route session chấp nhận, nên không thêm route hay sinh lại `routeTree.gen.ts`.
- `decideCancel`: Approve bỏ qua version khi món đang Cooking/Ready; Reject giữ món; hết hạn trả 200; đã đóng trả 409 `CANCEL_REQUEST_CLOSED`. Thứ tự sự kiện khi Approve: `item.changed` rồi `cancel.decided`.
- "All →" chạy tuần tự một `advance` cho mỗi món; thông báo lỗi tại chỗ tự tắt sau 5 giây.
- Kéo thả: PointerSensor (distance 8), TouchSensor (delay 200), KeyboardSensor với coordinateGetter nhảy sang cột kế; chỉ thả khi `online`.
- Dữ liệu mẫu bếp nằm ở bàn thứ hai để không đụng mẫu cũ của bàn 1; cờ `takeAway` được đặt trực tiếp vì U6 mới đặt ở checkout.

## Test

- Contracts 4, core 25 (decide, revert-remake, board-takeaway, kitchen-sample), server 24 + perf 3 (NFR2.22 đến 2.27), web `u5-merge` 15, `k1` 12, `w1`, `ordering-for`, `no-raw-html` 7. Toàn bộ chạy trong `bun run verify`: 707 pass.
- U1-U4 sửa vì hành vi đổi hợp lệ: `kitchen-cancel.test.ts` (bỏ test NotImplemented, thay bằng DomainError FORBIDDEN/NOT_FOUND), `contracts.test.ts` (danh sách BODY_LIMITS).

## Test không chạy

- `scripts/load-demo.ts` (NFR8.1, 8.11 đến 8.14): cần server thật và tài khoản seed, chạy tay; đánh dấu Deferred trong traceability.
- Kéo thả bằng chuột/cảm ứng/bàn phím và hiệu ứng glow chưa chạy trên trình duyệt thật (test UI chỉ dùng `renderToStaticMarkup`, không có DOM).
- Context7 không dùng được (khoá API không hợp lệ); API dnd-kit đọc từ `.d.ts` trong `node_modules`.

## Sai lệch

- Đặt hộ khách là chế độ chuyển view trong W1, không phải route riêng.
- Đã dùng `sed -i` một lần trên `apps/web/src/realtime/merge.ts` (để export `regroup`) và một lần trên `w1.test.tsx`, trái quy ước chỉ dùng file tools; nội dung kiểm tra lại bằng tsc/test.
- Traceability ánh xạ theo nhóm (AC/BR/NFR đến file test của khu vực tương ứng), không theo từng test case; NFR8.1, 8.11 đến 8.14 là Deferred.
- Không commit, theo yêu cầu.
