# Unit of Work — Demo đặt món tại bàn

Đầu vào:
- `components.md`: 13 khối, ApiLayer, ràng buộc cố định;
- `decisions.md`: ADR-001 tới ADR-011;
- `requirements.md`, `stories.md`, `mockups.md`, `interaction-spec.md`;
- `units-generation-questions.md`: Q1–Q4, đã xác nhận tóm tắt.

Unit chia theo **lát cắt tính năng** (Q1). Mỗi Unit gồm phần máy chủ (các khối, hoặc phần của khối) và các màn của nó. Unit đầu tiên là lát cắt đầu-cuối tối thiểu (walking skeleton, `team-practices.md`).

## Cấu trúc repo và cách chạy (Q2, Q3)

| Thư mục | Nội dung |
|---|---|
| `apps/server` | Elysia + ApiLayer + 13 khối (mỗi khối một thư mục `src/modules/<khối>`) + Realtime/SSE + Drizzle/SQLite |
| `apps/web` | TanStack Start, mọi màn khách, nhân viên, bếp; client Eden Treaty |
| `packages/contracts` | Schema request/response và sự kiện SSE (TypeBox), dùng chung |
| `packages/ui` | Component shadcn/ui, token theme, `formatMoney()` |
| `turbo.json` | Tác vụ `build`, `lint` (Biome), `typecheck` (`tsc --noEmit`), `test` (`bun test`) |

- **Mô hình triển khai:**
  - Một tiến trình Bun chạy Elysia. Tiến trình này phục vụ API, SSE và bản build tĩnh của `apps/web`, trên một cổng đi qua Cloudflare tunnel (ADR-011).
  - Khi phát triển thì chạy hai dev server.
- **Ranh giới trong mã:**
  - Mỗi khối chỉ export giao diện của nó.
  - Khối không import bảng Drizzle của khối khác.
  - Transaction xuyên khối truyền `tx` (ADR-011).

## Danh sách Unit

| Unit ID | Directory | Tên | Kind | Mô hình triển khai | Độ phức tạp |
|---|---|---|---|---|---|
| U1 | `u1-walking-skeleton` | Lát cắt đầu-cuối | service | shared (cùng tiến trình server + web) | XL |
| U2 | `u2-staff-shop-floor` | Tài khoản, cài đặt quán, bàn | service | shared | M |
| U3 | `u3-menu-catalog` | Quản lý menu và nguyên liệu | service | shared | M |
| U4 | `u4-sessions-cart` | Phiên, QR mời và giỏ đầy đủ | service | shared | L |
| U5 | `u5-kitchen-waiter` | Bếp đầy đủ và phục vụ | service | shared | L |
| U6 | `u6-checkout-complete` | Checkout đầy đủ | service | shared | M |
| U7 | `u7-recommendations` | Gợi ý món (Should) | service | shared | S |
| U8 | `u8-ai-assistant` | Trợ lý AI (Should/Could) | service | shared | L |

Mọi Unit có kind `service`: mỗi Unit là một phần của tiến trình server đang chạy, kèm các màn của nó. Không có Unit nào chỉ là thư viện hay đặc tả.

---

## U1 — `u1-walking-skeleton` (lát cắt đầu-cuối)

**Mô tả:** lát cắt mỏng nhất chạy trọn luồng: đăng nhập → mở phiên + QR → khách đặt món → bếp cập nhật qua SSE → checkout. Lát cắt chạy được một mình, trước mọi Unit khác.

**Trách nhiệm:**
- **Nền tảng:**
  - dựng monorepo: Bun workspaces, Turborepo, Biome, TypeScript strict;
  - `packages/contracts`, `packages/ui` (theme shadcn theo hệ thống, `formatMoney()`);
  - Drizzle + SQLite và migration đầu tiên;
  - lệnh kiểm tra local (lint + type-check + test);
  - `.env.example`.
