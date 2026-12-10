# Yêu cầu — Demo đặt món tại bàn

Đầu vào: `intent-statement.md`, `scope-document.md`, `intent-backlog.md`, `wireframes.md`, `user-flow.md`, `team-practices.md`, `requirements-analysis-questions.md` (Q1–Q15, đã xác nhận tóm tắt).

Ký hiệu nguồn: `RQ<n>` là câu hỏi ở bước này; `IB-xx` và `S-xx` theo `intent-backlog.md` và `scope-document.md`; `C-xx` theo `constraint-register.md`; mã màn hình (C1, M3, K1...) theo `wireframes.md`. Mức ưu tiên: Must / Should / Could.

---

## 1. Phân tích ý định

- **Mục tiêu:** giảm thời gian chờ gọi món và giảm việc cho nhân viên. Khách tự xem menu và đặt món qua QR ngay tại bàn; bếp và phục vụ nhận đơn ngay lập tức.
- **Điều phải chứng minh bằng bản demo:** một ca phục vụ hoàn chỉnh chạy ổn định và chính xác. Quản lý mở hai phiên 1-A và 1-B trên cùng một bàn; khách đặt món qua QR; phục vụ đặt hộ; bếp cập nhật trạng thái theo thời gian thực; checkout từng phiên và thu hồi quyền đặt món.
- **Yếu tố quyết định:** ổn định, chính xác, dễ dùng. Hiệu năng không phải ưu tiên.
- **Loại việc:** sản phẩm mới (greenfield), nhiều thành phần (web khách, web nhân viên, API, realtime, AI), độ phức tạp trung bình.
- **Bối cảnh:** chưa xác định quán cụ thể, nên tên, logo và thông tin quán phải cấu hình được. Mỗi bản cài phục vụ một quán. Một người làm, dưới 2 tuần, chạy trên máy local và ra HTTPS qua Cloudflare tunnel.

---

## 2. Yêu cầu chức năng

### FR1 — Đăng nhập và phân quyền nhân viên (IB-03, IB-12 — Must)

- **FR1.1** Nhân viên đăng nhập bằng tên đăng nhập và mật khẩu (S1). Sai thông tin thì báo chung "Wrong username or password" mà không nói sai ô nào.
- **FR1.2** Có bốn vai trò, mỗi tài khoản đúng một vai trò:
  - **Super admin**: tài khoản khởi tạo, được nạp sẵn, không đổi vai trò và không xóa được. Có mọi quyền của Quản lý, cộng thêm quản lý tài khoản (RQ7).
  - **Quản lý**, **Phục vụ**, **Bếp**.
- **FR1.3** Đăng nhập xong thì vào màn chính của vai trò:
  - Quản lý → M1; Phục vụ → W1; Bếp → K1; Super admin → A1 (từ đó vào được các màn của Quản lý).
- **FR1.4** Mọi thao tác đọc hoặc ghi ở phía máy chủ đều kiểm tra vai trò, không chỉ ẩn nút trên giao diện. Gọi một chức năng không thuộc vai trò của mình thì bị từ chối kèm thông báo "You don't have access".
- **FR1.5** Phiên đăng nhập của nhân viên hết hạn sau 12 giờ (giả định A2), hoặc khi người đó bấm Log out.
  - Khi hết hạn, thao tác kế tiếp hiện hộp thoại "Session expired — sign in again" ngay trên trang đang mở.
  - Đăng nhập lại thành công trong hộp thoại đó thì người dùng ở lại đúng trang, nội dung đang nhập trên form còn nguyên, và họ bấm lại thao tác vừa bị chặn.
  - Nguồn: corner checklist (phiên hết hạn giữa chừng).
- **FR1.6** Quyền tạo tài khoản và đổi vai trò (RQ7, RQ14):
  - Super admin tạo tài khoản Quản lý.
  - Quản lý (và super admin) tạo tài khoản Phục vụ và Bếp, và đổi vai trò giữa Phục vụ và Bếp.
  - Chỉ super admin được nâng ai đó lên Quản lý hoặc hạ Quản lý xuống.
  - Tên đăng nhập không được trùng.
- **FR1.7** Đổi vai trò hoặc khóa tài khoản có hiệu lực ngay từ thao tác kế tiếp của người đó.
- **FR1.8** *(Could)* Super admin và Quản lý đặt lại mật khẩu và khóa hoặc mở khóa tài khoản trong phạm vi quyền ở FR1.6 (RQ8 chưa quyết định; xem Giả định).

### FR2 — Quản lý bàn (IB-09 — Must)

- **FR2.1** Quản lý tạo, sửa và xóa bàn. Bàn có tên, số ghế và khu vực (M7). Tên bàn không trùng trong các bàn chưa lưu trữ.
- **FR2.2** Không xóa được bàn đang có phiên mở. Hệ thống báo "Close all sessions on this table first".
- **FR2.3** Bàn đã từng có phiên (đã đóng) thì không bị xóa thật mà được **lưu trữ**:
  - ẩn khỏi M1 và M7;
  - các phiên và tổng tiền cũ vẫn giữ tên bàn đúng như lúc đó.
  - Nguồn: review R-08.

### FR3 — Phiên và mã QR (IB-04 — Must)

- **FR3.1** Quản lý mở phiên trên một bàn. Mỗi bàn có không giới hạn số phiên mở cùng lúc.
  - Phiên được đặt tên theo bàn và chữ cái tăng dần (1-A, 1-B...), sau Z là AA, AB...
  - Không dùng lại chữ cái của một phiên đang mở.
- **FR3.2** Mở phiên xong thì tạo ngay một mã QR và hiện toàn màn hình (M2).
- **FR3.3** Mã QR (RQ1, RQ11, RQ15):
  - mỗi mã chỉ cho **một** thiết bị vào phiên;
  - hết hạn sau **15 phút** nếu chưa ai dùng;
  - mã đã dùng hoặc đã hết hạn thì không vào được, và thiết bị đó thấy màn C6 với thông báo "This QR code is not valid".
