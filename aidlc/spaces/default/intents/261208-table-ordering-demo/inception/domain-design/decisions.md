# Quyết định kiến trúc (ADR) — Domain Design

Đầu vào: `domain-design-questions.md` (Q1–Q8, đã xác nhận tóm tắt), `requirements.md`, `stories.md`, `team-practices.md`.

Mỗi ADR gồm bốn phần: Context, Decision, Consequences, Alternatives Rejected. Ngày: 2026-12-08. Trạng thái: Proposed, chờ duyệt ở cổng Domain Design.

---

## ADR-001: Chia hệ thống thành 13 khối logic, chưa quyết định cách triển khai

- **Context:**
  - Một người làm, thời hạn dưới 2 tuần, cần lát cắt đầu-cuối sớm.
  - Phạm vi gồm 15 nhóm FR và năm vai trò.
  - Nếu không có ranh giới rõ, quy tắc tranh chấp (giỏ, trạng thái món, checkout) sẽ bị rải nhiều nơi.
- **Decision:**
  - Hệ thống gồm 13 khối như `components.md`:
    - StaffAccess, ShopProfile, FloorPlan, MenuCatalog;
    - TableSessions, SharedCart, Ordering, KitchenWorkflow, Checkout;
    - Realtime, Recommendations, AiAssistant, DemoSetup.
  - Mỗi thực thể có đúng một khối sở hữu.
  - Các khối gọi nhau qua giao diện của khối, không đọc bảng của khối khác.
  - Mọi khối chạy trong một tiến trình và một SQLite (ADR-011). Units Generation chỉ quyết định cách chia package và thứ tự làm.
- **Consequences:**
  - (+) Mỗi quy tắc nghiệp vụ có một chỗ duy nhất, dễ viết test theo khối (test-after theo từng lớp).
  - (+) Lát cắt đầu-cuối chỉ cần StaffAccess, FloorPlan, MenuCatalog, TableSessions, SharedCart, Ordering, KitchenWorkflow, Checkout, Realtime và DemoSetup.
  - (−) Số khối nhiều so với một demo. Vì cả 13 khối chạy trong một tiến trình (ràng buộc cố định, ADR-011), chi phí gọi nhau gần như bằng 0. Vẫn cần kỷ luật để không đọc chéo bảng.
  - (bảo mật) Hai ranh giới kiểm quyền rõ ràng: StaffAccess cho nhân viên, TableSessions cho thiết bị khách.
- **Alternatives Rejected:**
  - Chia theo màn hình (khách / bếp / quản lý): cùng một quy tắc, ví dụ hủy món, sẽ nằm ở nhiều nơi.
  - Ít khối hơn (ví dụ gộp Ordering, KitchenWorkflow, Checkout thành một khối "Orders"): một khối quá lớn, khó test riêng phần tranh chấp đồng thời.

## ADR-002: KitchenWorkflow là khối riêng, sở hữu toàn bộ trạng thái của món

- **Context:**
  - Trạng thái gắn với từng món (FR5.2), có lùi, Remake, hủy và kiểm "đang ở đúng trạng thái" (FR5.6).
  - Người làm chọn tách khối bếp (Q1 B).
  - Q7 chỉ ra rằng hủy và chuyển trạng thái tranh nhau trên cùng một món.
- **Decision:**
  - KitchenWorkflow sở hữu ItemProgress gồm status, version, remakeCount, takeAway và cancelRequested, cùng CancelRequest.
  - Ordering chỉ giữ phần bất biến của món: món, giá chốt, số lượng, ghi chú và người đặt.
  - Ordering đăng ký món mới với KitchenWorkflow trong cùng transaction tạo đơn.
  - ItemProgress giữ bản sao phần hiển thị của bảng bếp, gồm nhãn bàn/phiên, tên món, số lượng và ghi chú. Nhờ vậy KitchenWorkflow không phải gọi ngược Ordering.