- **ApiLayer:** xác thực nhân viên (cookie) và thiết bị khách (token), kiểm quyền thô theo bảng phân quyền, đăng ký kênh SSE (ADR-010).
- **Khối, mức tối thiểu cho lát cắt:**
  - StaffAccess: đăng nhập, Log out, phiên 12 giờ, bốn vai trò, chính sách quyền;
  - FloorPlan: đọc bàn;
  - MenuCatalog: đọc menu đang bán, giá bán;
  - TableSessions: mở phiên, đặt tên 1-A/1-B, JoinCode dùng một lần 15 phút, trang "Start ordering", GuestDevice, đóng phiên;
  - SharedCart: thêm/sửa dòng, gửi đơn;
  - Ordering: tạo đơn idempotent, chốt giá, lịch sử;
  - KitchenWorkflow: New → Cooking → Ready → Served, thẻ theo trạng thái thấp nhất;
  - KitchenWorkflow, khung hủy dùng chung (R-01, R-03):
    - migration đủ cho phần hủy: trạng thái Cancelled, cờ `cancelRequested`, bảng CancelRequest;
    - hàm `cancelItem(tx, actor, itemId)` chạy được cho món New: khách hủy món New của phiên mình trên C4 (AC3.4.3), món biến khỏi K1;
    - chữ ký `requestCancel(tx, actor, itemId)` và `decideCancel(tx, actor, requestId, decision)` trong `packages/contracts`, kèm sự kiện SSE `item.cancelled`, `cancel.requested`, `cancel.decided`; phần thân do U4 và U5 viết;
  - Ordering và Checkout không tính món Cancelled vào tổng (AC3.4.1, AC6.1.1);
  - Checkout: tổng, đóng phiên trong một transaction, khi mọi món đã Served hoặc phiên chưa có đơn;
  - Realtime: bus sự kiện sau commit, kênh, epoch và số thứ tự, nối lại;
  - DemoSetup: nạp dữ liệu mẫu idempotent, mật khẩu từ `.env`.
- **Màn:**
  - S1;
  - M1 (lưới bàn, chi tiết phiên, nút Checkout), M2 (QR);
  - trang chào "Start ordering", C1 (điện thoại), C2, C3, C4, C6;
  - K1 (nút trên từng món, chưa có kéo thả);
  - M3 (bước 1);
  - trang đích tối thiểu cho hai vai trò còn lại (R-02, AC1.1.1): W1 ở dạng khung, có header, Log out và danh sách phiên đang mở chỉ đọc; A1 ở dạng khung, có danh sách tài khoản chỉ đọc. U5 và U2 làm đầy đủ hai màn này.

**Ghi chú và ràng buộc:**
- Chưa gồm: lùi, Remake, yêu cầu hủy và duyệt hủy, nhân viên hủy, giỏ có version, QR mời, màn rộng, quản trị menu, bàn, tài khoản.
- **U1 được coi là xong khi** (R-06): mọi AC có nhãn Skeleton trong `stories.md` đều đạt; luồng đi được trên hai điện thoại thật qua Cloudflare tunnel: phiên 1-A và 1-B trên một bàn, khách đặt món, khách hủy một món New, bếp chuyển đến Served, Quản lý checkout 1-A, điện thoại của 1-A bị từ chối còn 1-B vẫn đặt được; lệnh kiểm tra local xanh.
- Đề nghị Delivery Planning cắt U1 thành các Bolt kiểm chứng riêng được: (1) nền tảng: monorepo, DB, ApiLayer, đăng nhập; (2) phiên + QR + menu khách; (3) giỏ, gửi đơn, K1, SSE; (4) hủy món New và checkout.
- Kiểm chứng bằng lệnh Construction Verification do người làm chọn; người làm xác nhận lát cắt chạy được trước các Unit sau.
- Các spike S1–S4 (NFR16) đi trước Unit này theo Delivery Planning.