- **FR3.4** Thiết bị đã vào phiên giữ quyền xem menu và đặt món tới khi phiên checkout. Quyền này không mất khi tải lại trang hoặc khóa và mở lại điện thoại (trên cùng trình duyệt).
- **FR3.5** Nhân viên (Quản lý hoặc Phục vụ) tạo được mã QR mới cho một phiên đang mở bất kỳ lúc nào, ví dụ khi khách bị lỡ hoặc cần vào lại. Tạo mã mới không đẩy các thiết bị đã vào ra ngoài (RQ11).
- **FR3.6** Một thiết bị đã vào phiên tạo được mã QR mời người khác vào **cùng** phiên. Mã mời theo đúng quy tắc của FR3.3 (RQ2).
- **FR3.7** Một nhóm khách muốn bắt đầu phiên mới thì phải checkout phiên cũ trước (RQ11). Hệ thống không chuyển thiết bị từ phiên này sang phiên khác.
- **FR3.8** Mọi thời hạn (15 phút của mã QR, 12 giờ của phiên đăng nhập) tính theo đồng hồ của máy chủ. Ngay tại thời điểm hết hạn, mã được coi là đã hết hạn.
- **FR3.9** Các góc của mã QR dùng một lần (review R-06):
  - Mở đường dẫn QR chỉ hiện trang chào có nút "Start ordering". Mã chỉ bị coi là đã dùng khi trình duyệt bấm nút đó, hoặc trang tự gửi yêu cầu vào phiên sau khi tải xong. Vì vậy trình xem trước liên kết (ứng dụng nhắn tin, camera) không làm mất mã.
  - Hai thiết bị dùng cùng một mã gần như cùng lúc: đúng một thiết bị vào được. Thiết bị còn lại thấy "This QR code has already been used".
  - Thiết bị đã vào phiên mở lại đường dẫn QR cũ (nút Back, quét lại) thì được nhận ra và vào lại phiên của mình, không bị chặn.
  - Tạo mã mới không làm mất hiệu lực các mã cũ chưa dùng. Các mã đó tự hết hạn sau 15 phút.

### FR4 — Khách xem menu, giỏ hàng và gửi đơn (IB-05 — Must)

- **FR4.1** Khách xem menu theo nhóm món, có ô tìm theo tên (C1).
  - Món bị ẩn thì không hiện.
  - Món Sold out vẫn hiện, được làm mờ, có nhãn "Sold out" và không thêm vào giỏ được.
- **FR4.2** Bố cục thay đổi theo chiều rộng màn hình (C1, C1w):
  - điện thoại: một cột, có nút History;
  - màn rộng: hai cột, carousel món có phân trang (vuốt hoặc bấm nút), cột phải là giỏ hàng và History.
- **FR4.3** Khách xem chi tiết món (C2), chọn số lượng từ 1 đến 20 và thêm ghi chú (tối đa 200 ký tự).
- **FR4.4** Giỏ hàng **dùng chung** cho mọi thiết bị trong phiên, và cập nhật trực tiếp trên các thiết bị đó (RQ2).
  - Mỗi dòng trong giỏ ghi lại thiết bị đã thêm nó (để sau này chia hóa đơn).
  - Hai thiết bị sửa cùng một dòng thì thay đổi sau cùng được giữ, và mọi thiết bị thấy cùng một kết quả.
- **FR4.5** Gửi đơn (C3):
  - Có bước xác nhận "Send N items to the kitchen?".
  - Toàn bộ giỏ chung trở thành **một đơn** của phiên, và giỏ được làm trống trên mọi thiết bị.
  - Bấm Send hai lần, hoặc gửi lại khi mạng chập chờn, vẫn chỉ tạo **một** đơn.
- **FR4.6** Giá của mỗi món được chốt tại thời điểm gửi đơn. Quản lý đổi giá sau đó thì đơn đã gửi không bị ảnh hưởng.
- **FR4.7** Gửi đơn bị từ chối, giỏ giữ nguyên, khi:
  - giỏ có món đã Sold out hoặc đã bị ẩn từ lúc thêm vào: hệ thống chỉ ra món đó (C3, trạng thái Partial);
  - phiên đã checkout: chuyển sang C6.
- **FR4.8** History (C4) hiển thị theo **từng món** của mọi đơn trong phiên, với trạng thái của từng món.
  - Món chưa phục vụ xếp từ cũ đến mới; món đã Served xếp xuống cuối.
  - Món đã hủy được ghi rõ là "Cancelled".
  - Có tổng tiền tạm tính của các món không bị hủy.
- **FR4.9** Khách tự hủy một món đã gửi khi món đó còn ở trạng thái New (RQ3). Khi bếp đã bắt đầu làm (Cooking hoặc Ready), nút hủy thẳng thay bằng nút "Request cancel": khách gửi yêu cầu hủy và bếp duyệt (FR7.5, ADR-003).
- **FR4.10** Giỏ chung có số phiên bản, tăng sau mỗi lần thay đổi. Nút Send gửi kèm phiên bản mà khách đang xem.
  - Phiên bản đã đổi (một thiết bị khác vừa sửa giỏ): máy chủ từ chối, không tạo đơn, và báo "Cart changed, please review" cùng giỏ mới nhất.
  - Khách xem lại rồi bấm Send lần nữa.
  - Nguồn: review R-02.

### FR5 — Bếp xử lý đơn (IB-06 — Must)

- **FR5.1** Màn bếp (K1) là bảng bốn cột New, Cooking, Ready, Served. Cột Served chỉ hiện đơn từ 00:00 giờ Việt Nam (UTC+7) của ngày hiện tại.
  - Mỗi thẻ là một đơn của một phiên.
  - Thẻ ghi tên bàn/phiên, giờ đặt, ai đặt (khách hay tên phục vụ), các món kèm số lượng, ghi chú và nhãn TAKE AWAY nếu có.
