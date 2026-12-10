# Yêu cầu bảo mật — U5 `u5-kitchen-waiter`

Nguồn: NFR5, NFR6, NFR7 trong `requirements.md`; BR23–BR26 trong `rules.md`; bảng quyền thao tác trong `functional-spec.md`; nền của U1–U4 (NFR6.1–NFR6.28, NFR7.1–NFR7.6). Mã số nối tiếp mã của U4.

## Mô hình đe dọa của U5

- **Leo thang quyền:** Phục vụ lùi món Ready hoặc Cooking, Quản lý hoặc khách duyệt hủy, Bếp bật Sold out hay gửi yêu cầu hủy.
- **Duyệt hủy sau khi quyền thu hồi:** quyết định yêu cầu của phiên đã checkout, đặt hộ vào phiên đã đóng.
- **Lạm dụng và dồn lệnh:** vòng lặp "All →" dồn lệnh, bấm lặp Approve, kéo thả sinh lệnh liên tục.
- **XSS lưu trữ:** ghi chú món, ghi chú hủy, nhãn "by guest" và `displayName` nhân viên hiện ở K1, W1 (đều do người dùng gõ).
- **Lộ dữ liệu giữa kênh:** Waiter đăng ký kênh phiên của phiên không có thật hay Bếp vào kênh `staff`.

Ngoài phạm vi, như U1: kẻ tấn công trên máy chủ.

## Yêu cầu

| ID | Yêu cầu | Đo / kiểm |
|---|---|---|
| NFR6.29 | `revert` và `remake` kiểm vai trò ở máy chủ theo bảng quyền: Kitchen và Waiter được gọi; Waiter chỉ lùi Served -> Ready; Manager, SuperAdmin, khách bị 403; 100% ô '-' của bảng bị từ chối (FR1.4, BR23.1, BR23.3). Vai trò đọc lại trong `writeTx` nên đổi vai trò có hiệu lực ở lần gọi kế tiếp (NFR5.1). | Test ma trận vai trò × cạnh lùi × Remake |
| NFR6.30 | `POST /cancel-requests/{id}/decision` chỉ nhận vai trò Kitchen; Waiter, Manager, SuperAdmin, thiết bị khách và người chưa đăng nhập bị 403 hoặc 401, kể cả khi đoán đúng `cancelRequestId` (BR24.1). Yêu cầu của phiên khác không phải rào cản của Bếp (Bếp thấy mọi phiên). | Test từng vai trò và không đăng nhập |
| NFR6.31 | `BODY_LIMITS` thêm 8 KB cho `POST /items/{id}/revert`, `/remake` và `/cancel-requests/{id}/decision`; mọi route khác giữ giới hạn cũ. `decision` ngoài `{approved, rejected}` hoặc `version` không phải số nguyên bị 400 (BR24.7). | Test thân 8 KB + 1 byte; thân sai kiểu |
| NFR6.32 | Trần tốc độ ghi cho nhóm route chuyển trạng thái món (`advance`, `revert`, `remake`, `decision`) là 240 yêu cầu mỗi tài khoản nhân viên mỗi phút, tách khỏi trần 120 của NFR6.26, để "All →" trên thẻ lớn không bị `RATE_LIMITED` giả; quá thì 429 kèm `Retry-After`. Đây chỉ là trần chống lạm dụng, không đổi quy tắc nghiệp vụ. | Test: 241 yêu cầu trong một phút; "All →" 20 món không chạm trần |
| NFR6.33 | Ghi chú món, ghi chú hủy, `placedByLabel`, `requestedByLabel` và tên món hiện ở K1, W1 dưới dạng văn bản, không qua `dangerouslySetInnerHTML`; dữ liệu giữ nguyên ở máy chủ, thoát khi hiển thị. | Quét mã `apps/web`; test render ghi chú chứa `<script>` |
| NFR6.34 | Sau checkout, 100% lệnh hủy bị từ chối ở mọi đường của U5: gửi yêu cầu, hủy món New, Approve, Reject (yêu cầu đã đóng thì `CANCEL_REQUEST_CLOSED`), và đặt hộ vào phiên đã đóng (`SESSION_CLOSED`); `advance`, `revert`, `remake` vẫn được cho món Take away (FR5.7, NFR5.4). | Test sau checkout cho từng lệnh |
| NFR6.35 | Đăng ký kênh: `kitchen` chỉ Kitchen, Manager, SuperAdmin; `staff` và `session:{id}` chỉ Waiter, Manager, SuperAdmin (BR7.2); đổi vai trò làm kênh đóng ở nhịp kế (BR11.5). W1 không đăng ký kênh phiên không có thật. | Test `canSubscribe` ma trận; test đổi vai trò khi đang nghe |
| NFR7.7 | U5 không thêm khóa hay bí mật; thêm đúng một dependency web (`@dnd-kit/core`), ghim phiên bản chính xác trong `bun.lock`; log không ghi nội dung ghi chú hủy hay ghi chú món. | `scan-secrets` giữ nguyên; xem lại `bun.lock`; test bắt log |

## Quyết định chủ động bỏ qua

- Không thêm xác nhận lần hai (mật khẩu) cho Approve; hộp xác nhận một bước là đủ ở quy mô demo.
- Không đặt quyền theo từng bàn cho Phục vụ: Phục vụ thấy mọi phiên mở (FR7.1).
