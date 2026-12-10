# Thiết kế bảo mật — U6 `u6-checkout-complete`

Nguồn: `security-requirements.md` của U6 (NFR5.8, NFR5.9, NFR6.50–NFR6.54, NFR7.13), nền của U1–U8 (NFR5.1, NFR6.1, NFR6.29, NFR6.34, NFR7.1). Mã đã đọc: `packages/core/src/{checkout,table-sessions,kitchen-workflow}/index.ts`, `apps/server/src/api/{pipeline,routes}.ts`, `packages/contracts/src/roles.ts`.

## 1. Thu hồi quyền: không cơ chế mới (NFR5.8)

Hai chốt có sẵn đã đủ: (a) `authenticateDevice` đọc phiên của thiết bị và ném `SESSION_CLOSED` cho mọi route của khách (đọc lẫn ghi); (b) mọi hàm ghi của khối gọi `assertSessionOpen(tx.db, sessionId)` bên trong cùng `writeTx` với lệnh ghi (BR8.5). U6 không thêm đường ghi nào của khách mà không có chốt này; việc của U6 là **chứng minh** bằng test ma trận: bảng `ROUTES_AFTER_CHECKOUT` liệt kê mọi route có `sessionId` hoặc nhận thiết bị khách (suy từ danh sách route của `routes.ts`, để route mới của Unit sau mà quên chốt sẽ làm test đỏ), gọi từng route sau checkout và khẳng định 409, rồi so ảnh chụp các bảng `cart_line`, `order`, `order_item`, `item_progress`, `cancel_request`, `join_code`: không đổi.

## 2. Không lọt đơn khi chạy đua (NFR5.9)

SQLite có một người ghi: mọi `writeTx` tuần tự. Hai thứ tự khả dĩ khi đơn `O` và checkout `C` đồng thời: `O` trước `C`: `C` đọc danh sách mới trong giao dịch của nó, nên fingerprint của quản lý (cũ) lệch và `C` trả `ORDER_CHANGED` (hoặc khi gọi trực tiếp với fingerprint mới, tổng gồm `O`); `C` trước `O`: `O` thấy phiên `closed` và trả `SESSION_CLOSED`. Vì fingerprint và tổng được tính **trong** giao dịch ghi (không dùng preview đã đọc trước), không có cửa sổ để đơn lọt vào giữa kiểm tra và đóng. Test chạy đua lặp 50 lần với thứ tự khởi chạy ngẫu nhiên có hạt giống.

## 3. Phân quyền hai lớp (NFR6.50, NFR6.51)

Lớp ApiLayer: `x-roles [SA, M]` cho cả hai route (đã có). Lớp lõi: `Checkout.confirm` kiểm lại `actor.kind === "staff"` và vai trò (đã có, BR8.1), nên lời gọi hàm lõi từ chỗ khác cũng không qua được. `applyCheckoutDecisions` không có route và không nằm trong danh sách xuất cho ApiLayer; chỉ `Checkout` giữ tham chiếu, được tiêm ở `createCore` (cùng cách `kitchen.describeItems`). Test tĩnh: không tệp nào ngoài `packages/core/src/checkout/` và `kitchen-workflow/` và `core/src/index.ts` nhắc tên hàm.

## 4. Tổng tiền luôn do máy chủ tính (NFR6.52)

`total` tính từ `unitPrice` đã chốt trong cơ sở dữ liệu và quyết định đã kiểm; `expectedTotal` chỉ để so (BR39.3). Schema thân dùng TypeBox với `additionalProperties: false`: khóa lạ như `total` bị 400 thay vì bị bỏ im lặng, để lỗi của lời gọi trực tiếp lộ ra.

## 5. Kiểm đầu vào (NFR6.53)

Hai tầng: TypeBox (hình dạng, độ dài, `maxItems: 200`, `choice` thuộc enum) ở ApiLayer; kiểm ngữ nghĩa BR40.5 trong `Checkout.confirm` sau khi đọc danh sách món trong giao dịch (phủ đúng tập món chưa phục vụ, không trùng, cùng phiên). Giới hạn kích thước thân chung của ApiLayer áp dụng. `orderItemId` chỉ so khớp trong bộ nhớ với danh sách đã đọc theo `sessionId`, không dùng làm điều kiện SQL thô; truy vấn dùng tham số ràng buộc.

## 6. Lỗi và nhật ký (NFR6.54, NFR7.13)

`CHECKOUT_FAILED` là `DomainError` với câu cố định, không `details`. Lỗi gốc đi qua `Checkout.hooks.onFailed(err)` do server gán thành `logger.error("checkout.failed", { errorClass, requestId })`; không ghi `message` (có thể chứa SQL). `ORDER_CHANGED` mang `details` là preview, chỉ gửi cho Manager/SuperAdmin vì route đã giới hạn vai trò. Không biến môi trường hay khóa mới; `scan-secrets` không đổi.