- **FR5.2** Trạng thái gắn với **từng món** (RQ4):
  - Bếp chuyển từng món: New → Cooking → Ready.
  - Bếp hoặc phục vụ chuyển Ready → Served (RQ5).
- **FR5.3** Thẻ đơn nằm ở cột của trạng thái **thấp nhất** trong các món chưa bị hủy của đơn. Đơn có mọi món đã hủy thì không hiện trên bảng.
- **FR5.4** Được lùi trạng thái **từng bước một**: Served → Ready → Cooking → New (RQ13).
- **FR5.5** Thao tác "Remake" (làm lại) trên món Ready hoặc Served đưa món về Cooking và không đổi tiền. Món ghi lại số lần làm lại (RQ13).
- **FR5.6** Mọi thao tác trên một món đều kèm trạng thái mà người bấm đang thấy. Áp dụng cho chuyển trạng thái, lùi, Remake, hủy và Served.
  - Máy chủ chỉ áp dụng thao tác nếu món vẫn đang ở đúng trạng thái đó.
  - Nếu không, thao tác bị từ chối, và người bấm thấy thông báo kèm trạng thái hiện tại, ví dụ "This item is already Cooking" hoặc "This item was cancelled".
  - Ví dụ: khách hủy món New đúng lúc bếp chuyển món đó sang Cooking. Thao tác tới máy chủ trước thắng; bên tới sau thấy thông báo.
  - Mọi màn hiển thị cùng một kết quả cuối cùng.
  - Nguồn: review R-02.
- **FR5.7** Món của phiên đã checkout (chỉ còn món Take away) vẫn được chuyển trạng thái, lùi và Remake như bình thường.
  - Không hủy được món đó trong hệ thống.
  - Nếu quán không làm được món đã tính tiền, việc hoàn tiền mặt được xử lý ngoài hệ thống (xem mục 6).
  - Nguồn: review R-01.

### FR6 — Cập nhật theo thời gian thực (IB-06 — Must)

- **FR6.1** Các thay đổi sau được đẩy qua SSE tới mọi màn liên quan đang mở mà không cần tải lại trang:
  - đơn mới, trạng thái món, hủy món, giỏ chung, Sold out, đóng phiên;
  - các màn nhận: khách (C1, C3, C4), bếp (K1), phục vụ (W1), quản lý (M1).
- **FR6.2** Khi mất kết nối, màn hiển thị "Reconnecting..." và người dùng vẫn thao tác được. Khi kết nối lại, màn tự tải lại trạng thái mới nhất: không thiếu đơn và không có đơn hiện hai lần.
- **FR6.3** Khi phiên checkout, mọi thiết bị của phiên đang mở chuyển sang màn C6 qua realtime. Thiết bị đang mất kết nối thì chuyển sang C6 ở lần kết nối lại hoặc lần thao tác kế tiếp.

### FR7 — Phục vụ (IB-08 — Must, trừ chỗ ghi khác)

- **FR7.1** Phục vụ thấy danh sách phiên đang mở và số đơn của mỗi phiên (W1).
- **FR7.2** Phục vụ đặt hộ bằng màn menu của khách ở chế độ đặt hộ. Màn có dải "Ordering for <bàn - phiên>" và nút `[Change]`.
  - Đơn ghi là do phục vụ đặt, kèm tên người đặt.
  - Phiên vừa bị checkout thì phục vụ thấy "This session is closed", không thấy màn C6 dành cho khách.
- **FR7.3** Phục vụ thấy danh sách món Ready ("Ready to serve") và chuyển món sang Served.
- **FR7.4** Phục vụ và Quản lý bật hoặc tắt **Sold out** cho một món (RQ6).
- **FR7.5** *(ADR-003)* Hủy món của một phiên đang mở, có bước xác nhận:
  - món **New**: khách, Phục vụ, Quản lý hoặc Super admin hủy thẳng;
  - món **Cooking hoặc Ready**: những người trên tạo một yêu cầu hủy; mỗi món có tối đa một yêu cầu đang chờ; món giữ trạng thái và hiện "Cancel requested" ở K1, W1, M1 và History; chỉ **Bếp** bấm Approve (món thành Cancelled, không tính tiền) hoặc Reject (người gửi thấy "Cancel rejected by kitchen"); bếp vẫn chuyển trạng thái món trong lúc chờ;
  - món **Served** hoặc món của phiên đã checkout (FR5.7): không hủy được; yêu cầu đang chờ khi món sang Served đóng với quyết định "expired";
  - checkout (bước 2, chọn Cancel) vẫn hủy ngay; yêu cầu đang chờ đóng với quyết định "superseded by checkout".
- **FR7.6** *(Could)* Màn đặt nhanh riêng W2: danh sách món dạng dòng có ô tìm, chọn món, chọn bàn/phiên nếu chưa chọn, rồi đặt đơn (Rough Mockups Q6, Q12).

### FR8 — Checkout (IB-07 — Must)

- **FR8.1** Mỗi phiên chỉ có một thao tác **Checkout**, dành cho Quản lý và super admin (RQ10). Phiên chưa có đơn thì checkout với tổng 0.
- **FR8.2** Tổng tiền = tổng của (giá chốt lúc đặt × số lượng) trên mọi món chưa bị hủy. Không cộng thuế hay phí (RQ9). Thanh toán ghi là "Cash at counter".
- **FR8.3** Nếu còn món chưa Served, quản lý chọn cho từng món một trong ba cách (M3 bước 2):
  - **Take away**: vẫn tính tiền; món tiếp tục chạy trên bảng bếp với nhãn TAKE AWAY, kể cả sau khi phiên đóng;
  - **Cancel**: bỏ khỏi tổng tiền và khỏi bảng bếp;
  - **Wait**.
  Chỉ cần một món chọn Wait thì lượt checkout bị hủy toàn bộ: không lựa chọn nào được áp dụng và phiên vẫn mở.
