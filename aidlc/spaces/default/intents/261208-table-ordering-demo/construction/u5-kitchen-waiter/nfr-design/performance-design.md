# Thiết kế hiệu năng — U5 `u5-kitchen-waiter`

Nguồn: `performance-requirements.md` của U5 (NFR2.22–NFR2.28), nền của U1–U4 (NFR2.1, NFR2.2, NFR2.15, NFR2.4, đo bằng nhật ký và `latency-report`). Mã đã đọc: `packages/core/src/kitchen-workflow/index.ts`, `apps/web/src/realtime/merge.ts`, `apps/web/src/routes/_staff.{k1,w1}.tsx`, `apps/server/src/api/routes.ts`.

## 1. Route ghi món (NFR2.22, NFR2.1, NFR2.2)

`revert`, `remake` và `decision` mỗi lệnh một `writeTx` của U1. `revert` và `remake` dùng lại `transition`: một `SELECT` món theo khóa chính, một `UPDATE` có điều kiện (status, version), một `SELECT` đọc lại; hook expired chỉ chạy khi `to = New` và `cancelRequested = true`. `decideCancel` đọc yêu cầu theo khóa chính và gọi `closeCancelRequest` (một `UPDATE` có điều kiện, một `UPDATE` cờ). Không truy vấn một lần cho mỗi món; `toView` của U4 đã gộp dữ liệu hủy trong một truy vấn.

## 2. Lan truyền ≤ 2 giây (NFR2.23)

Sự kiện `item.changed` và `cancel.decided` phát sau commit bằng `emit` tới `kitchen`, `staff`, `session:{id}`. Approve phát hai sự kiện liên tiếp (rẻ: mỗi sự kiện mang một `item`). K1 ghép bằng `regroup` và `mergeItem`; W1 tab Sessions nhận kênh `session:{id}` khi mở chi tiết.

## 3. "All →" (NFR2.24)

Vòng lặp tuần tự ở máy khách: mỗi lệnh ≤ 300 ms p95 nên 10 món ≈ vài trăm ms thực tế (cùng máy, qua tunnel Cloudflare thêm độ trễ mạng). Không chạy song song: giữ thứ tự và tránh dồn trần tốc độ. Sự kiện `item.changed` về trong lúc lặp được ghép ngay, nên thẻ cập nhật dần, không chờ cả vòng.

## 4. Kéo thả và vẽ K1 (NFR2.25, NFR2.26)

`TicketCard` và `ItemRow` là thành phần `memo` theo `(orderItemId, version, cancelRevision)`; chỉ thẻ có dữ liệu đổi mới vẽ lại. `DndContext` chỉ gắn khi vai trò Kitchen. Vùng thả là bốn cột; chỉ cột kế tiếp đổi lớp CSS khi kéo, không tính lại danh sách. Ảnh chụp `kitchen` đã có một truy vấn `board()`; nhánh Take away thêm một điều kiện `OR` trên cột `take_away` (không cần chỉ mục mới ở quy mô này).

## 5. Kênh `staff` (NFR2.27)

Giữ hành vi U1 (tải lại ảnh chụp ở mỗi sự kiện). `staffState` đã gộp `pendingCancelRequests` một truy vấn (U4) và `readyItems` lấy theo từng phiên; ở 40 phiên đo lại. Nếu vượt 300 ms thì gộp `readyItems` thành một `SELECT ... WHERE status = 'Ready' AND session_id IN (...)` trong `channelState`, không đổi hợp đồng.

## 6. Hồi quy (NFR2.28)

Hook thêm một so sánh trong `transition`; nhánh Take away thêm một điều kiện trong `board`. Chạy lại `bun run verify` và `latency-report`.

## 7. Không làm

Không route gộp, không bộ nhớ đệm bảng bếp, không ảo hóa danh sách ở quy mô demo (NFR8.13).
