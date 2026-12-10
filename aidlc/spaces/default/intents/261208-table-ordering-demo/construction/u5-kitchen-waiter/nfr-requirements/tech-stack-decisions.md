# Quyết định công nghệ — U5 `u5-kitchen-waiter`

Nguồn: stack đã chọn từ đầu, bảng quyết định của U1–U4; NFR9–NFR11, NFR13 trong `requirements.md`; `functional-spec.md` và `rules.md` của U5.

U5 thêm **một** thư viện web; phía máy chủ không thêm gì. Các lựa chọn còn lại là cách dùng stack hiện có.

| Việc | Chọn | Lý do |
|---|---|---|
| Kéo thả ở K1 | `@dnd-kit/core` (`DndContext`, `useDraggable`, `useDroppable`, sensor con trỏ, cảm ứng và bàn phím), ghim phiên bản chính xác trong `bun.lock` | Đã chỉ định ở `unit-of-work.md` và `mockups.md`; có bàn phím sẵn cho NFR10.5. Không dùng `@dnd-kit/sortable` vì không sắp thứ tự. API cụ thể kiểm lại ở Code Generation (chưa tra được tài liệu thư viện ở bước này) |
| Lùi, Remake, duyệt hủy | Hàm `revert`, `remake`, thân `decideCancel` trong `KitchenWorkflow`; bảng cạnh lùi là hằng số cạnh bảng `NEXT` của U1 | Một chỗ cho quy tắc; dùng lại `transition`, `closeCancelRequest` |
| "All →" | Vòng lặp tuần tự ở máy khách gọi `advance` | Không thêm hợp đồng; mỗi món nguyên tử |
| Trần tốc độ nhóm chuyển trạng thái | Thêm hằng số `ITEM_WRITES_PER_MINUTE = 240` và khóa riêng trong `rate-limit.ts` của U4 | Cùng cơ chế cửa sổ cố định trong bộ nhớ; không Redis |
| Đồng bộ | Dùng nguyên `mergeItem`, `regroup`, kênh `kitchen`, `staff`, `session:{id}` | Một đường ghép cho mọi màn (BR26.10) |
| Tab ở W1 | Thành phần tab cục bộ (`role="tablist"`) trong `apps/web`, không thêm thư viện; `packages/ui` chưa có Tabs | Giữ số dependency; đủ cho hai tab |
| Mã QR | Dùng lại `qrcode` và `QrPanel` của M2 | Không thêm thư viện |
| Giờ Việt Nam | Dùng lại `vnDayStart` của `clock.ts` | BR6.4; không thêm thư viện múi giờ |

## Ràng buộc thiết bị, giao diện, tiền và thời gian

| ID | Yêu cầu | Đo |
|---|---|---|
| NFR9.5 | K1 đọc được từ khoảng 2 m: tên món 20 px, bàn/phiên 24 px; mọi nút K1 và W1 cao ≥ 44 px; W1 dùng được một tay trên điện thoại (tab, menu `...`, hộp thoại xác nhận Approve, Reject, hủy). | Kiểm tay; test render có `data-testid` |
| NFR10.5 | Kéo thả có đường bàn phím (Space nhấc, mũi tên, Space thả, Esc hủy) và đường thay thế bằng nút ("All →", bước kế, `..`); thẻ mới, yêu cầu hủy mới và kết quả kéo có thông báo `aria-live`; trạng thái, "Cancel requested", "TAKE AWAY" có chữ, không chỉ màu; hộp xác nhận dùng `<dialog>` gốc. | Kiểm tay bằng bàn phím; test render |
| NFR11.5 | K1 chạy trên Chrome và Edge máy tính (và máy tính bảng ngang, kể cả cảm ứng) và W1 trên Chrome Android 13+, Safari iOS 17+ (NFR11.1); kéo thả cảm ứng không chặn cuộn dọc. | Kiểm tay trên thiết bị đích |
| NFR13.5 | Cột "Served today" cắt tại 00:00 giờ Việt Nam (UTC+7) ở máy chủ và ở đồng hồ máy khách; mọi thời điểm lưu UTC và hiện giờ Việt Nam; số tiền ở chi tiết phiên qua `formatMoney()`, số nguyên. | Test với đồng hồ giả qua 00:00 UTC+7; test tính tổng |