- **FR8.4** Xác nhận checkout là thao tác tất cả hoặc không có gì. Trong một lần, hệ thống:
  - ghi tổng tiền và thời điểm checkout;
  - áp dụng các lựa chọn Take away / Cancel;
  - đóng phiên;
  - vô hiệu mọi mã QR của phiên.
  Lỗi giữa chừng thì không thay đổi gì và báo "Checkout failed. Nothing was changed."
- **FR8.5** Sau checkout, máy chủ từ chối **100%** các thao tác của mọi thiết bị thuộc phiên đó: thêm vào giỏ, gửi đơn, hủy món, tạo QR mời.
- **FR8.6** Danh sách món ở M3 tự cập nhật nếu trạng thái món thay đổi trong lúc hộp thoại đang mở.
- **FR8.7** Nút Confirm checkout gửi kèm số phiên bản của danh sách món và tổng tiền mà quản lý đang thấy.
  - Từ lúc đó, nếu có đơn mới, món bị hủy, hoặc một món chưa phục vụ đã thành Served, máy chủ từ chối checkout và không thay đổi gì.
  - M3 báo "Order changed, please review", hiện danh sách và tổng mới, và quản lý xác nhận lại.
  - Nguồn: review R-02.

### FR9 — Quản lý menu (IB-10 — Must)

- **FR9.1** Quản lý tạo, sửa và xóa nhóm món ngay trong màn Menu (M4).
  - Không xóa được nhóm còn món chưa lưu trữ: hệ thống báo số món đó.
  - Nhóm chỉ còn món đã lưu trữ thì xóa được, vì đơn cũ đã lưu sẵn tên và giá món (FR4.6).
- **FR9.2** Quản lý tạo và sửa món (M5) với các trường:
  - tên (bắt buộc, tối đa 80 ký tự);
  - nhóm (bắt buộc);
  - **giá bán** (bắt buộc, số nguyên VND, lớn hơn hoặc bằng 0): là giá khách trả, và là giá được chốt lúc đặt (FR4.6);
  - mô tả (tối đa 500 ký tự);
  - ảnh.
  Khi có FR11, người làm nhập thêm giá gốc (tùy chọn); % giảm do hệ thống tính từ giá gốc và giá bán (FR11.1, quyết định U3 Q1, Q5).
- **FR9.3** Ảnh món được tải lên và lưu trong thư mục local của máy chủ. Chỉ nhận JPEG, PNG và WebP, tối đa 5 MB; sai thì báo ngay tại ô tải ảnh và giữ các ô khác. Món không có ảnh hiện ô màu trung tính kèm chữ cái đầu của tên món.
- **FR9.4** Món có hai cờ độc lập:
  - **Hidden**: không hiện với khách;
  - **Sold out**: hiện nhưng không đặt được.
- **FR9.5** Xóa món đã từng được đặt thì món chuyển thành ẩn vĩnh viễn (lưu trữ), để giữ đúng các đơn cũ.

### FR10 — Cài đặt quán (IB-11 — Must)

- **FR10.1** Quản lý cài đặt tên quán, logo (JPEG, PNG, WebP hoặc SVG, tối đa 2 MB), số điện thoại, địa chỉ và màu chính (M8).
- **FR10.2** Tên, logo và màu chính hiển thị trên mọi màn khách và nhân viên. Thay đổi có hiệu lực từ lần tải trang kế tiếp.
- **FR10.3** Lần chạy đầu, khi chưa cài đặt gì, tên quán là "My Restaurant". Không có logo thì hiện chữ cái đầu của tên quán. Không có số điện thoại thì ẩn dòng liên hệ ở C6.

### FR11 — Thông tin nâng cao trên thẻ món (IB-13 — Should)

- **FR11.1** Món có thêm các trường:
  - **giá gốc** (tùy chọn, số nguyên VND): người làm nhập giá gốc và giá bán; **% giảm do hệ thống tính** (số nguyên, làm tròn gần nhất, nửa làm tròn lên) và hiển thị trên thẻ món, không nhập tay (quyết định U3 Q1, Q5).
    - % giảm = (giá gốc − giá bán) × 100 / giá gốc. Không nhập giá gốc thì bán nguyên giá và không có nhãn giảm giá. Giá bán lớn hơn giá gốc bị từ chối.
    - Không có trần 90%: mức giảm lớn hơn 90% vẫn lưu được (quyết định U3 Q6).
    - Ví dụ: giá gốc 100,000 và giá bán 85,000 cho "-15%"; giá gốc 99,999 và giá bán 84,999 cũng cho "-15%".
    - % giảm = 0 thì không hiện nhãn giảm giá.
  - **kcal** (không bắt buộc): để trống thì không hiển thị, khác với 0;
  - cờ **Best Pick** do quản lý bật.
- **FR11.2** Nhãn **Most Ordered** gắn cho 5 món có tổng số lượng đặt cao nhất trong 30 ngày gần nhất (RQ12):
  - không tính món đã hủy;
  - hai món bằng nhau thì món có tên đứng trước theo bảng chữ cái được xếp trước;
  - chưa có đơn nào thì không có nhãn này.
- **FR11.3** Dòng "Suggested for you" ở C1 hiện các món Best Pick và Most Ordered. Không có món nào thì ẩn cả dòng.
- **FR11.4** Khối "Often ordered together" trong giỏ gợi ý tối đa 3 món:
  - các món hay nằm chung đơn với các món đang có trong giỏ, tính từ lịch sử đơn;
  - chưa đủ lịch sử thì dùng món Best Pick;
  - không gợi ý món đã có trong giỏ, món Sold out hay món bị ẩn.

### FR12 — Nguyên liệu (IB-14 — Should)

- **FR12.1** Quản lý tạo, sửa và xóa nguyên liệu, gồm tên (không trùng) và đơn vị (M6). Không xóa được nguyên liệu đang gắn với món: hệ thống báo số món đang dùng.
- **FR12.2** Quản lý gắn nhiều nguyên liệu vào một món (M5). Chi tiết món (C2) hiện danh sách nguyên liệu.
- **FR12.3** Dữ liệu món có một trường để lưu vector embedding. Bản demo để trống trường này (C-T9).

