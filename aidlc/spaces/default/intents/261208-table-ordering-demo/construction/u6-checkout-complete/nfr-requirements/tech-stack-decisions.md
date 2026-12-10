# Quyết định công nghệ — U6 `u6-checkout-complete`

Nguồn: stack đã chọn từ đầu, bảng quyết định của U1–U8; NFR1, NFR7, NFR9–NFR15 trong `requirements.md`; `functional-spec.md` và `rules.md` của U6.

U6 **không thêm thư viện nào**, ở cả máy chủ và web, và không thêm dịch vụ ngoài. Các lựa chọn là cách dùng stack hiện có.

| Việc | Chọn | Lý do |
|---|---|---|
| Tính nguyên tử | Một `writeTx` của `@app/db` (SQLite, một người ghi), cùng cách `Checkout.confirm` của U1; sự kiện gom bằng `emit` và chỉ phát sau commit | ADR-011; rollback tự nhiên khi ngoại lệ thoát giao dịch |
| Chuyển lỗi thành `CHECKOUT_FAILED` | `try/catch` trong `Checkout.confirm` bọc riêng bước áp dụng; `DomainError` đi qua nguyên vẹn, lỗi khác ném lại thành `DomainError("CHECKOUT_FAILED")` | Mã lỗi và câu cố định đã có trong `errors.ts`; chưa có đường nào phát ra nó |
| Hủy món do checkout | Hàm riêng của KitchenWorkflow dùng cùng cập nhật có điều kiện (status, version) như `transition`, không qua `cancelItem` hay `decideCancel` | Bỏ qua "chỉ món New" và bước duyệt mà không làm yếu hai hàm đó (BR40.2) |
| Đóng yêu cầu chờ | `closeCancelRequest(tx, id, "superseded", null)` của U4/U5 | Một nơi giữ bất biến cờ, `cancelRevision`, sự kiện (BR21.9) |
| Ghi quyết định | Cột JSON `checkout_record.item_decisions` đã có; kiểu `CheckoutItemDecision` trong `@app/contracts` | Không migration (NFR14.35) |
| Schema yêu cầu | TypeBox trong `packages/contracts` (`CheckoutBodySchema` có `decisions`, `expectedTotal`; `CheckoutPreviewSchema` có `unservedItemIds`), kiểm ở máy chủ và máy khách | Một nguồn kiểu cho hai bên (NFR12.2) |
| Route | Hai route checkout có sẵn trong `apps/server/src/api/routes.ts`, `defineRoute`, `x-roles [SA, M]`, `Idempotency-Key` của pipeline | Không route mới |
| Realtime ở M3 | `useRealtime([`session:${id}`])` hiện có; chậm gộp 300 ms bằng bộ đếm thời gian của hook, hủy yêu cầu cũ bằng `AbortController` | Cùng khuôn `StaffOrdering`; không thêm kênh |
| Giao diện | `Banner`, `Button`, `Card`, `StatusBadge`, `formatMoney` của `@app/ui`; nhóm lựa chọn là các nút có `role="radiogroup"`; hộp thoại xác nhận bằng thành phần hộp thoại đang dùng ở màn khác; toast bằng cơ chế `flash` hiện có | Không dependency mới (NFR9, NFR10) |
| Tiền và thời gian | Số nguyên VND, `checkoutTotal` dùng chung với hàm của U1; `Clock` tiêm vào cho `checkedOutAt`; hiển thị `formatMoney()` | NFR13 |
| Nhật ký | `opLog` và `logger` hiện có | NFR14.36 |

## Ràng buộc thiết bị, giao diện, tiền và thời gian

| ID | Yêu cầu | Đo |
|---|---|---|
| NFR9.8 | Mỗi nút lựa chọn và nút Confirm/Keep session open cao ≥ 44 px; quản lý chọn đủ các món và xác nhận được trên một phiên 5 món mà không cần hướng dẫn. | Kiểm tay; test render |
| NFR10.8 | Trạng thái lựa chọn là chữ ("Take away", "Cancel", "Wait") cộng dấu chọn, không chỉ màu; nhóm là `role="radiogroup"` có `aria-label`, dùng được bằng bàn phím; lỗi và đổi tổng qua `role="alert"`/`role="status"`. | Kiểm bàn phím trên M3 |
| NFR11.8 | M3 đúng trên Chrome và Edge bản mới trên máy tính và ở bề rộng 768 px của máy tính bảng; hộp thoại không tràn màn. | Chạy kịch bản NFR1 trên mỗi loại |
| NFR13.8 | Tổng, `unitPrice`, `expectedTotal` là số nguyên VND, không dùng số thực; `checkedOutAt` lưu UTC. | Xem lại mã; test tính tổng với giá lẻ nghìn |
| NFR15.4 | Test của U6 gia nhập `bun run verify`: tổng và fingerprint, ma trận lựa chọn, thứ tự kiểm tra, rollback tại từng bước, bất biến sau checkout, ma trận NFR5.8, chạy đua NFR5.9, ma trận vai trò, hợp nhất K1 sau Cancel/Take away, test render M3 (hai bước, tự cập nhật, ORDER_CHANGED). Không có mức phủ tối thiểu theo team.md. | `bun test` trong `verify` |
