# Quyết định công nghệ — U4 `u4-sessions-cart`

Nguồn: stack đã chọn từ đầu, bảng quyết định của U1–U3; NFR9–NFR11, NFR13 trong `requirements.md`; `functional-spec.md` và `rules.md` của U4.

U4 không thêm thư viện hay công cụ mới. Các lựa chọn dưới đây là cách dùng stack hiện có.

| Việc | Chọn | Lý do |
|---|---|---|
| Giới hạn tốc độ | Bộ đếm cửa sổ cố định trong bộ nhớ tiến trình, khóa theo thiết bị/tài khoản, đặt ở ApiLayer | Một tiến trình, một máy; không cần Redis; đủ cho trần chống lạm dụng |
| So phiên bản gửi đơn | `cart.version` so trong `writeTx` của U1 | Cùng cơ chế khóa lạc quan đã dùng cho món |
| Cờ hủy và đồng bộ | `cancelRevision` dẫn xuất và một hàm `mergeItem` duy nhất ở `apps/web/src/realtime/merge.ts` | Một chỗ ghép cho mọi đường (sự kiện, regroup, lỗi, History) |
| Tìm món | Lọc phía máy khách, chuẩn hóa NFC bỏ dấu, không phân biệt hoa thường | Q1; không thêm `GET /menu?q=` |
| Idempotency | Lưu thân kết quả trong bảng idempotency của U1, thêm `onReplay` | Không thêm cột, không lưu bí mật mới |
| Mã QR | Dùng lại tạo mã và hiển thị QR của U1 | Không thêm thư viện |

## Ràng buộc thiết bị, giao diện, tiền và thời gian

| ID | Yêu cầu | Đo |
|---|---|---|
| NFR9.4 | C3 đầy đủ, C4 đầy đủ, C7 và C1w dùng được một tay trên điện thoại, nút ≥ 44 px; hộp xác nhận "Send N items to the kitchen?" (N là tổng số lượng) và xác nhận hủy món rõ ràng. | Kiểm tay; test render có `data-testid` |
| NFR10.4 | Cờ "Cancel requested" và huy hiệu M1 có chữ, không chỉ màu; ô ghi chú hủy có nhãn và đếm ký tự; hộp xác nhận dùng `<dialog>` gốc, điều khiển được bằng bàn phím. | Kiểm tay; test render |
| NFR11.4 | Các màn U4 chạy trên Safari iOS 17+, Chrome Android 13+ cho khách và Chrome/Edge máy tính cho nhân viên (NFR11.1). | Kiểm tay |
| NFR13.4 | Giá dòng giỏ và tổng hiện qua `formatMoney()`; số lượng và tổng là số nguyên; thời điểm UTC. | Test tính tổng giỏ |