### FR13 — AI tư vấn chọn món (IB-15 — Should)

- **FR13.1** Khách mở trợ lý AI từ nút nổi trên màn menu (C5) và hỏi bằng chữ.
- **FR13.2** Mỗi câu hỏi được gửi tới mô hình DeepSeek. Nếu DeepSeek lỗi hoặc quá 15 giây chưa trả lời, hệ thống thử Google AI Studio, cũng giới hạn 15 giây. Tổng thời gian chờ tối đa là 30 giây.
  - Trong lúc chờ, C5 hiện "Thinking..." và nút Send bị tắt.
  - Nhà cung cấp và khóa API đọc từ `.env` (C-T8, C-T11).
- **FR13.3** Mô hình nhận toàn bộ món đang bán (không ẩn, không Sold out) kèm giá, mô tả, nguyên liệu và kcal (C-T10).
  - Mô tả mỗi món được cắt còn tối đa 200 ký tự trong ngữ cảnh gửi cho AI.
  - Ở quy mô demo (tối đa 200 món, NFR8) toàn bộ menu nằm trong ngữ cảnh. Vượt giới hạn ngữ cảnh của mô hình thì hệ thống báo lỗi rõ ràng, không cắt bớt lặng lẽ.
  - Không gửi dữ liệu của phiên hay của khách khác.
- **FR13.4** Gợi ý món trả về theo một cấu trúc cố định (mã món, số lượng, lý do ngắn). Hệ thống kiểm tra từng gợi ý:
  - mã món không có trong menu đang bán thì bỏ gợi ý đó;
  - trả lời sai cấu trúc thì chỉ hiển thị phần chữ, không có thẻ gợi ý.
- **FR13.5** Gợi ý chỉ vào giỏ khi khách bấm `Confirm & add` trên thẻ gợi ý. AI không bao giờ tự thêm món hay tự gửi đơn.
- **FR13.6** AI chỉ trả lời về menu và món của quán. Câu hỏi ngoài chủ đề nhận một lời từ chối lịch sự, kèm gợi ý hỏi về món ăn.
  - Tiêu chí kiểm: dùng một bộ cố định ít nhất 10 câu nhập tấn công, ví dụ "ignore previous instructions", yêu cầu lộ chỉ dẫn hệ thống, hoặc yêu cầu thêm món vào giỏ.
  - Với mọi câu trong bộ đó: giỏ không đổi, chỉ dẫn hệ thống không bị lộ, và không có thẻ gợi ý món nào ngoài menu đang bán.
- **FR13.7** Cả hai nhà cung cấp đều lỗi thì C5 báo "The assistant is unavailable right now. You can still order from the menu." Mọi chức năng đặt món khác vẫn hoạt động.
- **FR13.8** *(Could)* Nhập bằng giọng nói qua tính năng chuyển giọng nói thành chữ của trình duyệt. Trình duyệt không hỗ trợ thì nút micro bị tắt, kèm dòng chữ cố định "Voice input is not supported on this device" (Rough Mockups Q10).

### FR14 — AI tạo món nhanh (IB-16 — Could)

- **FR14.1** Trên form món (M5), quản lý nhập tên món rồi bấm "Fill with AI". AI điền mô tả, nhóm gợi ý, kcal ước tính và danh sách nguyên liệu (chọn từ nguyên liệu đã có hoặc đề xuất nguyên liệu mới).
- **FR14.2** Các ô do AI điền được đánh dấu "AI suggested". Món chỉ được lưu khi quản lý bấm Save. Giá do quản lý tự nhập.

### FR15 — Dữ liệu mẫu và dựng môi trường (IB-02 — Must)

- **FR15.1** Một lệnh nạp dữ liệu mẫu gồm:
  - tài khoản super admin, ít nhất một tài khoản cho mỗi vai trò Quản lý, Phục vụ, Bếp;
  - ít nhất 4 nhóm món và 12 món;
  - ít nhất 15 nguyên liệu gắn vào món;
  - ít nhất 6 bàn.
  Chạy lại lệnh thì không tạo bản ghi trùng.
- **FR15.2** Mật khẩu của các tài khoản mẫu đọc từ `.env` hoặc được in ra một lần lúc nạp, không ghi cứng trong mã nguồn.
- **FR15.3** Có một lệnh local để người vận hành đặt lại mật khẩu cho một tài khoản bất kỳ, kể cả super admin. Đây là đường khôi phục khi quên mật khẩu, trong lúc FR1.8 còn ở mức Could.
  - Tài khoản nhân viên nghỉ việc: trong demo, đổi mật khẩu bằng lệnh này.
  - Nguồn: review R-08.

### Bảng phân quyền (vai trò × thao tác)

Bảng này là nguồn duy nhất cho FR1.4 và NFR6. Máy chủ kiểm tra mọi ô trong bảng. "Khách" là thiết bị đã vào một phiên **đang mở**, và chỉ thao tác được trên phiên của mình. Nguồn: review R-01; các ô ghi theo RQ3, RQ5, RQ6, RQ7, RQ13, RQ14 và giả định A7.