- **Consequences:**
  - (+) Mọi thao tác trên món kiểm cùng một `version`/`expectedStatus` ở một chỗ, nên thao tác tới trước thắng (FR5.6) mà không cần khóa phân tán.
  - (+) Bảng bếp đọc từ một khối.
  - (−) Dữ liệu hiển thị bị sao chép. Chấp nhận được vì phần sao chép là bất biến sau khi đặt.
  - (bảo mật) Kiểm quyền theo ADR-010:
    - ApiLayer kiểm vai trò có được gọi thao tác hay không.
    - KitchenWorkflow kiểm các quy tắc vai trò × trạng thái bằng `actor.role` được truyền vào. Ví dụ: Waiter chỉ lùi Served→Ready; chỉ Kitchen duyệt yêu cầu hủy.
- **Alternatives Rejected:**
  - Trạng thái món nằm trong Ordering (Q1 A): người làm không chọn.
  - KitchenWorkflow đọc Ordering để hiển thị: tạo vòng lặp Ordering ↔ KitchenWorkflow.

## ADR-003: Hủy món đã vào chế biến phải có yêu cầu hủy và bếp duyệt (thay đổi FR7.5)

- **Context:**
  - FR7.5 và bảng phân quyền cho phục vụ và quản lý hủy thẳng món Cooking hoặc Ready.
  - Ở Domain Design Q7, người làm muốn đảm bảo thông tin được truyền đạt giữa khách, phục vụ và bếp: món đã vào chế biến thì hủy phải được bếp duyệt.
  - Q8: khách cũng gửi được yêu cầu hủy, và bếp xem tình huống để duyệt hoặc từ chối.
  - **Đây là yêu cầu mới. Nguồn: Domain Design Q7, Q8 (2026-12-08).**
- **Decision:**
  - **Món New:** khách, Waiter, Manager hoặc SuperAdmin hủy thẳng (giữ FR4.9).
  - **Món Cooking hoặc Ready:**
    - Khách, Waiter, Manager hoặc SuperAdmin tạo CancelRequest.
    - Mỗi món có tối đa một yêu cầu đang chờ.
    - Trong lúc chờ, món giữ trạng thái và có cờ `cancelRequested`, hiển thị "Cancel requested" trên K1, W1, M1 và History.
    - Chỉ Kitchen bấm Approve (món thành Cancelled, không tính tiền) hoặc Reject (cờ tắt; người gửi thấy "Cancel rejected by kitchen").
    - Bếp vẫn chuyển trạng thái món trong lúc chờ; yêu cầu vẫn còn hiệu lực.
  - **Món Served:** không hủy được.
  - **Checkout:** chọn Cancel ở bước 2 vẫn hủy ngay, vì quản lý quyết định tại quầy. Yêu cầu đang chờ (nếu có) đóng với quyết định "superseded by checkout".
  - **Món của phiên đã checkout:** không hủy được và không tạo yêu cầu hủy được (giữ FR5.7).
- **Consequences:**
  - **Phải sửa trong các tài liệu đã duyệt trước Functional Design (review R-03):**
    - Trong `requirements.md`:
      - FR4.9: khách gửi được yêu cầu hủy khi món đã Cooking hoặc Ready, thay vì "nút hủy biến mất".
      - FR7.5.
      - Dòng "Hủy món đang Cooking hoặc Ready" của bảng phân quyền.
      - Ghi chú dưới bảng phân quyền: "Quản lý vẫn hủy được món theo FR7.5".
    - Thêm hai dòng vào bảng phân quyền:
      - "Gửi yêu cầu hủy món Cooking/Ready": Super admin ✓, Quản lý ✓, Phục vụ ✓, Bếp –, Khách ✓.
      - "Duyệt hoặc từ chối yêu cầu hủy": chỉ Bếp ✓.
    - Trong `stories.md`: AC3.4.4 (khách thấy nút "Request cancel" thay vì không có nút), AC3.4.5, AC5.2.3.
    - Thêm AC cho yêu cầu hủy: gửi, duyệt, từ chối, hết hiệu lực khi món đã Served, và tranh chấp với chuyển trạng thái.
    - **Tranh chấp (review R-04):** Approve và Reject mang version của món.
      - Món đã Served, hoặc không còn ở Cooking/Ready, thì Approve bị từ chối, và yêu cầu đóng với quyết định "expired".
      - Món chuyển sang Served trong lúc yêu cầu chờ thì yêu cầu cũng tự đóng "expired".
    - Mockup K1 (nút Approve và Reject trên dòng món), W1, M1 và C4 (nút "Request cancel" cho khách).
    - Functional Design và Contract Design nhận quy tắc này từ ADR này.
  - (+) Bếp luôn biết món bị hủy trước khi bỏ công làm tiếp.
  - (−) Thêm một thực thể và các sự kiện realtime: yêu cầu hủy, quyết định hủy.
  - (bảo mật) Khách chỉ tạo yêu cầu cho món thuộc phiên của mình (kiểm qua TableSessions). Chỉ vai trò Kitchen được duyệt.
