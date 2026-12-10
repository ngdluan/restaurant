# Thiết kế độ tin cậy — U7 `u7-recommendations`

Nguồn: `reliability-requirements.md` của U7 (NFR3.7, NFR4.16–NFR4.18, NFR5.6, NFR12.2, NFR12.3, NFR14.25), nền của U1–U5 (NFR3.1, NFR4.1, NFR5.1, NFR14.2). Mã đã đọc: `apps/server/src/api/{pipeline,routes}.ts`, `apps/web/src/lib/{menu-view,hooks,api}.ts`, `packages/core/src/menu-catalog/index.ts`.

## 1. Đọc thuần nhất quán (NFR4.16)

Mỗi route gói toàn bộ phép tính trong một lần gọi `read((db) => ...)` (như `/history`), nên `listOnSale`, giỏ và truy vấn đếm cùng nhìn một ảnh chụp SQLite. Không dùng `writeTx`, không `emit`, không bảng mới. Test chụp số dòng các bảng trước và sau khi gọi.

## 2. Quy tắc nhất quán (NFR4.17, NFR4.18)

Hàm `together` dựng theo thứ tự cố định: (1) giỏ, (2) tập ứng viên từ `listOnSale` bỏ Sold out và món trong giỏ, (3) điểm từ `coOccurrence` lọc theo tập ứng viên, (4) sắp (điểm giảm, `nameKey`, `dishId`), (5) cắt 3 hoặc dự phòng Best Pick. Vì lọc theo tập ứng viên ở bước cuối cùng nên kết quả không bao giờ chứa món bị loại dù truy vấn đếm trả về chúng. `mostOrdered` lọc theo `listOnSale` rồi cắt 5. Test thuộc tính kiểm các bất biến trên dữ liệu ngẫu nhiên có hạt giống.

## 3. Công tắc và độ bền lỗi phía máy chủ (NFR12.1, NFR12.3)

Công tắc kiểm ở đầu mỗi hàm lõi: tắt thì trả rỗng mà không truy vấn. Route không bọc `try/catch` riêng: ngoại lệ không lường trước đi qua `errorResponse` của U1 thành 500 có `request id`; vì hai route không nằm trên đường đặt món nên không lan sang chức năng khác.

## 4. Độ bền ở máy khách (NFR12.2, NFR3.7)

`lib/recommendations.ts`: `fetchSafely` bọc `api()` và kiểm kết quả bằng `Value.Check` của TypeBox; mọi lỗi (mạng, `ApiError`, thân sai kiểu) trả mảng rỗng, không ném, không banner, không thử lại. Id không có trong menu hiện tại bị bỏ khi vẽ. `useTogether` giữ một số thứ tự yêu cầu; kết quả của yêu cầu cũ bị bỏ. Khi realtime nối lại và `useLiveMenu` tải lại, `useMostOrdered` tải lại theo cùng điều kiện `guest.loads`. Thành phần gợi ý nằm trong error boundary nhỏ để một lỗi vẽ không làm sập C1 hoặc C3 (hiển thị rỗng).

## 5. Phiên đóng và thu hồi quyền (NFR5.6)

`together` gọi `assertSessionOpen`-không-ném: phiên Closed trả `{ dishIds: [], source: "bestPick" }`. Thiết bị phiên khác 403 ở ApiLayer. Không có đường ghi nào để thu hồi.

## 6. Không migration và quay lui (NFR14.25)

Không có thay đổi lược đồ (trừ khả năng chỉ mục ở NFR8.18). Quay lui theo `team.md`: checkout commit trước, khôi phục bản sao SQLite nếu có migration chỉ mục; hoặc đặt `RECOMMENDATIONS_ENABLED=false` để vô hiệu U7 ngay mà không đổi mã.