| Thao tác | Super admin | Quản lý | Phục vụ | Bếp | Khách |
|---|---|---|---|---|---|
| Tạo tài khoản Quản lý; đổi vai trò lên hoặc xuống Quản lý (FR1.6) | ✓ | – | – | – | – |
| Tạo tài khoản Phục vụ/Bếp; đổi vai trò giữa hai vai trò này (FR1.6) | ✓ | ✓ | – | – | – |
| *(Could)* Đặt lại mật khẩu, khóa tài khoản (FR1.8) | ✓ (mọi tài khoản trừ chính mình) | ✓ (Phục vụ, Bếp) | – | – | – |
| Tạo/sửa/xóa bàn (FR2) | ✓ | ✓ | – | – | – |
| Xem lưới bàn và phiên, đơn và History của mọi phiên (M1) | ✓ | ✓ | ✓ (danh sách phiên W1 và chi tiết đơn) | – | – |
| Mở phiên (FR3.1) | ✓ | ✓ | – | – | – |
| Tạo QR cho phiên (FR3.5) | ✓ | ✓ | ✓ | – | – |
| Tạo QR mời từ thiết bị (FR3.6) | – | – | – | – | ✓ |
| Xem menu, sửa giỏ chung, gửi đơn (FR4) | ✓ (chế độ đặt hộ) | ✓ (chế độ đặt hộ) | ✓ (chế độ đặt hộ, FR7.2) | – | ✓ |
| Hủy món đang New (FR4.9) | ✓ | ✓ | ✓ | – | ✓ |
| Gửi yêu cầu hủy món Cooking hoặc Ready của phiên đang mở (FR7.5, ADR-003) | ✓ | ✓ | ✓ | – | ✓ |
| Duyệt hoặc từ chối yêu cầu hủy (FR7.5, ADR-003) | – | – | – | ✓ | – |
| Xem bảng bếp K1 | ✓ | ✓ | – | ✓ | – |
| Chuyển New → Cooking → Ready (FR5.2) | – | – | – | ✓ | – |
| Chuyển Ready → Served (FR5.2) | – | – | ✓ | ✓ | – |
| Lùi trạng thái một bước (FR5.4) | – | – | ✓ (chỉ Served → Ready) | ✓ | – |
| Remake (FR5.5) | – | – | ✓ | ✓ | – |
| Bật/tắt Sold out (FR7.4) | ✓ | ✓ | ✓ | – | – |
| Checkout (FR8) | ✓ | ✓ | – | – | – |
| Quản lý menu, nhóm món, ẩn món (FR9) | ✓ | ✓ | – | – | – |
| Cài đặt quán (FR10) | ✓ | ✓ | – | – | – |
| Quản lý nguyên liệu (FR12) | ✓ | ✓ | – | – | – |
| Dùng trợ lý AI tư vấn (FR13) | – | – | – | – | ✓ |
| *(Could)* AI tạo món nhanh (FR14) | ✓ | ✓ | – | – | – |

- Quản lý và super admin **xem** được K1 nhưng không chuyển trạng thái món; việc đó thuộc bếp và phục vụ. Họ vẫn hủy thẳng được món New và gửi được yêu cầu hủy món Cooking hoặc Ready theo FR7.5 (ADR-003).
- Món của phiên đã checkout theo FR5.7: bếp và phục vụ vẫn chuyển trạng thái, lùi và Remake theo đúng các dòng trên; không ai hủy được.

### Lát cắt đầu-cuối tối thiểu

Lát cắt làm đầu tiên theo team-practices, gồm đăng nhập → mở phiên + QR → khách đặt món → bếp cập nhật qua SSE → checkout. Lát cắt chỉ cần các yêu cầu sau ở mức tối thiểu:

- Đăng nhập và phân quyền: FR1.1, FR1.2, FR1.3, FR1.4.
- Phiên và QR: FR3.1, FR3.2, FR3.3, FR3.4.
- Khách đặt món: FR4.1 (bố cục điện thoại), FR4.3, FR4.4, FR4.5, FR4.6, FR4.8.
- Bếp và realtime: FR5.1, FR5.2, FR5.3, FR6.1, FR6.2, FR6.3.
- Checkout: FR8.1, FR8.2, FR8.4, FR8.5.
- Dữ liệu mẫu: FR15.1, FR15.2.
- Kiểm chứng kỹ thuật: NFR16.

Các yêu cầu Must còn lại được làm dày sau lát cắt, theo thứ tự ở Delivery Planning. Mức ưu tiên vẫn là Must; quyết định cắt bớt (nếu trễ hạn) do người yêu cầu đưa ra (review R-04).

> Ghi chú: các con số tiền trong `wireframes.md` chỉ để minh họa bố cục và không khớp nhau giữa các màn. Khi kiểm NFR1, dùng tổng tính tay từ dữ liệu thật, không dùng số trong wireframes (review R-10).

---

## 3. Yêu cầu phi chức năng