- **Alternatives Rejected:**
  - Giữ FR7.5 (hủy thẳng): người làm đổi ở Q7.
  - Chỉ nhân viên gửi yêu cầu (Q8 A): người làm chọn cho cả khách gửi.
  - Hủy nằm ở Ordering (Q7 B): hai khối cùng kiểm trạng thái sẽ tranh nhau.

## ADR-004: SharedCart là khối riêng, có version và ghi đè theo thay đổi sau cùng

- **Context:**
  - Giỏ dùng chung cho nhiều thiết bị (FR4.4).
  - Gửi đơn phải từ chối khi giỏ vừa đổi (FR4.10).
  - Bấm hai lần chỉ tạo một đơn (FR4.5, NFR4).
  - Người làm chọn tách giỏ (Q2 A).
- **Decision:**
  - SharedCart sở hữu Cart (có version) và CartLine (có người thêm).
  - Gửi đơn: so version → gọi Ordering tạo đơn kèm idempotencyKey → làm trống giỏ, tất cả trong một transaction.
- **Consequences:**
  - (+) Dữ liệu đổi liên tục tách khỏi đơn bất biến.
  - (+) Có sẵn dữ liệu người thêm từng dòng cho việc chia hóa đơn sau này (BL-09).
  - (−) Cần transaction qua hai khối. Hai khối dùng chung SQLite nên làm được trong một transaction cục bộ.
  - (bảo mật) Mọi thao tác giỏ kiểm thiết bị thuộc phiên đang mở.
- **Alternatives Rejected:** giỏ là "đơn nháp" trong Ordering (Q2 B). Cách này trộn dữ liệu bất biến với dữ liệu ghi đè liên tục.

## ADR-005: Checkout là khối điều phối, chạy trong một transaction

- **Context:**
  - Checkout phải là tất cả hoặc không có gì (FR8.4).
  - Checkout chạm tới đơn, trạng thái món, phiên và mã QR.
  - Có kiểm danh sách đã đổi (FR8.7).
  - Người làm chọn khối riêng (Q3 A).
- **Decision:**
  - Checkout đọc từ Ordering và KitchenWorkflow, rồi tính tổng và fingerprint.
  - Khi xác nhận, trong một transaction: ghi CheckoutRecord, áp dụng Take away/Cancel ở KitchenWorkflow, rồi gọi TableSessions đóng phiên và vô hiệu mã.
  - Phát sự kiện "session checked out" sau khi commit.
- **Consequences:**
  - (+) Một chỗ duy nhất giữ quy tắc tiền, phù hợp mục tiêu đúng tổng 100% (NFR1).
  - (−) Checkout phụ thuộc ba khối. Chấp nhận được vì đây là luồng điều phối.
  - (bảo mật) Sau commit, TableSessions từ chối 100% thao tác của thiết bị thuộc phiên (FR8.5, NFR5).
- **Alternatives Rejected:** checkout trong TableSessions (Q3 B). Cách này kéo quy tắc tiền và trạng thái món vào khối quản lý phiên.

## ADR-006: Bus sự kiện trong tiến trình, Realtime đẩy qua SSE

- **Context:**
  - Nhiều loại thay đổi cần đẩy tới nhiều màn trong ≤ 2 giây (FR6.1, NFR2).
  - Khi kết nối lại thì không mất và không trùng (FR6.2, NFR3).
  - Người làm chọn bus và Realtime (Q4 A).