## U2 — `u2-staff-shop-floor`

**Mô tả:** quản trị nhân sự, thương hiệu quán và bàn.

**Trách nhiệm:**
- **StaffAccess:**
  - A1: tạo tài khoản, đổi vai trò theo phạm vi quyền, bảo vệ SuperAdmin;
  - hộp thoại "Session expired" giữ nội dung form;
  - quyền mới có hiệu lực ngay;
  - (Could) đặt lại mật khẩu, khóa tài khoản;
  - lệnh đặt lại mật khẩu ở DemoSetup.
- **ShopProfile:** M8 (tên, logo, điện thoại, địa chỉ, màu chính, cảnh báo tương phản); áp màu chính và logo vào theme mọi màn; C6 hiện thông tin liên hệ.
- **FloorPlan:** M7 (tạo/sửa/xóa/lưu trữ bàn, bộ đếm phiên).

**Ghi chú:** chỉ chạm StaffAccess, ShopProfile, FloorPlan và khung header. Ít va chạm với U3 và U4.

## U3 — `u3-menu-catalog`

**Mô tả:** quản lý menu đầy đủ.

**Trách nhiệm:**
- **MenuCatalog:**
  - M4 (danh sách món, quản lý nhóm món), M5 (form món đủ trường), ảnh local;
  - Hidden và Sold out (Manager), lưu trữ món đã từng đặt;
  - giá gốc (tùy chọn), % giảm do hệ thống tính, kcal, Best Pick (FR11.1);
  - nguyên liệu M6, gắn vào món;
  - trường embedding để trống.
- **Màn khách:**
  - thẻ món đầy đủ trên C1 (nhãn giảm giá, kcal, Best Pick, Sold out);
  - dòng Ingredients ở C2;
  - API bật/tắt Sold out dùng chung cho W1 ở U5.

**Ghi chú:** kiểm giới hạn tên 80 và mô tả 500 ký tự, ảnh 5 MB, giá tối đa 100.000.000 VND và kcal tối đa 10.000; % giảm do hệ thống tính, làm tròn gần nhất, không có trần 90%.

## U4 — `u4-sessions-cart`

**Mô tả:** hoàn thiện phiên, QR và giỏ chung cho khách.

**Trách nhiệm:**
- **TableSessions:**
  - QR mời từ thiết bị (C7 trong menu `...`) và từ nhân viên;
  - mã mới không vô hiệu mã cũ;
  - tranh chấp hai thiết bị cùng mã ("already been used");
  - nhận lại thiết bị đã vào phiên;
  - không cho trình xem trước liên kết làm mất mã;
  - tên phiên sau Z (AA, AB...).
- **SharedCart:**
  - version và từ chối "Cart changed, please review";
  - xóa dòng, tranh chấp sửa/xóa;
  - dòng giỏ ghi thiết bị;
  - từ chối món vừa Sold out hoặc bị ẩn.
- **KitchenWorkflow, viết thân `requestCancel` (một chỗ duy nhất, dùng cho mọi vai trò được phép):**
  - khách gửi yêu cầu hủy món Cooking/Ready (ADR-003); mỗi món chỉ có một yêu cầu đang chờ;
  - nhãn "Cancel requested" trên C4;
  - quy tắc chặn khi phiên đã đóng.
- **Màn:** C1w (2 cột, carousel phân trang), tìm món, C3 đầy đủ, C4 đầy đủ, C7.

## U5 — `u5-kitchen-waiter`

**Mô tả:** bếp và phục vụ đầy đủ.

**Trách nhiệm:**
- **KitchenWorkflow:**
  - lùi từng bước (Waiter chỉ Served → Ready), Remake với remakeCount;
  - tranh chấp theo version;
  - viết thân `decideCancel`: duyệt, từ chối, quyết định "expired";
  - nhân viên hủy món New bằng `cancelItem` của U1, và gửi yêu cầu hủy món Cooking/Ready bằng `requestCancel` của U4; không tự viết lại hai hàm này;
  - cột Served theo ngày giờ Việt Nam;
  - Manager xem K1 chỉ đọc.
