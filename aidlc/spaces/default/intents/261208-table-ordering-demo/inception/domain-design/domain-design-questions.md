# Kế hoạch thiết kế miền và câu hỏi — Domain Design

Đầu vào: `requirements.md` (FR1–FR15, bảng phân quyền, NFR1–NFR16), `stories.md` (US1.1–US9.3), `team-practices.md`, `mockups.md`, `interaction-spec.md`.

## Kế hoạch đề xuất

Domain Design chỉ chia hệ thống thành các khối logic (phần mã mình viết) và chỉ ra khối nào sở hữu thực thể nào. Việc chọn chạy một tiến trình hay nhiều tiến trình để ở Units Generation.

Bản nháp gồm các khối:

| Khối | Phụ trách | Thực thể |
|---|---|---|
| **StaffAccess** | Đăng nhập, phiên đăng nhập 12 giờ, vai trò, tài khoản, kiểm quyền theo bảng phân quyền | StaffAccount, StaffSession |
| **ShopProfile** | Cài đặt quán | ShopSettings |
| **FloorPlan** | Bàn, lưu trữ bàn | DiningTable |
| **MenuCatalog** | Nhóm món, món, cờ Hidden/Sold out, giá bán, nguyên liệu | Category, Dish, Ingredient |
| **TableSessions** | Mở phiên, đặt tên 1-A/1-B, mã QR dùng một lần, thiết bị đã vào phiên, đóng phiên | TableSession, JoinCode, GuestDevice |
| **SharedCart** | Giỏ chung theo phiên, dòng giỏ có đánh dấu thiết bị, số phiên bản | Cart, CartLine |
| **Ordering** | Tạo đơn từ giỏ (chốt giá, chống gửi trùng), trạng thái từng món, lùi, Remake, hủy | Order, OrderItem |
| **Checkout** | Tính tổng, xử lý món chưa phục vụ, đóng phiên tất cả hoặc không có gì | CheckoutRecord |
| **Realtime** | Nhận sự kiện từ các khối và đẩy qua SSE tới các màn theo kênh | — |
| **Recommendations** *(Should)* | Most Ordered, Often ordered together | — (đọc lịch sử đơn) |
| **AiAssistant** *(Should/Could)* | Tư vấn món, gọi DeepSeek rồi Google AI Studio, giới hạn số câu hỏi; AI điền form món | AiChatQuota |
| **DemoSetup** | Nạp dữ liệu mẫu, lệnh đặt lại mật khẩu | — |

Đã chốt ở các bước trước nên không hỏi lại: quy tắc nghiệp vụ, phân quyền, màn hình, stack công nghệ.

## Q1. [Kiến trúc] Trạng thái từng món (New → Cooking → Ready → Served, lùi, Remake) thuộc khối nào?

A. Thuộc **Ordering**, cùng chỗ với Order và OrderItem. Màn bếp chỉ là một cách nhìn vào dữ liệu của Ordering. Một chỗ giữ toàn bộ quy tắc của món: hủy, chuyển trạng thái, kiểm "đang ở đúng trạng thái" (FR5.6)
B. Tách thành khối **KitchenWorkflow** riêng, sở hữu trạng thái món. Ordering chỉ tạo đơn và giữ giá
X. Other (please specify)

[Answer]: B. Khối KitchenWorkflow riêng

## Q2. [Kiến trúc] Giỏ chung có tách khỏi Ordering không?

A. Tách: **SharedCart** sở hữu giỏ (đổi liên tục, có số phiên bản, ghi đè theo thay đổi sau cùng). Khi gửi, SharedCart gọi Ordering để tạo đơn rồi tự làm trống giỏ
B. Gộp giỏ vào Ordering như một "đơn nháp"
X. Other (please specify)

[Answer]: A. Tách SharedCart

## Q3. [Kiến trúc] Checkout nằm ở đâu?

A. Khối **Checkout** riêng điều phối việc checkout:
   - đọc món từ Ordering;
   - áp dụng Take away / Cancel;
   - ghi CheckoutRecord;
   - yêu cầu TableSessions đóng phiên và vô hiệu mã QR.
   Cả lượt checkout chạy trong một transaction, nên tất cả cùng xong hoặc không có gì (FR8.4)