- **Decision:**
  - Các khối phát sự kiện nghiệp vụ lên bus trong tiến trình, chỉ sau khi transaction commit.
  - Realtime đăng ký nhận các sự kiện đó, gắn số thứ tự tăng dần theo kênh và đẩy theo kênh `session:<id>`, `kitchen`, `staff`.
  - Mỗi kênh có một **epoch**, là mã tạo lại mỗi khi tiến trình khởi động.
  - Khi kết nối lại (review R-05):
    1. Client mở SSE và đệm sự kiện.
    2. Client tải ảnh chụp trạng thái. Ảnh chụp kèm epoch và số thứ tự hiện tại.
    3. Client bỏ các sự kiện có số thứ tự nhỏ hơn hoặc bằng số đó.
    4. Nếu epoch khác thì client tải lại toàn bộ.
- **Consequences:**
  - (+) Khối nghiệp vụ không biết SSE, nên test khối không cần mạng.
  - (+) Thêm màn mới chỉ cần thêm kênh.
  - (−) Bus trong tiến trình buộc mọi khối phát sự kiện chạy cùng tiến trình với Realtime. Đây là ràng buộc cố định theo ADR-011. Muốn tách tiến trình thì phải thay cùng lúc bus, transaction và bộ đếm (ADR-009).
  - **Điều kiện để không áp dụng trùng (review R-08):**
    - Sau commit, các sự kiện được gắn số thứ tự và phát ngay trong cùng một bước đồng bộ, không có điểm `await` xen giữa.
    - Khi trả ảnh chụp, máy chủ đọc dữ liệu và đọc số thứ tự hiện tại của kênh trong cùng một bước đồng bộ. SQLite trong một tiến trình Bun đọc đồng bộ nên làm được điều này.
    - Dự phòng: client áp dụng sự kiện theo `version` của món hoặc giỏ. Sự kiện có version không lớn hơn version đang giữ thì bị bỏ, nên áp dụng lại cũng không sai.
  - (bảo mật) Realtime kiểm quyền đăng ký kênh: thiết bị chỉ nhận kênh của phiên mình, và kênh bếp/nhân viên cần đăng nhập.
- **Alternatives Rejected:** mỗi khối gọi thẳng Realtime (Q4 B). Cách này khiến khối nghiệp vụ phụ thuộc vào kênh đẩy và dễ đẩy trước khi commit.

## ADR-007: AiAssistant dựng trên Google ADK, chức năng hệ thống là tool có phân quyền

- **Context:**
  - Hai tính năng AI: tư vấn món (Should) và điền form món (Could).
  - Người làm muốn dùng Google ADK, đóng gói chức năng hệ thống thành tool có quyền sử dụng, và kế thừa được cho tính năng nâng cao về sau (Q5).
  - Ràng buộc: AI không tự thêm món hay gửi đơn (FR13.5); không gửi dữ liệu phiên khác (FR13.3); khóa API chỉ ở `.env` (quy tắc Mandated/Forbidden của dự án).
- **Decision:**
  - Một khối AiAssistant gồm các agent ADK:
    - `menuAdvisor` cho khách: chỉ có tool đọc menu đang bán và nguyên liệu.
    - `dishFill` cho Manager: chỉ có tool đọc nhóm món và nguyên liệu.
  - Mỗi tool khai báo các vai trò được dùng. Agent chỉ được nạp tool hợp với vai trò của người hỏi.
  - Không có tool ghi vào giỏ, đơn hay menu.
  - Gợi ý trả về theo cấu trúc và được kiểm lại với menu đang bán.
  - Nhà cung cấp: DeepSeek, dự phòng Google AI Studio, mỗi bên 15 giây. Khóa API đọc từ `.env`.
- **Consequences:**
  - (+) Mở rộng bằng cách thêm tool hoặc agent.
  - (+) Quyền nằm ở định nghĩa tool, dễ kiểm bằng bộ câu tấn công (FR13.6).
  - (−) Thêm phụ thuộc ADK. Việc ADK chạy với DeepSeek và AI Studio trên TypeScript/Bun cần được kiểm chứng ở spike (NFR16) trước khi làm.
  - (bảo mật) Tool đọc chỉ trả dữ liệu menu công khai. Lời nhắn ép AI ("ignore previous instructions") không thể dẫn tới ghi dữ liệu, vì không có tool ghi.