- **K1:** nút "All →", kéo thả bằng `@dnd-kit` (kèm bàn phím), menu `..` (lùi, Remake), nút Approve/Reject.
- **W1:**
  - tab Ready to serve (Mark served), tab Sessions;
  - danh sách món của phiên kèm hủy hoặc yêu cầu hủy, lùi, Remake;
  - bật Sold out dùng API của U3;
  - tạo QR cho phiên.
- **Đặt hộ:**
  - dùng C1/C3 ở chế độ staff, dải "Ordering for …", `[Change]`;
  - đơn ghi tên phục vụ;
  - phiên đóng thì báo "This session is closed".
- **(Could)** W2 đặt nhanh.

## U6 — `u6-checkout-complete`

**Mô tả:** checkout đầy đủ khi còn món chưa phục vụ.

**Trách nhiệm:**
- **Checkout:**
  - M3 bước 2: Take away, Cancel, Wait (có Wait thì hủy cả lượt);
  - fingerprint và "Order changed, please review";
  - rollback toàn bộ khi lỗi.
- **KitchenWorkflow:**
  - áp dụng Take away và nhãn TAKE AWAY trên K1;
  - Cancel bỏ qua bước duyệt, yêu cầu đang chờ đóng "superseded by checkout";
  - món Take away vẫn chuyển, lùi, Remake được sau khi phiên đóng, nhưng không hủy được.
- **M3** tự cập nhật khi trạng thái món đổi.

## U7 — `u7-recommendations` (Should)

**Mô tả:** gợi ý món.

**Trách nhiệm:**
- Khối Recommendations: Most Ordered (top 5 trong 30 ngày, không tính món hủy); Often ordered together (tối đa 3 món, dự phòng bằng Best Pick).
- **Màn:** nhãn Most Ordered và dòng "Suggested for you" trên C1; khối "Often ordered together" trên C3.

## U8 — `u8-ai-assistant` (Should/Could)

**Mô tả:** trợ lý AI dựng trên Google ADK (ADR-007).

**Trách nhiệm:**
- **Khối AiAssistant:**
  - agent `menuAdvisor` với tool chỉ đọc menu và nguyên liệu;
  - kiểm gợi ý có cấu trúc;
  - DeepSeek trước, Google AI Studio dự phòng, mỗi bên 15 giây;
  - giới hạn 20 câu hỏi mỗi 10 phút;
  - bộ câu tấn công cố định;
  - khóa chỉ trong `.env`.
- **C5:** nút nổi, "Thinking...", thẻ gợi ý `Confirm & add`.
- **(Could)** Nút mic dùng tính năng chuyển giọng nói của trình duyệt.
- **(Could)** Agent `dishFill` và nút "Fill with AI" ở M5, có nhãn "AI suggested".

**Ghi chú:** cần spike kiểm chứng ADK chạy trên Bun với hai nhà cung cấp (NFR16).

## Assumptions & Open Questions

- [assumption] Đặt kind `service` cho cả 8 Unit vì Unit nào cũng thêm hành vi vào tiến trình server đang chạy. Phần màn đi kèm từng Unit, không tách thành Unit `ui`.
- [assumption] Phần hủy của KitchenWorkflow chia theo hàm, mỗi hàm một chủ (R-03): U1 làm lược đồ, `cancelItem` và các chữ ký; U4 viết thân `requestCancel`; U5 viết thân `decideCancel`. Vì U5 gọi `requestCancel` nên U5 phụ thuộc U4 và không chạy song song với U4.
- [assumption] Việc sửa `requirements.md` và `stories.md` theo ADR-003 (quy tắc hủy mới) phải xong trước Functional Design của U4 và U5.