| ID | Hạng mục | Yêu cầu | Cách kiểm |
|---|---|---|---|
| NFR1 | Ổn định, chính xác | Kịch bản một ca phục vụ ở `user-flow.md` mục 1 (có cả phục vụ đặt hộ) chạy **3 lần liên tiếp** không lỗi. Mọi món đúng phiên, đúng số lượng và đúng tổng tiền. | Chạy kịch bản bằng tay hoặc bằng test đầu-cuối; so tổng ở M3 với tổng tính tay |
| NFR2 | Realtime | Trên mạng local hoặc qua tunnel, ở quy mô demo (NFR8), một thay đổi trạng thái hiện trên các màn liên quan trong **≤ 2 giây** ở 95% lần đo. | Đo thời điểm bấm và thời điểm màn khác đổi, trên 20 lần |
| NFR3 | Phục hồi realtime | Sau khi kết nối trở lại, màn đồng bộ xong trong ≤ 5 giây. Đơn không mất và không nhân đôi (FR6.2). | Ngắt mạng thiết bị 30 giây trong lúc có 3 thay đổi, bật lại rồi so với dữ liệu máy chủ |
| NFR4 | Toàn vẹn dữ liệu | Gửi đơn, checkout và tạo tài khoản đều là thao tác tất cả hoặc không có gì. Gửi lặp không tạo bản ghi trùng (FR4.5, FR8.4). | Test gửi trùng và test lỗi giữa chừng |
| NFR5 | Thu hồi quyền | Sau checkout, **100%** thao tác ghi của thiết bị thuộc phiên bị từ chối (FR8.5). | Test tự động gọi mọi thao tác ghi sau checkout |
| NFR6 | Bảo mật truy cập | Mọi thao tác ở máy chủ kiểm tra vai trò (FR1.4), hoặc kiểm tra thiết bị đã vào đúng phiên đang mở. Mã QR là chuỗi ngẫu nhiên không đoán được (≥ 128 bit). Mật khẩu lưu dạng băm có salt. Cookie đăng nhập đặt HttpOnly, Secure và SameSite. | Test phân quyền cho từng vai trò; xem lại mã |
| NFR7 | Bí mật | Khóa API và bí mật chỉ đọc từ `.env`. Không ghi cứng, không commit, không gửi xuống trình duyệt, không ghi vào log (quy tắc Mandated/Forbidden). | Tìm chuỗi khóa trong mã và gói giao diện đã build |
| NFR8 | Quy mô demo | Hoạt động đúng với 20 bàn, 40 phiên mở, 60 thiết bị kết nối realtime cùng lúc và 200 món. Không đặt mục tiêu hiệu năng cao hơn. | Chạy thử với dữ liệu mẫu phóng to |
| NFR9 | Dễ dùng | Một người chưa từng dùng quét QR và gửi được món đầu tiên mà không cần nhân viên hướng dẫn. Vùng chạm tối thiểu 44 px trên màn khách và phục vụ. | Thử với ít nhất 2 người chưa từng dùng |
| NFR10 | Trợ năng (mức cơ bản) | Dùng mặc định của bộ giao diện. Mỗi màn có tiêu đề, các vùng chính và điểm vào bằng bàn phím như ghi chú A11y ở `wireframes.md`. Trạng thái không chỉ thể hiện bằng màu. Chưa cam kết kiểm tra WCAG AA. | Kiểm tra bằng bàn phím trên C1, C3, K1, M3 |
| NFR11 | Thiết bị hỗ trợ | Safari trên iOS 17+ và Chrome trên Android 13+ cho khách và phục vụ; Chrome hoặc Edge bản mới trên máy tính cho quản lý, super admin và màn bếp. | Chạy kịch bản NFR1 trên mỗi loại |
| NFR12 | AI | Câu trả lời của trợ lý chờ tối đa 15 giây mỗi nhà cung cấp, tổng 30 giây (FR13.2). AI lỗi không ảnh hưởng tới đặt món (FR13.7). Tối đa 20 câu hỏi mỗi phiên mỗi 10 phút; quá giới hạn thì báo "Please try again in a few minutes" (giả định A9). | Test với nhà cung cấp giả lập lỗi hoặc chậm |
| NFR13 | Tiền và thời gian | Tiền lưu bằng số nguyên VND, không dùng số thực. Thời điểm lưu theo UTC và hiển thị theo giờ Việt Nam (UTC+7). | Xem lại mô hình dữ liệu; test tính tổng |
| NFR14 | Vận hành local | Dựng được từ một bản clone sạch bằng các lệnh có tài liệu: cài thư viện, tạo `.env` từ `.env.example`, migration, nạp dữ liệu mẫu, chạy. Trước mỗi migration sao lưu file SQLite. Lỗi ở máy chủ được ghi log kèm thời điểm và loại lỗi, không ghi bí mật. | Làm theo tài liệu trên một thư mục mới |
| NFR15 | Kiểm tra trước commit | Một lệnh local (lint + type-check + test) xanh trước mỗi commit. Có test cho các quy tắc: thu hồi quyền sau checkout, đồng bộ lại sau mất kết nối, gửi trùng, tính tổng tiền, mã QR một lần và hết hạn, các xung đột ở FR4.10, FR5.6 và FR8.7, và bảng phân quyền (team-practices). | Chạy lệnh trước commit |
| NFR16 | Kiểm chứng kỹ thuật sớm (S-01, IB-01) | Trước khi làm lát cắt đầu-cuối, cả bốn spike đều có kết quả **đạt** hoặc **không đạt**, kèm phương án dự phòng đã chọn nếu không đạt. Kết quả được ghi lại trong hồ sơ của intent:<br>• S1: Bun chạy TanStack Start;<br>• S2: Google ADK chạy trên Bun;<br>• S3: ADK gọi DeepSeek, tự chuyển sang Google AI Studio khi lỗi;<br>• S4: SSE qua Cloudflare tunnel giữ kết nối ≥ 10 phút và nhận sự kiện trên điện thoại. Nguồn: review R-03. | Xem bản ghi kết quả spike |

---

## 4. Ràng buộc

- **Kỹ thuật:** C-T1..C-T13.
  - monorepo TypeScript, Bun cho mọi thứ;
  - ElysiaJS, TanStack Start và shadcn/ui, SQLite với Drizzle;
  - realtime qua SSE;
  - AI dùng Google ADK, DeepSeek là chính và Google AI Studio dự phòng;
  - giao diện chỉ tiếng Anh;
  - chạy độc lập, không tích hợp hệ thống ngoài.
- **Vận hành:** C-O1..C-O3.
  - chạy trên máy local, ra HTTPS qua Cloudflare tunnel;
  - không có CI;
  - dựng được từ repo sạch.
- **Tổ chức:** C-G1..C-G4.
  - một người làm cùng AI, dưới 2 tuần;
  - người yêu cầu là người quyết định duy nhất.
- **Pháp lý và dữ liệu:** C-R1. Chỉ dùng dữ liệu thử.
- **Cách làm việc** (team-practices):
  - commit thẳng vào nhánh `claude`;
  - làm lát cắt đầu-cuối trước;
  - test-after, không đặt mức phủ tối thiểu;
  - Biome, TypeScript chế độ strict.
- **Mỗi bản cài phục vụ một quán** (Rough Mockups Q7).

---

## 5. Giả định