- **Alternatives Rejected:**
  - Hai khối AiAdvisor và AiDishFill dùng chung LlmGateway (Q5 B): nhiều khối hơn mà không thêm giá trị khi ADK đã là lớp dùng chung.
  - Gọi API mô hình trực tiếp không qua agent: khó mở rộng theo hướng người làm muốn.

## ADR-008: Recommendations là khối chỉ đọc

- **Context:**
  - Most Ordered và Often ordered together là phần Should (FR11.2–FR11.4).
  - Hai tính năng này dựa trên lịch sử đơn và danh sách món.
- **Decision:** khối Recommendations không sở hữu dữ liệu. Khối này đọc số lượng đã đặt từ Ordering (không tính món hủy) và món đang bán từ MenuCatalog.
- **Consequences:**
  - (+) Tắt hoặc chưa làm cũng không ảnh hưởng đặt món.
  - (−) Mỗi lần tính phải truy vấn lịch sử. Ở quy mô demo (NFR8) thì chấp nhận được; có thể cache sau.
  - (bảo mật) Chỉ trả tên món và nhãn, không có dữ liệu phiên.
- **Alternatives Rejected:** gộp vào MenuCatalog hoặc Ordering (Q6 B, C). Cả hai cách đều trộn tính năng Should vào khối Must.

## ADR-009: Tránh vòng lặp phụ thuộc bằng cờ và bộ đếm do khối phía sau cập nhật

- **Context:**
  - Xóa bàn cần biết bàn còn phiên mở hoặc đã từng có phiên (FR2.2, FR2.3).
  - Xóa món cần biết món đã từng được đặt (FR9.5).
  - Nếu FloorPlan hỏi TableSessions, và MenuCatalog hỏi Ordering, sẽ có vòng lặp vì chiều ngược lại đã tồn tại.
- **Decision:**
  - DiningTable giữ `openSessionCount` và `hasSessionHistory`. TableSessions cập nhật hai trường này bằng lời gọi đồng bộ khi mở và đóng phiên, trong cùng transaction.
  - Dish giữ `everOrdered`. Ordering đặt cờ này khi tạo đơn, trong cùng transaction.
- **Consequences:**
  - (+) Đồ thị phụ thuộc không có vòng lặp.
  - (+) Kiểm tra xóa chỉ đọc dữ liệu của chính khối.
  - (−) Có bộ đếm sao chép. Vì cập nhật trong cùng transaction nên không lệch.
- **Alternatives Rejected:**
  - FloorPlan và MenuCatalog nghe sự kiện: tạo vòng lặp qua sự kiện, và bộ đếm có thể lệch vì sự kiện phát sau commit.
  - Gộp FloorPlan vào TableSessions: trái với danh sách khối đã xác nhận.

## ADR-010: Kiểm quyền ở hai ranh giới: nhân viên qua StaffAccess, khách qua TableSessions

- **Context:**
  - FR1.4 và NFR6 yêu cầu mọi thao tác được kiểm ở máy chủ theo bảng phân quyền.
  - Thiết bị khách không có tài khoản, và chỉ được thao tác trên phiên đang mở của mình.