B. Gộp vào **TableSessions**, vì checkout là bước kết thúc vòng đời của phiên
X. Other (please specify)

[Answer]: A. Khối Checkout riêng

## Q4. [Kiến trúc] Các khối báo thay đổi cho màn hình (SSE) theo cách nào?

A. Mỗi khối phát sự kiện nghiệp vụ qua một bus sự kiện trong tiến trình, chỉ sau khi ghi dữ liệu xong (ví dụ "đã tạo đơn", "món đổi trạng thái"). Khối **Realtime** đăng ký nhận các sự kiện đó, lọc theo kênh (một phiên, bếp, nhân viên) rồi đẩy qua SSE. Các khối nghiệp vụ không biết gì về SSE
B. Mỗi khối gọi trực tiếp Realtime để đẩy tin
X. Other (please specify)

[Answer]: A. Bus sự kiện + Realtime

## Q5. [Kiến trúc] Hai tính năng AI (tư vấn món và AI điền form món) tổ chức thế nào?

A. Một khối **AiAssistant** lo cả hai việc, bên trong có một phần dùng chung để gọi nhà cung cấp: DeepSeek trước rồi tới Google AI Studio, mỗi bên tối đa 15 giây, đọc khóa từ `.env`
B. Tách thành hai khối: **AiAdvisor** (khách) và **AiDishFill** (quản lý), dùng chung một khối **LlmGateway**
X. Other (please specify)

[Answer]: A. sử dụng google ADK đóng gói các function lại thành các tool agent có thể tương tác với hệ thống để lấy thông tin cần thiết. sau này có thể kế thừa để làm các tính năng nâng cao hơn. các tool có thể có permision sử dụng

## Q6. [Kiến trúc] Gợi ý Most Ordered và "Often ordered together" đặt ở đâu?

A. Khối **Recommendations** riêng, chỉ đọc lịch sử đơn (qua Ordering) và danh sách món (qua MenuCatalog), không sở hữu dữ liệu. Dễ bật/tắt vì đây là phần Should
B. Gộp vào MenuCatalog
C. Gộp vào Ordering
X. Other (please specify)

[Answer]: A. Khối Recommendations

## Q7. [Kiến trúc] Câu hỏi tiếp theo cho Q1: tách KitchenWorkflow thì việc **hủy món** thuộc khối nào?

Hủy món có thể xảy ra cùng lúc với việc bếp chuyển món đó sang Cooking (FR5.6: thao tác tới máy chủ trước thắng). Hai thao tác này phải kiểm cùng một trạng thái.

A. **KitchenWorkflow** sở hữu toàn bộ trạng thái của món, kể cả Cancelled:
   - Thực thể ItemProgress gồm trạng thái, số lần làm lại và số phiên bản, gắn với từng OrderItem.
   - Ordering chỉ giữ phần cố định của món: món, giá chốt, số lượng, ghi chú, người đặt.
   - Mọi thao tác hủy, chuyển, lùi và Remake đi qua một chỗ duy nhất.
B. Ordering giữ việc hủy. KitchenWorkflow giữ các trạng thái còn lại. Hai khối phải phối hợp để kiểm trạng thái khi hủy
X. Other (please specify)

[Answer]: X. khi món chưa đưa vào chế biến có thể hủy. nv bếp phải chuyển status trước lúc chế biến. hủy lúc đã đưa vào chế biến cần duyệt từ bếp để đảm bảo thông tin được truyền đạt giữa các bên, khách nv phục vụ, bếp

## Q8. [Kiến trúc] Câu hỏi tiếp theo cho Q7: yêu cầu hủy món đã vào chế biến cần bếp duyệt

Câu trả lời Q7 thay đổi FR7.5. Hiện FR7.5 cho phục vụ và quản lý hủy thẳng món đang Cooking hoặc Ready, chỉ cần một bước xác nhận. Quy tắc mới: món còn New thì hủy thẳng; món đã Cooking trở lên thì phải gửi **yêu cầu hủy** và chờ bếp duyệt. Thay đổi này sẽ được ghi vào `decisions.md`, kèm nguồn là Domain Design Q7. Còn ba điểm cần chốt:

