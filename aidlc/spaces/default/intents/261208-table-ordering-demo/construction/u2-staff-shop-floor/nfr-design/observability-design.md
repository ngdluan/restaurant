# Thiết kế quan sát — U2 `u2-staff-shop-floor`

Nguồn: `observability-requirements.md` của U2 (NFR14.8–NFR14.10) và nền của U1 (`construction/u1-walking-skeleton/nfr-design/observability-design.md`: logger JSON ra stdout, một dòng mỗi yêu cầu theo route dạng mẫu, che giá trị bí mật theo hậu tố tên khóa). Các trường chuẩn, mức log và cách che của U1 áp dụng nguyên.

## 1. Dòng nhật ký thao tác quản trị (NFR14.8)

Sau khi giao dịch commit thành công, khối nghiệp vụ ghi một dòng thông tin thêm vào dòng yêu cầu chuẩn:

```
{ "msg": "admin.action", "level": "info", "requestId": "...", "actorId": "<staffAccountId>", "action": "account.role-change", "targetId": "...", "before": "Waiter", "after": "Kitchen" }
```

| `action` | Khi nào | Trường thêm |
|---|---|---|
| `account.create` | tạo tài khoản | `role` |
| `account.role-change` | đổi vai trò | `before`, `after` |
| `account.lock`, `account.unlock` | khóa, mở khóa | — |
| `account.password-reset` | đặt lại mật khẩu | — (không có mật khẩu) |
| `shop.update` | sửa thông tin quán | `fields` (tên các trường đổi, không có giá trị) |
| `shop.logo-set`, `shop.logo-clear` | đổi hoặc bỏ logo | `logoVersion` |
| `table.create`, `table.update`, `table.delete`, `table.archive` | thao tác bàn | `tableId` |

- Ghi sau commit, nên thao tác hoàn tác không để lại dòng `admin.action`.
- Thao tác bị từ chối chỉ để lại dòng yêu cầu chuẩn của U1 với `status` 4xx và `errorCode`, cùng mức info (NFR14.5 của U1); không có dòng `admin.action`.

## 2. Dữ liệu không được ghi (NFR14.9)

Không ghi: mật khẩu và `newPassword`, nội dung hay tên file gốc của logo, số điện thoại, địa chỉ, giá trị tên quán. `shop.update` chỉ ghi **tên trường** đã đổi. Tên hiển thị và tên đăng nhập của người khác không ghi; chỉ `targetId`. Test nhật ký (NFR14.9) chạy chuỗi thao tác với giá trị thử đánh dấu rồi quét toàn bộ nhật ký để tìm các giá trị đó.

## 3. Đóng kênh vì mất quyền (NFR14.10)

Khi xử lý sự kiện `AccountAccessChanged` hoặc heartbeat đóng một kênh, ghi một dòng `{ "msg": "realtime.channel-closed", "level": "info", "reason": "locked" | "role-changed" | "session-ended", "channel": "<kênh>", "actorId": "..." }`. Dùng để giải thích vì sao một thiết bị mất kết nối.

## 4. Số đo, cảnh báo, bảng điều khiển

Không thêm số đo hay cảnh báo riêng. `latency-report` của U1 tự có các route mới. Cảnh báo duy nhất mới là một dòng warn khi khởi động nếu `logoPath` trỏ tới file không còn (`reliability-design.md` mục 2).
