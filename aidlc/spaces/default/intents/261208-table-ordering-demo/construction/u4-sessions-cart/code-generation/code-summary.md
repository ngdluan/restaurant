# Code Summary - u4-sessions-cart

## Tệp đã tạo hoặc sửa
Danh sách đầy đủ nằm trong `source-manifest.json`. Theo lớp:

- **contracts**: mã lỗi `CANCEL_ALREADY_REQUESTED`, `CANCEL_REQUEST_CLOSED`; route `POST /cancel-requests/{id}/withdraw`; giới hạn body 8 KB cho 5 route U4; `CartLine.addedBy`, `OrderItemView.{cancelRequest,lastCancelDecision,cancelRevision}`, `deviceLabel`, kết quả yêu cầu hủy/rút lại.
- **db**: cột `cancel_request.note`, giá trị `withdrawn`; migration `0003_u4_sessions_cart`.
- **core**: `labels.ts` (nhãn thiết bị/nhân viên), giỏ dùng chung (không gộp dòng, sửa không đổi thì không tăng version, `CART_LINE_REMOVED`), gửi đơn so `cartVersion` (`CART_CHANGED`), `findByKey`, yêu cầu hủy / rút lại / hết hạn khi Served, `replayJoin` (mã mời dùng lại).
- **server**: bộ giới hạn tốc độ (`rate-limit.ts`), log thao tác sau commit, route xóa dòng giỏ, yêu cầu hủy, rút lại.
- **web**: `mergeItem` theo cặp (version, cancelRevision), C3 (xác nhận gửi, nút xóa, "You"), C4 (yêu cầu hủy có ghi chú, rút lại), C7 (QR, đếm ngược, New code), C6 ba lý do, `join.$code` chuyển về C6, C1w hai cột có carousel, tìm kiếm không dấu debounce 150 ms, huy hiệu M1 "Cancel requested (N)".

## Quyết định chính
- Mọi tin nhắn từ Cart/Orders tách thành `*-view` (thuần trình bày, test bằng `renderToStaticMarkup`) và `*-panel` (hành vi), dùng chung cho C3/C4 và cột phải của C1w.
- Cặp (version, cancelRevision) là quy tắc duy nhất để chọn bản mới của một món (BR22.7).
- Khóa Idempotency của gửi đơn chỉ giữ lại sau lỗi mạng (BR20.3).
- `lastSeenAt === joinedAt` dùng làm dấu "thiết bị chưa hoạt động" cho cấp lại token (BR19.8).

## Tóm tắt test
`bun run verify`: lint, typecheck, build, scan-secrets đều xanh; **591 test pass, 0 fail, 81 tệp**. Test U4 mới: contracts 6, db 4, core 42 (shared-cart 9, ordering 8, cancel 15, join 10), server 39 (rate-limit 6, cart 10, cancel 10, join-race 7, sse 4, after-checkout 2, perf 2), web 12 mới (merge, u4-ui).

Test U1-U3 phải đổi theo BR20.1/BR20.8: `scenario.ts`, `ordering.test.ts`, `shared-cart.test.ts`, `helpers.ts`, `kitchen-cancel.test.ts`, `sessions.test.ts`, `e2e/skeleton.test.ts`, migration 0002/table-keys, `contracts.test.ts` (BODY_LIMITS), `db-migrate.test.ts`.

## Test không chạy
- `scripts/load-demo.ts` (60 luồng SSE) không chạy: là kịch bản thủ công cần máy chủ đang chạy; chỉ sửa lời gọi `cartVersion`. Traceability NFR8.1 = Deferred.
- Không có test trình duyệt thật (không Playwright); UI kiểm bằng render tĩnh và test logic.

## Sai khác so với kế hoạch
1. Kế hoạch "checkout đóng yêu cầu hủy đang mở" không cần: checkout bị chặn khi còn món New/Cooking/Ready (CHECKOUT_WAIT) và món Served đã làm yêu cầu hết hạn qua hook transition. Test `u4-after-checkout` kiểm điều này.
2. `scripts/demo.ts` và `seed.ts` không đổi: seed chỉ tạo thực đơn, demo chỉ khởi động tiến trình; không có chỗ nào cần giỏ hay mã mời.
3. Test hiệu năng `GET /tables` dùng dữ liệu fixture mặc định, không phải 20 bàn × 10 yêu cầu như kế hoạch; ngưỡng 300 ms giữ nguyên.
4. `decideCancel` vẫn NotImplemented (thuộc U5).
5. HEAD `/join` không xử lý riêng (GET đã `no-store`).

## Gap fixes
Bốn sai khác trên được xử lý sau đó:

1. **Đóng yêu cầu hủy khi đóng phiên (BR22.6)**: giá trị `decision` mới `closed` (contracts, event `cancel.decided`, enum cột; cột là text nên không cần migration). `KitchenWorkflow.closePendingForSession` đóng mọi yêu cầu còn mở của phiên qua `closeCancelRequest` (điều kiện `decision IS NULL`, tăng `cancelRevision`, event sau commit). `TableSessions.closeSession` gọi hook `onSessionClosing` trước khi đổi trạng thái; `createCore` nối hook này. Test ép trạng thái trực tiếp trong `cancel-requests.test.ts`.
2. **Dữ liệu mẫu (tùy chọn, chỉ test data)**: `packages/core/src/demo-setup/sample-orders.ts` (`runSampleOrders`). Lệnh: `bun run seed -- --sample-orders` (chạy seed thường rồi nạp mẫu). Mẫu trên bàn 1: một phiên mở, hai thiết bị, giỏ 3 dòng (2 dòng thiết bị 1, 1 dòng thiết bị 2), một món Cooking có yêu cầu hủy đang chờ, một mã mời chưa dùng (hạn 15 phút, in ra trong báo cáo). Idempotent: nếu bàn 1 đã có phiên mở thì không ghi gì. Một giao dịch duy nhất. Seed thường không đổi. Test: `packages/core/test/sample-orders.test.ts` (3).
3. **Hiệu năng `GET /tables`**: fixture 20 bàn x 10 yêu cầu hủy đang mở (200 yêu cầu), kiểm tra cả số đếm 10 mỗi phiên; ngưỡng 300 ms giữ nguyên (`u4-perf.test.ts`).
4. **HEAD `/join/{code}`**: Elysia ánh xạ HEAD sang handler GET (chỉ đọc), nên không tiêu thụ mã; thêm test khóa hành vi (cùng status với GET, không body, không tạo thiết bị, mã vẫn dùng được sau đó) trong `join-race.test.ts`.

`decideCancel` vẫn NotImplemented (U5). `source-manifest.json` đã thêm các tệp mới và sửa.