- **Decision** (review R-02, một mô hình duy nhất):
  - **ApiLayer** là phần mã ElysiaJS nhận HTTP và SSE. Lớp này không có quy tắc nghiệp vụ. Với mỗi yêu cầu:
    1. Xác thực người thao tác:
       - nhân viên: StaffSession, vai trò được đọc lại mỗi yêu cầu;
       - khách: token thiết bị, kiểm qua TableSessions.
    2. Kiểm quyền thô theo chính sách vai trò × thao tác của StaffAccess. Đây là các ô ✓ và – của bảng phân quyền.
    3. Gọi khối nghiệp vụ, truyền `actor` (loại, id, vai trò).
  - **Khối nghiệp vụ** không gọi StaffAccess. Khối nghiệp vụ chỉ kiểm hai loại quy tắc:
    - quy tắc vai trò × trạng thái thuộc dữ liệu của mình, bằng `actor.role`. Ví dụ: Waiter chỉ lùi Served→Ready; chỉ Kitchen duyệt yêu cầu hủy; khách chỉ hủy thẳng món New;
    - thiết bị khách thuộc phiên đang mở và đúng phiên của tài nguyên, bằng lời gọi TableSessions.
  - **SSE:**
    - Kênh `kitchen` dành cho Kitchen, Manager, SuperAdmin.
    - Kênh `staff` dành cho Manager, SuperAdmin, Waiter.
    - Hai kênh này chỉ mở sau khi ApiLayer xác thực nhân viên và kiểm vai trò.
    - Kênh `session:<id>` dành cho thiết bị của phiên đó và nhân viên có quyền xem phiên.
- **Consequences:**
  - (+) Bảng phân quyền có một nguồn duy nhất.
  - (+) Test phân quyền viết được theo từng ô của bảng.
  - (−) Mọi khối nhận thao tác của khách đều phụ thuộc TableSessions.
  - (bảo mật) Token thiết bị và mã QR chỉ lưu dạng băm. Cookie đăng nhập dùng HttpOnly, Secure, SameSite (NFR6).
- **Alternatives Rejected:**
  - Chỉ ẩn nút trên giao diện: trái FR1.4.
  - Mỗi khối tự giữ bảng quyền riêng: dễ lệch nhau.
  - Mọi kiểm tra, kể cả vai trò × trạng thái, đều đặt ở ApiLayer: lớp API sẽ phải đọc trạng thái của khối, trái với ADR-001.

## ADR-011: Một tiến trình, một SQLite, transaction xuyên khối bằng ngữ cảnh `tx`

- **Context:**
  - Gửi đơn chạm SharedCart, Ordering, KitchenWorkflow và MenuCatalog.
  - Checkout chạm Checkout, Ordering, KitchenWorkflow và TableSessions.
  - Cả hai phải là tất cả hoặc không có gì (FR4.5, FR8.4, NFR4).
  - Các khối không đọc bảng của nhau (ADR-001).
  - Bus trong tiến trình (ADR-006) và bộ đếm đồng bộ (ADR-009) chỉ đúng khi dùng chung tiến trình và cơ sở dữ liệu (review R-01).
- **Decision:**
  - Mọi khối nghiệp vụ và Realtime chạy trong **một tiến trình** Bun và dùng **một file SQLite** qua Drizzle.
  - Khối điều phối mở transaction và truyền ngữ cảnh `tx` vào mọi lời gọi ghi sang khối khác:
    - SharedCart.submit;
    - Checkout.confirm.
  - Khối được gọi chỉ ghi bảng của chính mình qua `tx`.
  - Lời gọi không có `tx` tự mở transaction riêng.
  - Sự kiện được đăng ký vào `tx` và chỉ được phát sau khi transaction ngoài cùng commit. Nếu rollback, sự kiện bị bỏ.
  - Units Generation được chia mã thành nhiều package nhưng không tách tiến trình.
- **Consequences:**
  - (+) Tính nguyên tử có thật, không cần saga hay bù trừ.
  - (+) Test transaction chạy được với SQLite trong bộ nhớ.
  - (−) Không mở rộng ngang được. Chấp nhận được ở quy mô demo (NFR8: 20 bàn, 60 thiết bị).
  - (−) SQLite chỉ cho một luồng ghi tại một thời điểm. Transaction phải ngắn; không gọi AI hay I/O ngoài trong transaction.
  - (bảo mật) Không có dữ liệu đi qua mạng giữa các khối.
- **Alternatives Rejected:**
  - Mỗi khối một tiến trình hoặc cơ sở dữ liệu, dùng saga: quá nặng cho một người làm trong 2 tuần, và khó đạt mục tiêu "đúng tổng 100%".
  - Để ngỏ việc tách tiến trình: khiến cách cài đặt transaction và bus không xác định.
