# Business Rules — U7 `u7-recommendations`

Quy tắc của U7 đánh số từ BR27, nối tiếp BR26 của U5 (BR1–BR9 U1, BR11–BR14 U2, BR15–BR18 U3, BR19–BR22 U4, BR23–BR26 U5). Chỉ ghi phần U7 thêm. Nguồn: `stories.md` (US7.2, AC7.1.5), `requirements.md` (FR11.2–FR11.4, NFR12), `components.md` (Recommendations), hợp đồng C7 và C11.

Thứ tự kiểm tra chung của route đọc (từ U1, không đổi): xác thực (401) → nếu thiết bị khách thì `sessionId` trong đường dẫn phải đúng phiên của thiết bị (403) → quy tắc riêng.

```yaml
rules:
  # ---- BR27: Most Ordered ----
  - id: BR27.1
    statement: Most Ordered dựa trên tổng số lượng đặt trong 30 ngày gần nhất, không tính món đã hủy.
    category: calculation
    applies_to: Recommendations
    trigger: GET /recommendations/most-ordered
    logic: >-
      since = bây giờ trừ 30 ngày (cửa sổ trượt tính theo thời điểm UTC của Order.createdAt, không theo ngày Việt Nam).
      Cộng OrderItem.quantity theo dishId của mọi đơn có createdAt >= since mà item_progress.status khác Cancelled.
      Món có yêu cầu hủy đang chờ vẫn tính (chưa Cancelled). Đơn của phiên đã đóng và món Take away vẫn tính.
    violation: không có (đọc thuần)
    source: FR11.2, AC7.2.1

  - id: BR27.2
    statement: Lấy tối đa 5 món có tổng cao nhất trong số món đang bán; bằng nhau thì tên theo bảng chữ cái đứng trước.
    category: calculation
    applies_to: Recommendations
    logic: >-
      Chỉ xếp hạng món có trong listOnSale (không Hidden, không archived; món Sold out vẫn được xếp, nhãn vẫn hiện).
      Sắp theo tổng giảm dần, rồi nameKey tăng dần, rồi dishId tăng dần; cắt 5. Tổng phải >= 1.
    violation: không có
    source: FR11.2, AC7.2.1

  - id: BR27.3
    statement: Chưa có đơn nào trong 30 ngày thì danh sách rỗng và không món nào có nhãn.
    category: validation
    applies_to: Recommendations
    logic: Danh sách rỗng trả 200 với dishIds = []. Không dùng Best Pick thay thế ở đây.
    violation: không có
    source: AC7.2.2

  - id: BR27.4
    statement: Món hết lượt đặt trong 30 ngày thì mất nhãn ở lần tính kế tiếp.
    category: lifecycle
    applies_to: Recommendations
    logic: Cửa sổ trượt nên không có bước dọn dẹp; nhãn được tính lại mỗi lần đọc (hoặc khi bộ nhớ đệm hết hạn, BR27.5).
    violation: không có
    source: FR11.2

  - id: BR27.5
    statement: Kết quả Most Ordered được giữ trong bộ nhớ tiến trình tối đa 60 giây.
    category: lifecycle
    applies_to: Recommendations
    logic: >-
      Khóa duy nhất; hết hạn theo Clock đã tiêm của lõi. Không làm mới khi có đơn mới: nhãn được phép trễ tối đa 60 giây.
      Mất khi khởi động lại (chấp nhận được). Bộ nhớ đệm không dùng cho "together" (phụ thuộc giỏ).
    violation: không có
    source: NFR2 (hiệu năng), quyết định thiết kế (ii)

  # ---- BR28: Often ordered together ----
  - id: BR28.1
    statement: Ứng viên là món đang bán, không Sold out, không nằm trong giỏ.
    category: validation
    applies_to: Recommendations
    trigger: GET /sessions/{sessionId}/recommendations/together
    logic: >-
      Tập ứng viên = listOnSale trừ món Sold out trừ các dishId trong giỏ hiện tại của phiên (SharedCart.getCart).
      Món Hidden và archived đã nằm ngoài listOnSale.
    violation: không có
    source: FR11.4, AC7.2.3

  - id: BR28.2
    statement: Hai món "hay đi cùng" khi nằm chung một đơn (cùng orderId) trong 30 ngày, không tính món Cancelled.
    category: calculation
    applies_to: Recommendations
    logic: >-
      Với mỗi ứng viên d, điểm(d) = số đơn riêng biệt có createdAt >= since, chứa d (chưa Cancelled) và chứa ít nhất một món trong giỏ (chưa Cancelled).
      Cùng một đơn chứa nhiều món giỏ chỉ tính một lần. Xếp điểm giảm dần, rồi nameKey tăng dần, rồi dishId; cắt 3.
    violation: không có
    source: FR11.4, A10, AC7.2.3

  - id: BR28.3
    statement: Chỉ lấy ứng viên có điểm >= 2 (MIN_SUPPORT); không có ứng viên nào đạt thì dùng Best Pick.
    category: validation
    applies_to: Recommendations
    logic: >-
      Có ít nhất một ứng viên điểm >= 2 thì trả các ứng viên đó (tối đa 3) với source = "history", không bù thêm Best Pick.
      Không có thì trả tối đa 3 món Best Pick trong tập ứng viên (BR28.1), sắp theo nameKey, với source = "bestPick".
      Cũng không có Best Pick hợp lệ thì dishIds = [] (C3 ẩn khối).
    violation: không có
    source: FR11.4, AC7.2.4, A10

  - id: BR28.4
    statement: Giỏ rỗng thì trả gợi ý Best Pick; màn C3 không hiện khối khi giỏ rỗng.
    category: validation
    applies_to: Recommendations
    logic: Không có món giỏ thì điểm bằng 0, rơi vào BR28.3 (nhánh Best Pick). Ẩn khối là việc của máy khách (BR29.2).
    violation: không có
    source: AC7.2.4

  - id: BR28.5
    statement: Phiên không tồn tại, hoặc thiết bị không thuộc phiên, bị từ chối; phiên đã đóng trả rỗng.
    category: authorization
    applies_to: Recommendations
    logic: >-
      Thiết bị khách chỉ đọc phiên của mình (kiểm ở ApiLayer, như /cart và /history). Nhân viên đọc phiên bất kỳ (bảng phân quyền: SA, M, W, G).
      Phiên không có thì 404 NOT_FOUND. Phiên đã đóng (Closed) trả 200 với dishIds = [] và source = "bestPick"; không phát lỗi vì C3 của phiên đóng đã chuyển sang C6.
    violation: 403 FORBIDDEN; 404 NOT_FOUND
    source: bảng phân quyền, NFR5

  # ---- BR29: hiển thị, bật tắt và độ bền ----
  - id: BR29.1
    statement: "Suggested for you" ở C1 gồm món Best Pick rồi món Most Ordered, mỗi món một lần, không gồm món Sold out; không có món nào thì ẩn cả dòng.
    category: calculation
    applies_to: C1
    logic: >-
      Danh sách = [món bestPick, nameKey tăng dần] ghép [món Most Ordered theo thứ hạng, bỏ món đã có], loại Sold out, cắt 6.
      Chỉ hiện khi không có từ khóa tìm kiếm và nhóm đang chọn là "All" (xem `frontend-components.md`).
      Tính hoàn toàn ở máy khách từ menu đã tải và `mostOrderedIds` (không có route riêng).
    violation: không có
    source: FR11.3, AC7.1.5, AC7.2.2

  - id: BR29.2
    statement: "Often ordered together" ở C3 chỉ hiện khi giỏ có món và có ít nhất một gợi ý; thêm gợi ý vào giỏ dùng đúng route thêm món hiện có.
    category: lifecycle
    applies_to: C3
    logic: >-
      Nút Add gọi POST /sessions/{id}/cart/lines (BR20.8, mỗi lần thêm là một dòng mới). Mọi lỗi của route đó hiện như ở C1.
      Máy khách tải lại gợi ý khi cart.version đổi, chậm 300 ms để gộp nhiều thay đổi liên tiếp.
    violation: như route thêm món
    source: AC7.2.3

  - id: BR29.3
    statement: Recommendations có công tắc tắt; tắt hoặc lỗi thì chỉ ẩn gợi ý, không chặn đặt món.
    category: lifecycle
    applies_to: Recommendations
    logic: >-
      Biến môi trường công khai RECOMMENDATIONS_ENABLED (mặc định bật). Tắt thì hai route trả 200 với dishIds = [] (together: source "bestPick").
      Máy khách coi mọi lỗi mạng, 5xx hay thân sai kiểu như rỗng, không hiện banner lỗi, không thử lại tự động.
      Hai route không bao giờ nằm trên đường gửi đơn, thêm giỏ hay checkout.
    violation: không có
    source: components.md (Recommendations: có thể tắt, Q6), tinh thần NFR12

  - id: BR29.4
    statement: U7 không dùng AI hay mô hình ngôn ngữ, không gọi dịch vụ ngoài, không dùng dữ liệu định danh.
    category: authorization
    applies_to: Recommendations
    logic: >-
      Phép tính là đếm trong SQLite. Không khóa API mới. Dữ liệu vào chỉ gồm id món, số lượng, id đơn và thời điểm; không đọc tên khách, ghi chú, nhãn thiết bị hay token (quy tắc Forbidden về dữ liệu thật).
    violation: không có
    source: project.md (Forbidden, Mandated), NFR7, NFR12
```

## Ma trận quyền

| Route | SuperAdmin | Manager | Waiter | Kitchen | Khách (thiết bị đúng phiên) | Thiết bị phiên khác |
|---|---|---|---|---|---|---|
| `GET /recommendations/most-ordered` | có | có | có | 403 | có | có (dữ liệu không theo phiên) |
| `GET /sessions/{id}/recommendations/together` | có | có | có | 403 | có | 403 |

Theo `contract-summary.md` hai route cho `[SA, M, W, G]`; Kitchen nhận 403 FORBIDDEN (K1 không dùng gợi ý).
