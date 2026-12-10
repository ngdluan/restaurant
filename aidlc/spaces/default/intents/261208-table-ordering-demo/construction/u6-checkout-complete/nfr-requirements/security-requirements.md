# Yêu cầu bảo mật — U6 `u6-checkout-complete`

Nguồn: NFR5, NFR6, NFR7 trong `requirements.md`; BR38–BR44 trong `rules.md`; bảng quyền trong `functional-spec.md`; nền của U1–U8 (NFR5.1–NFR5.7, NFR6.1–NFR6.49, NFR7.1–NFR7.12). Mã số nối tiếp mã của U8 (NFR5.8, NFR6.50, NFR7.13).

## Mô hình đe dọa của U6

- **Đặt món sau khi đã thu tiền:** khách giữ tab mở, gọi lại API, dùng mã QR cũ, hoặc dùng cùng lúc với checkout để chen một đơn vào giữa.
- **Sai tiền do tin máy khách:** quản lý hay kẻ gọi trực tiếp gửi tổng tiền hay quyết định sai để ghi tổng thấp hơn.
- **Dùng sai quyền:** Waiter hay Kitchen cố checkout, hoặc gọi đường hủy món bỏ qua duyệt của bếp.
- **Bấm trùng và chạy đua:** hai quản lý checkout cùng lúc, gửi lặp sau mất mạng.
- **Rò rỉ qua lỗi và log:** thân 409 hay log lộ nội dung đơn, nhãn khách, hay SQL.

Ngoài phạm vi, như U1: kẻ tấn công có quyền trên máy chủ; thanh toán thật (tiền mặt tại quầy, app chỉ ghi).

## Yêu cầu

| ID | Yêu cầu | Đo |
|---|---|---|
| NFR5.8 | **100% từ chối sau checkout** (tiêu chí thành công của nhóm): với phiên đã checkout, mọi thao tác của thiết bị thuộc phiên trả 409 `SESSION_CLOSED`, không tạo đơn, dòng giỏ, yêu cầu hủy hay mã mới: thêm, sửa, xóa dòng giỏ; gửi đơn; hủy món New; yêu cầu hủy; rút yêu cầu hủy; tạo QR mời; dùng mã QR chưa dùng; hỏi trợ lý AI (không gọi nhà cung cấp, không tốn hạn mức, BR30.1); đọc giỏ và lịch sử. Phiên khác cùng bàn không bị ảnh hưởng. | Test ma trận gọi từng route sau checkout (một dòng mỗi route); đếm bản ghi không đổi |
| NFR5.9 | **Không lọt đơn khi chạy đua:** khi một lệnh ghi của phiên chạy đồng thời với checkout, kết quả chỉ có hai khả năng: (a) lệnh ghi commit trước checkout, rồi checkout thấy fingerprint khác và trả `ORDER_CHANGED` (không đóng phiên) hoặc quản lý xác nhận lại và tổng gồm đơn đó; (b) lệnh ghi bị `SESSION_CLOSED`. Không bao giờ có đơn được chấp nhận mà không nằm trong tổng đã ghi, hay đơn được chấp nhận sau khi phiên đóng. | Test đồng thời: N lần lặp "gửi đơn" song song với "checkout"; kiểm tổng bản ghi = tổng đơn trong phiên |
| NFR6.50 | Checkout chỉ cho Manager và SuperAdmin ở cả hai route (cookie nhân viên); Waiter và Kitchen 403, thiết bị khách và người chưa đăng nhập bị chặn trước (403/401); kiểm lại vai trò trong `Checkout.confirm` (đọc lại trong `writeTx`, NFR5.1). 100% ô "-" của bảng phân quyền cho hai route bị từ chối. | Ma trận vai trò × hai route (cùng cách NFR6.29) |
| NFR6.51 | Hàm bỏ qua duyệt hủy (`applyCheckoutDecisions`) chỉ gọi được từ `Checkout.confirm` trong cùng giao dịch ghi; không có route nào gọi trực tiếp, không xuất ra ngoài `Core` cho ApiLayer. Quyết định Cancel không đi qua `cancelItem`, nhưng chỉ do Manager/SuperAdmin ra qua checkout. | Xem lại mã: không import hàm này ngoài `checkout/`; test: gọi route hủy món Cooking bằng Waiter vẫn bị chặn như U4/U5 |
| NFR6.52 | **Máy chủ không tin tổng tiền của máy khách:** `total` ghi vào bản ghi luôn do máy chủ tính từ giá chốt và quyết định; `expectedTotal` chỉ dùng để so, lệch thì `ORDER_CHANGED` (BR39.3). Không có đường nào để máy khách đặt `total`, `checkoutId`, `checkedOutBy` hay `paymentMethod`. | Test: gửi `expectedTotal` sai → 409; thân có thêm khóa `total` → bị bỏ hoặc 400 theo schema |
| NFR6.53 | Kiểm đầu vào của thân checkout: `fingerprint` 1–128 ký tự; `decisions` ≤ 200 phần tử, mỗi phần tử `{ orderItemId, choice }` với `choice` ∈ {takeAway, cancel, wait}; không trùng `orderItemId`; `orderItemId` phải thuộc phiên của đường dẫn và đang chưa phục vụ (BR40.5); thân quá giới hạn kích thước chung của ApiLayer bị 413. Mọi truy vấn dùng tham số ràng buộc của Drizzle. | Test thân sai: thiếu, trùng, thừa, món phiên khác, `choice` lạ, 201 phần tử |
| NFR6.54 | Hai phản hồi lỗi mang dữ liệu đơn (`ORDER_CHANGED` kèm preview) chỉ gửi cho nhân viên đã qua kiểm vai trò; thân lỗi và dòng nhật ký không chứa SQL, vết ngăn xếp, hay nhãn thiết bị khách; `CHECKOUT_FAILED` chỉ có câu cố định và `requestId` (NFR6.x của U1, BR41.2). | Test ép lỗi: thân 500 gọn; so khóa log với danh sách cho phép |
| NFR7.13 | U6 không thêm khóa, bí mật, dịch vụ ngoài hay biến môi trường mới. `scan-secrets` không đổi; bản build giao diện không chứa chuỗi bí mật. | `bun run scan-secrets`; xem lại `.env.example` (không đổi) |

## Quyết định chủ động bỏ qua

- Không thêm CSRF riêng: cookie `SameSite` và kiểm `Origin` của U1 áp dụng cho `POST`.
- Không thêm bước xác nhận bằng mật khẩu khi checkout: nhóm một người, vai trò đã kiểm; hộp thoại xác nhận trên M3 là đủ.
- Không thêm audit log riêng: `checkout_record` cùng `itemDecisions` và dòng `checkout.confirmed` là dấu vết (NFR14.36).