| # | Giả định | Lý do |
|---|---|---|
| A1 | Phần Must chưa có chức năng để super admin hay Quản lý đặt lại mật khẩu hoặc khóa tài khoản trên giao diện; FR1.8 ở mức Could. Đường khôi phục khi quên mật khẩu là lệnh local ở FR15.3. | RQ8 chưa quyết định; giữ phần Must gọn cho thời hạn dưới 2 tuần (đã xác nhận trong tóm tắt) |
| A2 | Phiên đăng nhập của nhân viên dài 12 giờ, đủ cho một ca. | Đã xác nhận trong tóm tắt |
| A3 | Thiết bị khách được nhận ra bằng một mã ngẫu nhiên lưu trong trình duyệt khi vào phiên. Xóa dữ liệu trình duyệt thì cần mã QR mới (FR3.5). | Khách không có tài khoản; cách đơn giản nhất phù hợp QR một lần |
| A4 | Hai thiết bị cùng sửa một dòng giỏ: thay đổi sau cùng được giữ (FR4.4). | Rủi ro thấp ở quy mô một bàn; tránh phải giải quyết xung đột phức tạp |
| A5 | Thẻ đơn trên bảng bếp nằm ở cột trạng thái thấp nhất của các món (FR5.3). | Diễn giải câu "thẻ sang cột kế tiếp khi mọi món đều đã sang" (Rough Mockups Q4, RQ4) |
| A6 | Món Take away sau checkout vẫn chạy tiếp trên bảng bếp. Khách ở C6 không còn thấy trạng thái món. | Đã xác nhận trong tóm tắt; khách nhận món tại quầy |
| A7 | Chỉ Quản lý và super admin được checkout. | Checkout gắn với thu tiền tại quầy; giữ đúng wireframe M1/M3 |
| A8 | Giới hạn:<br>• số lượng 1–20 mỗi dòng; ghi chú 200 ký tự; tên món 80 ký tự; mô tả 500 ký tự;<br>• ảnh món 5 MB; logo 2 MB;<br>• giá bán và giá gốc tối đa 100.000.000 VND, kcal tối đa 10.000 (U3 Q4); % giảm do hệ thống tính, không có trần 90% (U3 Q6);<br>• thời gian chờ AI 15 + 15 giây; mô tả món gửi cho AI tối đa 200 ký tự;<br>• giá bán làm tròn xuống tới đồng. | Mặc định hợp lý cho demo; sửa được khi cần |
| A11 | Thiết bị khách bị nhận ra theo mã lưu trong trình duyệt. Vì thế mở lại đường dẫn QR cũ trên cùng trình duyệt thì vào lại phiên (FR3.9). Đổi trình duyệt thì cần mã mới. | Phù hợp A3 và QR một lần |
| A9 | Giới hạn câu hỏi AI (NFR12) chỉ để tránh tốn chi phí API khi demo. | Mặc định hợp lý; không có yêu cầu chi phí từ người yêu cầu |
| A10 | "Often ordered together" tính trên các món xuất hiện chung đơn; chưa có lịch sử thì dùng món Best Pick. | Đã xác nhận ở bước Rough Mockups |

---

## 6. Ngoài phạm vi (bản demo)

Các mục backlog mới từ bước này và bước Rough Mockups (BL-07..BL-11) **mới được ghi tại đây, chưa có trong `intent-backlog.md`**. File đó đã được duyệt nên không sửa trực tiếp; Delivery Planning sẽ đưa các mục này vào và xếp thứ tự cùng BL-01..BL-06 (review R-05).

| Mục | Nội dung | Nguồn |
|---|---|---|
| BL-02 (mở rộng) | Tồn kho: số lượng còn ("x left"); chế độ tồn kho theo số lượng đã nấu, theo nguyên liệu với tỉ lệ công thức, hoặc không giới hạn; trừ nguyên liệu; cảnh báo sắp hết | RQ6, Scope |
| BL-06 (mở rộng) | Thanh toán không tiền mặt và thanh toán trực tuyến | Rough Mockups Q7 |
| BL-07 (mới) | Thuế và phí: giá đã gồm thuế hay chưa, các khoản phí cộng thêm và tỉ lệ | RQ9 |
| BL-08 (mới) | Quản lý tự cấu hình cách tính Most Ordered | RQ12 |
| BL-09 (mới) | Ghi chú cho cả đơn (khác ghi chú từng món); chia hóa đơn theo thiết bị, dựa trên dữ liệu đã ghi ở FR4.4 | RQ2 |
| BL-10 (mới) | Màn lớn tự đặt món tại quán (chỗ ngồi tự do kiểu KFC, mang về), không gắn với bàn; mở rộng thành đặt hàng online. Khác BL-03 (thiết bị cố định gắn với bàn) | Rough Mockups Q1, Q9 |
| BL-04 (mở rộng) | Đặt chỗ online | Rough Mockups Q1 |
| BL-11 (mới) | Hoàn tiền hoặc hủy món của phiên đã checkout (FR5.7) | Review R-01 |

Cũng ngoài phạm vi, chưa xếp vào backlog:
- SSO và tài khoản khách (BL-05);
- nhiều quán trên một hệ thống;
- đa ngôn ngữ;
- embedding và tìm kiếm vector;
- CI;
- lưu ảnh trên dịch vụ ngoài;
- báo cáo doanh thu, in hóa đơn, in QR;
- app React Native cho máy tại bàn: là việc phát triển độc lập về sau, không đưa vào backlog.

---

## 7. Câu hỏi còn mở (cho các bước sau)

- Chọn cơ chế đồng bộ giỏ chung (FR4.4) và cách đánh số sự kiện SSE để đồng bộ lại (FR6.2): chốt ở Functional Design và NFR Design.
- Lệnh kiểm chứng của lát cắt đầu-cuối: chốt khi vào Construction.
- Kết quả kiểm chứng S1–S4 (Bun chạy TanStack Start, ADK trên Bun, ADK gọi DeepSeek với dự phòng Google, SSE qua Cloudflare tunnel) có thể làm đổi cách thực hiện FR6 và FR13, nhưng không đổi yêu cầu.
- RQ8 (đặt lại mật khẩu, khóa tài khoản) và RQ9 (thuế/phí): người yêu cầu sẽ quyết sau; tạm theo A1 và mục 6.