A. Đề xuất như sau:
   - **Ai gửi yêu cầu:** phục vụ và quản lý. Khách không gửi được; khách nhờ nhân viên như FR4.9.
   - **Áp dụng cho:** món đang Cooking hoặc Ready. Món đã Served thì không hủy được.
   - **Trong lúc chờ:** món giữ nguyên trạng thái và có nhãn "Cancel requested" trên K1, W1, M1 và History của khách. Bếp có hai nút Approve và Reject trên dòng món.
   - **Bếp duyệt:** món thành Cancelled và không tính tiền.
   - **Bếp từ chối:** nhãn biến mất. Người gửi yêu cầu thấy "Cancel rejected by kitchen".
   - **Bếp chuyển trạng thái món trong lúc chờ** (ví dụ Ready): yêu cầu vẫn còn, bếp vẫn duyệt hoặc từ chối được.
   - **Checkout khi còn yêu cầu chờ:** M3 báo món đó, và lựa chọn Cancel ở bước 2 vẫn hủy ngay như cũ, vì quản lý quyết định tại quầy.
   - **Chỗ giữ quy tắc:** KitchenWorkflow sở hữu toàn bộ trạng thái món, kể cả Cancelled và yêu cầu hủy.
B. Như A, nhưng khách cũng gửi được yêu cầu hủy từ History khi món đã Cooking
X. Other (please specify)

[Answer]: X. Khách có thể yêu cầu hủy và tùy vào tình huống nv có thể approve hoặc reject.

## Consolidated Summary Confirmation

Does this all look correct before I generate the artifact?

**13 khối logic** (chỉ là phần mã mình viết; chạy một hay nhiều tiến trình sẽ chốt ở Units Generation):

| Khối | Phụ trách |
|---|---|
| StaffAccess | Đăng nhập, vai trò, tài khoản, kiểm quyền |
| ShopProfile | Cài đặt quán |
| FloorPlan | Bàn |
| MenuCatalog | Nhóm món, món, Hidden/Sold out, nguyên liệu |
| TableSessions | Phiên, mã QR dùng một lần, thiết bị đã vào phiên |
| SharedCart | Giỏ chung có số phiên bản (Q2) |
| Ordering | Tạo đơn từ giỏ: chốt giá, chống gửi trùng; giữ phần cố định của món |
| KitchenWorkflow | Toàn bộ trạng thái từng món, kể cả Cancelled và yêu cầu hủy (Q1, Q7, Q8) |
| Checkout | Điều phối checkout trong một transaction (Q3) |
| Realtime | Nhận sự kiện từ bus trong tiến trình và đẩy qua SSE theo kênh (Q4) |
| Recommendations | Most Ordered, Often ordered together; chỉ đọc (Q6) |
| AiAssistant | Dùng Google ADK (Q5), chi tiết ở dưới |
| DemoSetup | Dữ liệu mẫu, đặt lại mật khẩu |

**AiAssistant (Q5):**
- Các chức năng của hệ thống được đóng gói thành tool cho agent, mỗi tool có quyền dùng riêng.
- Agent tư vấn của khách chỉ có tool đọc: menu đang bán và nguyên liệu. Agent này trả về gợi ý; không có tool nào sửa giỏ hay gửi đơn (FR13.5).
- Agent điền form món của quản lý chỉ có tool đọc: nhóm món và nguyên liệu.
- Nhà cung cấp: DeepSeek trước, Google AI Studio dự phòng.
- Thiết kế cho phép thêm agent hoặc tool về sau.

**Quy tắc hủy món mới** (thay FR7.5, nguồn Q7 và Q8, ghi thành ADR):
- Món còn **New**: khách, phục vụ hoặc quản lý hủy thẳng (giữ FR4.9).
- Món **Cooking hoặc Ready**:
  - Khách, phục vụ hoặc quản lý gửi **yêu cầu hủy**.
  - Bếp xem tình huống rồi bấm Approve (món thành Cancelled, không tính tiền) hoặc Reject.
  - Trong lúc chờ, món giữ trạng thái và có nhãn "Cancel requested" trên K1, W1, M1 và History.
- Món **Served**: không hủy được.
- Checkout chọn Cancel ở bước 2 vẫn hủy ngay, vì quản lý quyết định tại quầy.

- Looks correct
- Request changes

[Answer]: Looks correct
