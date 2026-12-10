# User Stories — Demo đặt món tại bàn

Đầu vào: `requirements.md` (FR1–FR15, NFR1–NFR16, bảng phân quyền, lát cắt đầu-cuối tối thiểu), `personas.md`, `user-stories-questions.md` (Q1–Q3, đã xác nhận tóm tắt), `wireframes.md`.

Quy ước:
- **Mã:** story là `US{nhóm}.{số}`, tiêu chí là `AC{nhóm}.{số}.{số}`.
- **Persona:** P1 Khách, P2 Phục vụ, P3 Bếp, P4 Quản lý, P5 Super admin (`personas.md`).
- **Ưu tiên:** Must / Should / Could theo FR. **Skeleton** = story thuộc lát cắt đầu-cuối tối thiểu. Chỉ phần tiêu chí có ghi "(Skeleton)" là cần cho lát cắt; phần còn lại làm sau.
- **Nhãn giao diện:** giữ tiếng Anh như trên màn hình.
- **Việc kỹ thuật, không viết thành story** (Q3):
  - NFR16: kiểm chứng S1–S4, làm trước lát cắt;
  - NFR15: lệnh kiểm tra trước commit;
  - NFR14 (một phần): tài liệu dựng môi trường.
  Các NFR khác nằm trong tiêu chí của story liên quan.

---

## Nhóm 1 — Chuẩn bị quán

### US1.1 — Nhân viên đăng nhập vào đúng màn của mình
**Là** một nhân viên (P2, P3, P4, P5), **tôi muốn** đăng nhập bằng tài khoản của mình và vào thẳng màn làm việc của vai trò, **để** bắt đầu ca ngay mà không phải tìm chức năng.

- **Ưu tiên:** Must · **Skeleton** · Nguồn: FR1.1–FR1.5, FR1.7, NFR6 · Màn: S1
- **AC1.1.1** (Skeleton) Given tài khoản Bếp hợp lệ, When đăng nhập, Then vào K1. Tương tự: Quản lý vào M1, Phục vụ vào W1, Super admin vào A1.
- **AC1.1.2** (Skeleton) Given sai tên đăng nhập hoặc mật khẩu, When đăng nhập, Then thấy "Wrong username or password", không biết ô nào sai, và không đăng nhập được.
- **AC1.1.3** (Skeleton) Given đăng nhập với vai trò Phục vụ, When gọi trực tiếp một thao tác chỉ dành cho Quản lý (ví dụ Checkout), Then máy chủ từ chối và trả "You don't have access". Áp dụng cho mọi ô "–" trong bảng phân quyền (NFR6).
- **AC1.1.4** Given đã đăng nhập hơn 12 giờ và đang nhập dở một form, When bấm lưu, Then hiện hộp thoại "Session expired — sign in again". Đăng nhập lại trong hộp thoại thì vẫn ở đúng trang và nội dung form còn nguyên.
- **AC1.1.5** Given vai trò của một người vừa bị đổi, When người đó thao tác lần kế tiếp, Then quyền mới được áp dụng ngay.
- **Phụ thuộc:** —
- **INVEST:** độc lập, test được theo từng vai trò.

### US1.2 — Quản lý cài đặt thông tin quán
**Là** Quản lý (P4), **tôi muốn** đặt tên quán, logo, liên hệ và màu chính, **để** ứng dụng mang thương hiệu của quán.

- **Ưu tiên:** Must · Nguồn: FR10.1–FR10.3 · Màn: M8
- **AC1.2.1** Given lần chạy đầu chưa cài đặt gì, When mở bất kỳ màn nào, Then tên quán là "My Restaurant" và logo là chữ cái đầu của tên.
- **AC1.2.2** Given đổi tên quán và tải logo PNG 1 MB, When lưu rồi tải lại màn khách và màn nhân viên, Then cả hai hiển thị tên và logo mới.
- **AC1.2.3** Given chọn logo 3 MB hoặc định dạng GIF, When tải lên, Then thấy lỗi ngay dưới ô Upload, và các ô khác giữ nguyên.
- **AC1.2.4** Given xóa số điện thoại, When khách thấy màn C6, Then dòng liên hệ bị ẩn.
- **Phụ thuộc:** US1.1

### US1.3 — Quản lý thiết lập bàn
**Là** Quản lý (P4), **tôi muốn** tạo, sửa và xóa bàn, **để** sơ đồ trong ứng dụng khớp với quán.

- **Ưu tiên:** Must · Nguồn: FR2.1–FR2.3 · Màn: M7
- **AC1.3.1** Given tạo bàn "Table 7", 4 ghế, khu "Floor 1", When lưu, Then bàn xuất hiện ở M7 và M1.
- **AC1.3.2** Given đã có "Table 7" chưa lưu trữ, When tạo bàn trùng tên, Then bị từ chối và được báo tên đã tồn tại.
- **AC1.3.3** Given bàn đang có phiên mở, When xóa, Then thấy "Close all sessions on this table first", và bàn còn nguyên.
- **AC1.3.4** Given bàn chỉ có phiên đã đóng, When xóa, Then bàn được lưu trữ (ẩn khỏi M1 và M7), còn phiên cũ vẫn hiện đúng tên bàn.
- **Phụ thuộc:** US1.1

### US1.4 — Quản lý menu và nhóm món
**Là** Quản lý (P4), **tôi muốn** quản lý nhóm món và món (giá bán, mô tả, ảnh, ẩn hoặc hiện), **để** khách thấy đúng menu đang bán.

- **Ưu tiên:** Must · Nguồn: FR9.1–FR9.5 · Màn: M4, M5
- **AC1.4.1** Given tạo món "Pho Bo" thuộc "Noodle Soups", giá bán 85000, có ảnh JPEG 2 MB, When lưu, Then món hiện trong menu khách ở đúng nhóm với giá 85,000 VND.
- **AC1.4.2** Given tên món để trống hoặc giá âm, When lưu, Then lỗi hiện ở đúng ô, và các ô khác giữ nguyên nội dung.
- **AC1.4.3** Given ảnh 6 MB hoặc định dạng BMP, When tải lên, Then bị từ chối và được báo lý do.
- **AC1.4.4** Given bật "Hidden" cho một món, When khách xem menu, Then không thấy món đó.
- **AC1.4.5** Given nhóm còn 2 món chưa lưu trữ, When xóa nhóm, Then bị từ chối và được báo "2 dishes". Given nhóm chỉ còn món đã lưu trữ, When xóa nhóm, Then xóa được.
- **AC1.4.6** Given món đã từng được đặt, When xóa món, Then món được lưu trữ, và các đơn cũ vẫn hiện đúng tên và giá.
- **Phụ thuộc:** US1.1

### US1.5 — Cấp tài khoản cho nhân viên
**Là** Super admin (P5) hoặc Quản lý (P4), **tôi muốn** tạo tài khoản và đổi vai trò trong phạm vi quyền của mình, **để** mỗi người chỉ làm đúng phần việc của họ.

- **Ưu tiên:** Must (AC1.5.5 là Could) · Nguồn: FR1.2, FR1.6, FR1.8 · Màn: A1
- **AC1.5.1** Given đăng nhập Super admin, When tạo tài khoản vai trò Quản lý, Then tài khoản đó đăng nhập được và vào M1.
- **AC1.5.2** Given đăng nhập Quản lý, When tạo tài khoản Phục vụ hoặc Bếp, hoặc đổi vai trò giữa hai vai trò này, Then thành công. When tạo tài khoản Quản lý hoặc đổi ai đó thành Quản lý, Then bị từ chối.
- **AC1.5.3** Given tên đăng nhập đã tồn tại, When tạo tài khoản, Then thấy "This username is taken."
- **AC1.5.4** Given tài khoản Super admin, When bất kỳ ai cố đổi vai trò hoặc xóa nó, Then bị từ chối.
- **AC1.5.5** *(Could)* Given Quản lý đặt lại mật khẩu cho một tài khoản Phục vụ, When người đó đăng nhập bằng mật khẩu cũ, Then thất bại; bằng mật khẩu mới thì thành công. Khóa tài khoản thì người đó bị chặn ở thao tác kế tiếp.
- **Phụ thuộc:** US1.1

### US1.6 — Dựng hệ thống với dữ liệu mẫu và khôi phục mật khẩu
**Là** Super admin (P5), người cài đặt, **tôi muốn** nạp dữ liệu mẫu và có lệnh đặt lại mật khẩu, **để** demo được ngay và không bị khóa ngoài hệ thống.

- **Ưu tiên:** Must · **Skeleton** (AC1.6.1, AC1.6.2) · Nguồn: FR15.1–FR15.3, NFR7, NFR14
- **AC1.6.1** (Skeleton) Given repo vừa clone và `.env` tạo từ `.env.example`, When chạy lệnh nạp dữ liệu mẫu, Then có:
  - Super admin và ít nhất một tài khoản mỗi vai trò;
  - ≥ 4 nhóm món, ≥ 12 món, ≥ 15 nguyên liệu, ≥ 6 bàn.
- **AC1.6.2** (Skeleton) Given đã nạp dữ liệu mẫu, When chạy lại lệnh, Then không có bản ghi trùng.
- **AC1.6.3** Given tìm trong mã nguồn và gói giao diện đã build, When tìm mật khẩu mẫu hoặc khóa API, Then không thấy giá trị thật nào (NFR7).
- **AC1.6.4** Given quên mật khẩu Super admin, When chạy lệnh đặt lại mật khẩu ở máy chủ, Then đăng nhập được bằng mật khẩu mới.
- **Phụ thuộc:** —

---

## Nhóm 2 — Mở phiên và QR

### US2.1 — Quản lý mở phiên và đưa QR cho khách
**Là** Quản lý (P4), **tôi muốn** mở một hoặc nhiều phiên trên một bàn và hiện QR ngay, **để** mỗi nhóm khách (1-A, 1-B) gọi món và tính tiền riêng.

- **Ưu tiên:** Must · **Skeleton** · Nguồn: FR3.1, FR3.2 · Màn: M1, M2
- **AC2.1.1** (Skeleton) Given Table 1 chưa có phiên, When bấm "+ Session" hai lần, Then có hai phiên 1-A và 1-B, và mỗi lần mở đều hiện QR toàn màn hình.
- **AC2.1.2** Given đã có 26 phiên mở (A tới Z) trên Table 1, When mở thêm, Then phiên mới tên 1-AA.
- **AC2.1.3** Given Phục vụ hoặc Bếp đăng nhập, When cố mở phiên, Then bị từ chối (bảng phân quyền).
- **Phụ thuộc:** US1.1, US1.3

### US2.2 — Khách vào phiên bằng QR dùng một lần
**Là** khách (P1), **tôi muốn** quét QR để vào đúng phiên của bàn mình, **để** xem menu và gọi món ngay.

- **Ưu tiên:** Must · **Skeleton** (AC2.2.1–AC2.2.3) · Nguồn: FR3.3, FR3.4, FR3.8, FR3.9, NFR6 · Màn: C1, C6
- **AC2.2.1** (Skeleton) Given một mã QR mới của phiên 1-A, When khách quét và bấm "Start ordering", Then vào menu của 1-A, và mã đó không dùng được lần nữa.
- **AC2.2.2** (Skeleton) Given mã đã được dùng hoặc tạo quá 15 phút, When một thiết bị khác mở mã, Then thấy màn C6 với "This QR code is not valid". Đúng tại mốc 15:00 thì mã cũng được coi là hết hạn.
- **AC2.2.3** (Skeleton) Given đã vào phiên, When tải lại trang hoặc khóa rồi mở lại điện thoại (cùng trình duyệt), Then vẫn ở trong phiên mà không cần quét lại.
- **AC2.2.4** Given một ứng dụng nhắn tin tạo bản xem trước của đường dẫn QR, When khách mở đường dẫn sau đó, Then mã vẫn còn dùng được.
- **AC2.2.5** Given hai thiết bị mở cùng một mã và bấm "Start ordering" gần như cùng lúc, When máy chủ xử lý, Then đúng một thiết bị vào được.
- **AC2.2.6** Given thiết bị đã vào phiên mở lại đường dẫn QR cũ, When trang tải, Then vào lại phiên của mình, không thấy C6.
- **AC2.2.7** Given mã QR là chuỗi ngẫu nhiên, When kiểm tra, Then mã có ít nhất 128 bit ngẫu nhiên (NFR6).
- **Phụ thuộc:** US2.1

### US2.3 — Mời thêm người vào phiên
**Là** khách đã vào phiên (P1) hoặc nhân viên (P2, P4), **tôi muốn** tạo QR mới cho phiên đang mở, **để** bạn cùng bàn hoặc người bị lỡ vào được cùng phiên.

- **Ưu tiên:** Must · Nguồn: FR3.5, FR3.6, FR3.7, FR3.9 · Màn: M1, W1, C1
- **AC2.3.1** Given khách đã ở trong phiên 1-A, When bấm tạo QR mời và bạn cùng bàn quét, Then bạn đó vào đúng 1-A.
- **AC2.3.2** Given Phục vụ tạo QR mới cho 1-A, When kiểm tra các thiết bị đã vào, Then không thiết bị nào bị đẩy ra, và các mã cũ chưa dùng vẫn còn hiệu lực tới khi hết 15 phút.
- **AC2.3.3** Given phiên 1-A đã checkout, When ai đó tạo QR mời cho 1-A, Then bị từ chối. Nhóm khách muốn gọi tiếp phải được mở phiên mới.
- **Phụ thuộc:** US2.2

---

## Nhóm 3 — Khách đặt món

### US3.1 — Khách xem menu
**Là** khách (P1), **tôi muốn** xem món theo nhóm, tìm theo tên và xem chi tiết, **để** chọn món nhanh trên điện thoại của mình.

- **Ưu tiên:** Must · **Skeleton** (AC3.1.1, AC3.1.2) · Nguồn: FR4.1–FR4.3, NFR9, NFR10, NFR11 · Màn: C1, C1w, C2
- **AC3.1.1** (Skeleton) Given đang ở trong phiên, When mở menu trên điện thoại, Then thấy món theo nhóm, với ảnh (hoặc chữ cái đầu), tên, mô tả và giá. Món ẩn không xuất hiện.
- **AC3.1.2** (Skeleton) Given chọn một món, When mở chi tiết, Then chọn được số lượng từ 1 đến 20 và ghi chú tối đa 200 ký tự.
- **AC3.1.3** Given một món Sold out, When xem menu, Then món mờ, có nhãn "Sold out", và nút thêm bị tắt.
- **AC3.1.4** Given gõ "pho" vào ô tìm, When có kết quả, Then chỉ hiện các món có tên chứa "pho" (không phân biệt hoa thường). Không có kết quả thì thấy thông báo trống.
- **AC3.1.5** Given mở trên tablet hoặc máy tính, When màn rộng, Then thấy bố cục hai cột, carousel món có phân trang (vuốt hoặc bấm `<` `>`), và cột phải là giỏ cùng History.
- **AC3.1.6** Given một người chưa từng dùng, When quét QR, Then tự gửi được món đầu tiên mà không cần nhân viên hướng dẫn. Kiểm với ít nhất 2 người (NFR9).
- **AC3.1.7** Given dùng bàn phím, When đi qua menu, Then thao tác được mọi chức năng. Vùng chạm ≥ 44 px. Trạng thái món không chỉ thể hiện bằng màu (NFR10).
- **Phụ thuộc:** US2.2, US1.4

### US3.2 — Cả bàn dùng chung một giỏ
**Là** khách (P1) đi theo nhóm, **tôi muốn** mọi điện thoại trong phiên cùng thấy và sửa một giỏ hàng, **để** cả nhóm chọn món mà không gọi trùng.

- **Ưu tiên:** Must · **Skeleton** (AC3.2.1) · Nguồn: FR4.4, FR6.1, NFR2 · Màn: C1, C3
- **AC3.2.1** (Skeleton) Given hai điện thoại cùng ở phiên 1-A, When điện thoại thứ nhất thêm "Pho Bo x2", Then điện thoại thứ hai thấy dòng đó trong giỏ trong ≤ 2 giây.
- **AC3.2.2** Given một dòng giỏ do điện thoại thứ nhất thêm, When xem dữ liệu dòng đó, Then có ghi thiết bị đã thêm.
- **AC3.2.3** Given hai điện thoại sửa số lượng của cùng một dòng gần như cùng lúc, When cả hai xong, Then giá trị gửi sau cùng được giữ, và cả hai điện thoại thấy cùng một giá trị.
- **AC3.2.4** Given phiên 1-B trên cùng bàn, When 1-A thêm món, Then giỏ của 1-B không đổi.
- **Phụ thuộc:** US3.1

### US3.3 — Khách gửi đơn xuống bếp
**Là** khách (P1), **tôi muốn** xác nhận và gửi giỏ xuống bếp, **để** món được làm mà không cần gọi nhân viên.

- **Ưu tiên:** Must · **Skeleton** (AC3.3.1, AC3.3.2) · Nguồn: FR4.5, FR4.6, FR4.7, FR4.10, NFR4 · Màn: C3
- **AC3.3.1** (Skeleton) Given giỏ có 3 món, When bấm Send rồi xác nhận "Send 3 items to the kitchen?", Then tạo đúng một đơn của phiên, giỏ trống trên mọi điện thoại của phiên, và đơn hiện ở cột New của K1.
- **AC3.3.2** (Skeleton) Given bấm Send hai lần liên tiếp, hoặc gửi lại khi mạng chập chờn, When máy chủ xử lý, Then chỉ có một đơn (NFR4).
- **AC3.3.3** Given đơn đã gửi với giá 85,000, When Quản lý đổi giá món thành 90,000, Then đơn cũ và tổng tiền vẫn tính 85,000.
- **AC3.3.4** Given trong giỏ có món vừa bị bật Sold out hoặc bị ẩn, When bấm Send, Then không tạo đơn, món đó được chỉ ra, và giỏ giữ nguyên.
- **AC3.3.5** Given một điện thoại khác vừa sửa giỏ sau khi mình mở hộp xác nhận, When bấm Send, Then không tạo đơn, mình thấy "Cart changed, please review" cùng giỏ mới nhất, và gửi được sau khi xem lại.
- **AC3.3.6** Given phiên vừa checkout, When bấm Send, Then không tạo đơn và chuyển sang màn C6.
- **Phụ thuộc:** US3.2

### US3.4 — Khách theo dõi món đã gọi và hủy món chưa làm
**Là** khách (P1), **tôi muốn** xem trạng thái từng món đã gọi và hủy món bếp chưa làm, **để** biết món nào sắp ra và sửa khi gọi nhầm.

- **Ưu tiên:** Must · **Skeleton** (AC3.4.1) · Nguồn: FR4.8, FR4.9, FR5.6, FR6.1, NFR2 · Màn: C4
- **AC3.4.1** (Skeleton) Given phiên có món ở trạng thái New, Cooking và Served, When mở History, Then:
  - mỗi món hiện kèm trạng thái;
  - món chưa phục vụ xếp từ cũ đến mới, món Served nằm cuối;
  - có tổng tạm tính của các món không bị hủy.
- **AC3.4.2** Given bếp chuyển một món sang Cooking, When khách đang mở History, Then trạng thái đổi trong ≤ 2 giây mà không tải lại trang (NFR2).
- **AC3.4.3** Given một món đang New, When khách bấm hủy và xác nhận, Then món ghi "Cancelled", biến khỏi K1, và không tính vào tổng.
- **AC3.4.4** *(ADR-003)* Given một món đã sang Cooking hoặc Ready, When khách mở History, Then không có nút hủy thẳng mà có nút "Request cancel". When khách bấm và xác nhận, Then món giữ trạng thái và hiện "Cancel requested" ở History, K1, W1 và M1; mỗi món chỉ có một yêu cầu đang chờ.
- **AC3.4.5** Given khách bấm hủy đúng lúc bếp chuyển món đó sang Cooking, When máy chủ xử lý, Then chỉ thao tác tới trước có hiệu lực. Nếu bếp tới trước, khách thấy "This item is already Cooking"; nếu khách tới trước, bếp thấy "This item was cancelled" (FR5.6). Khi bếp tới trước, khách có thể gửi yêu cầu hủy theo AC3.4.4 (ADR-003).
- **AC3.4.6** *(ADR-003)* Given khách đã gửi yêu cầu hủy một món Cooking, When bếp bấm Reject, Then cờ "Cancel requested" tắt, món giữ trạng thái, và khách thấy "Cancel rejected by kitchen" ở History. When bếp bấm Approve, Then món ghi Cancelled và không tính vào tổng.
- **Phụ thuộc:** US3.3

---

## Nhóm 4 — Bếp xử lý

### US4.1 — Bếp nhận đơn và chuyển trạng thái từng món
**Là** Bếp (P3), **tôi muốn** thấy đơn mới trên bảng và chuyển trạng thái từng món, **để** làm đúng thứ tự và báo cho khách và phục vụ biết.

- **Ưu tiên:** Must · **Skeleton** · Nguồn: FR5.1–FR5.3, FR6.1, NFR2 · Màn: K1
- **AC4.1.1** (Skeleton) Given khách gửi một đơn 2 món, When bếp đang mở K1, Then trong ≤ 2 giây có thẻ mới ở cột New. Thẻ ghi bàn/phiên, giờ đặt, "by guest", các món kèm số lượng và ghi chú.
- **AC4.1.2** (Skeleton) Given thẻ có 2 món đang New, When bếp chuyển một món sang Cooking, Then thẻ vẫn ở New. When chuyển nốt món còn lại, Then thẻ sang cột Cooking (cột của trạng thái thấp nhất).
- **AC4.1.3** (Skeleton) Given món đang Ready, When bếp bấm Served, Then món sang Served và khách thấy ở History.
- **AC4.1.4** Given đơn có mọi món đã hủy, When xem K1, Then đơn không hiện.
- **AC4.1.5** Given giờ Việt Nam đã qua 00:00, When xem cột Served, Then chỉ có đơn của ngày hiện tại.
- **AC4.1.6** Given đăng nhập Quản lý, When mở K1, Then xem được bảng nhưng không có nút chuyển trạng thái.
- **AC4.1.7** *(ADR-003)* Given món Cooking hoặc Ready có yêu cầu hủy đang chờ, When bếp mở K1, Then dòng món hiện "Cancel requested" kèm nút Approve và Reject. When bếp bấm Approve, Then món ghi Cancelled, biến khỏi K1 và không tính vào tổng. When bấm Reject, Then cờ tắt và người gửi thấy "Cancel rejected by kitchen". Chỉ vai trò Bếp thấy hai nút này.
- **AC4.1.8** *(ADR-003)* Given yêu cầu hủy đang chờ, When bếp chuyển món sang trạng thái khác (Cooking sang Ready), Then yêu cầu vẫn còn hiệu lực. When món sang Served, hoặc không còn ở Cooking hay Ready lúc bếp bấm Approve, Then Approve bị từ chối và yêu cầu đóng với quyết định "expired".
- **Phụ thuộc:** US3.3

### US4.2 — Bếp sửa thao tác nhầm và làm lại món hỏng
**Là** Bếp (P3), **tôi muốn** lùi trạng thái khi bấm nhầm và làm lại món bị hỏng, **để** trạng thái luôn đúng mà không phải nhờ quản lý.

- **Ưu tiên:** Must · Nguồn: FR5.4–FR5.7 · Màn: K1
- **AC4.2.1** Given món đang Ready, When bếp bấm lùi, Then món về Cooking. Mỗi lần chỉ lùi một bước.
- **AC4.2.2** Given món đang Served, When Phục vụ bấm lùi, Then món về Ready. Phục vụ không lùi được từ Ready hay Cooking.
- **AC4.2.3** Given món Ready hoặc Served, When bếp hoặc phục vụ bấm "Remake", Then món về Cooking, số lần làm lại tăng 1, và tổng tiền không đổi.
- **AC4.2.4** Given hai người cùng chuyển một món đang Cooking, When cả hai thao tác tới máy chủ, Then chỉ thao tác đầu được áp dụng. Người thứ hai thấy thông báo kèm trạng thái hiện tại, và mọi màn hiển thị như nhau.
- **AC4.2.5** Given phiên đã checkout, còn một món Take away, When bếp chuyển, lùi hoặc làm lại món đó, Then đều được. Không ai hủy được món đó.
- **Phụ thuộc:** US4.1

### US4.3 — Màn hình tự cập nhật và tự phục hồi khi mất mạng
**Là** Bếp (P3), và cũng là khách (P1) hoặc phục vụ (P2), **tôi muốn** màn hình tự cập nhật và tự đồng bộ lại sau khi mất kết nối, **để** không mất đơn hay thấy đơn hai lần.

- **Ưu tiên:** Must · **Skeleton** (AC4.3.1, AC4.3.2) · Nguồn: FR6.1–FR6.3, NFR2, NFR3, NFR8
- **AC4.3.1** (Skeleton) Given K1 đang mở và mạng bị ngắt, When mất kết nối, Then thấy "Reconnecting...", và vẫn thao tác được khi kết nối trở lại.
- **AC4.3.2** (Skeleton) Given trong 30 giây mất kết nối có 3 thay đổi (một đơn mới, một món chuyển trạng thái, một món bị hủy), When kết nối trở lại, Then trong ≤ 5 giây màn khớp với dữ liệu máy chủ: không thiếu đơn, không có đơn hiện hai lần (NFR3).
- **AC4.3.3** Given 20 bàn, 40 phiên, 60 thiết bị đang kết nối, When đo thời gian từ lúc đổi trạng thái tới lúc các màn cập nhật qua 20 lần, Then 95% số lần ≤ 2 giây (NFR2, NFR8).
- **Phụ thuộc:** US4.1

---

## Nhóm 5 — Phục vụ

### US5.1 — Phục vụ đặt món hộ khách
**Là** Phục vụ (P2), **tôi muốn** chọn phiên và đặt món thay khách, **để** hỗ trợ khách không dùng được điện thoại.

- **Ưu tiên:** Must · Nguồn: FR7.1, FR7.2, bảng phân quyền · Màn: W1, C1 (chế độ đặt hộ)
- **AC5.1.1** Given có các phiên mở 1-A, 1-B và 3-A, When mở W1, Then thấy cả ba kèm số đơn của mỗi phiên.
- **AC5.1.2** Given chọn "Order" ở 1-B, When đặt 2 món và gửi, Then màn có dải "Ordering for Table 1 - B", đơn vào đúng 1-B, và K1 ghi tên phục vụ đã đặt.
- **AC5.1.3** Given đang đặt hộ cho 1-B, When bấm `[Change]` và chọn 3-A, Then các món chọn sau đó vào giỏ của 3-A.
- **AC5.1.4** Given 1-B vừa checkout, When phục vụ gửi đơn cho 1-B, Then thấy "This session is closed", không thấy màn C6 dành cho khách.
- **AC5.1.5** Given đăng nhập Quản lý, When dùng chế độ đặt hộ, Then đặt được như phục vụ.
- **Phụ thuộc:** US3.3

### US5.2 — Phục vụ mang món ra, báo hết món và hủy món
**Là** Phục vụ (P2), **tôi muốn** thấy món đã Ready, đánh dấu đã phục vụ, bật Sold out và hủy món theo yêu cầu khách, **để** không bỏ sót món và khách không gọi món đã hết.

- **Ưu tiên:** Must · Nguồn: FR7.3–FR7.5, FR9.4 · Màn: W1
- **AC5.2.1** Given bếp chuyển một món sang Ready, When phục vụ mở W1, Then món hiện ở "Ready to serve" trong ≤ 2 giây. Bấm "Mark served" thì món sang Served và rời khỏi danh sách.
- **AC5.2.2** Given phục vụ bật Sold out cho "Bun Cha", When khách đang xem menu, Then "Bun Cha" mờ và không thêm được, nhưng vẫn hiện, khác với món bị ẩn.
- **AC5.2.3** *(ADR-003)* Given một món đang Cooking hoặc Ready ở phiên đang mở, When phục vụ gửi yêu cầu hủy và xác nhận, Then món giữ trạng thái và hiện "Cancel requested" ở W1, K1 và M1. Món chỉ ghi Cancelled khi bếp Approve (AC4.1.7). Món đang New thì phục vụ vẫn hủy thẳng. Món Served không hủy được.
- **AC5.2.4** Given đăng nhập Bếp, When cố bật Sold out, Then bị từ chối (bảng phân quyền).
- **Phụ thuộc:** US4.1

### US5.3 — Phục vụ đặt nhanh trên màn riêng *(Could)*
**Là** Phục vụ (P2), **tôi muốn** một màn đặt nhanh dạng danh sách, **để** đặt hộ trong ít lần chạm hơn.

- **Ưu tiên:** Could · Nguồn: FR7.6 · Màn: W2
- **AC5.3.1** Given mở W2, When gõ tên món và chọn, chọn phiên (nếu chưa chọn) rồi bấm "Place order", Then đơn vào đúng phiên, giống AC5.1.2.
- **AC5.3.2** Given chưa chọn phiên, When bấm "Place order", Then được yêu cầu chọn phiên trước.
- **Phụ thuộc:** US5.1

---

## Nhóm 6 — Checkout

### US6.1 — Quản lý checkout một phiên
**Là** Quản lý (P4), **tôi muốn** checkout từng phiên và xem tổng tiền, **để** thu tiền mặt đúng và chặn phiên đó gọi thêm món.

- **Ưu tiên:** Must · **Skeleton** (AC6.1.1–AC6.1.3) · Nguồn: FR8.1, FR8.2, FR8.4, FR8.5, FR6.3, NFR1, NFR4, NFR5 · Màn: M1, M3, C6
- **AC6.1.1** (Skeleton) Given phiên 1-A có Pho Bo x2 (85,000) và Tra Da x1 (10,000), đều Served, và một món đã hủy, When checkout, Then:
  - tổng là 180,000 (không có thuế hay phí, món hủy không tính);
  - thanh toán ghi "Cash at counter";
  - phiên đóng.
- **AC6.1.2** (Skeleton) Given 1-A vừa checkout, When một điện thoại của 1-A đang mở menu, Then chuyển sang C6 qua realtime. Điện thoại đang mất mạng thì chuyển ở lần kết nối lại hoặc lần thao tác kế tiếp.
- **AC6.1.3** (Skeleton) Given 1-A đã checkout, When điện thoại của 1-A thêm vào giỏ, gửi đơn, hủy món hoặc tạo QR mời, Then máy chủ từ chối 100% các thao tác này (NFR5). 1-B trên cùng bàn vẫn đặt bình thường.
- **AC6.1.4** Given phiên chưa có đơn nào, When checkout, Then tổng 0 và phiên đóng.
- **AC6.1.5** Given lỗi xảy ra giữa chừng khi checkout, When máy chủ xử lý, Then không thay đổi gì: phiên vẫn mở, không có tổng nào được ghi, và thấy "Checkout failed. Nothing was changed." (NFR4).
- **AC6.1.6** Given chạy kịch bản ca phục vụ đầy đủ (mở 1-A và 1-B, khách đặt món qua QR, phục vụ đặt hộ, bếp cập nhật, checkout từng phiên), When chạy 3 lần liên tiếp, Then không lỗi, và mọi món đúng phiên, đúng số lượng, đúng tổng so với tính tay (NFR1).
- **AC6.1.7** Given đăng nhập Phục vụ, When cố checkout, Then bị từ chối.
- **Phụ thuộc:** US3.3, US4.1

### US6.2 — Checkout khi còn món chưa phục vụ
**Là** Quản lý (P4), **tôi muốn** quyết định cho từng món chưa phục vụ (mang về, hủy, hoặc đợi), **để** khách về đúng lúc mà tiền vẫn đúng.

- **Ưu tiên:** Must · Nguồn: FR8.3, FR8.6, FR8.7, FR5.7 · Màn: M3
- **AC6.2.1** Given còn Tra Da x1 (10,000, Cooking) và Goi Cuon x1 (30,000, New), When chọn Take away cho Tra Da, Cancel cho Goi Cuon rồi xác nhận, Then:
  - tổng gồm Tra Da nhưng không gồm Goi Cuon;
  - phiên đóng;
  - K1 giữ Tra Da với nhãn TAKE AWAY, còn Goi Cuon biến mất.
- **AC6.2.2** Given một món chọn Wait và món khác chọn Cancel, When bấm "Keep session open", Then lượt checkout bị hủy: không lựa chọn nào được áp dụng, phiên vẫn mở, và món kia vẫn còn.
- **AC6.2.3** Given M3 đang mở, When bếp chuyển một món sang Served, Then danh sách ở M3 tự cập nhật.
- **AC6.2.4** Given M3 đang hiện tổng 275,000, When phục vụ đặt thêm một đơn trước khi quản lý bấm Confirm, Then checkout bị từ chối, M3 báo "Order changed, please review" cùng danh sách và tổng mới, và không có gì thay đổi.
- **Phụ thuộc:** US6.1, US4.2

---

## Nhóm 7 — Thẻ món nâng cao *(Should)*

### US7.1 — Hiện giảm giá, kcal và Best Pick trên thẻ món
**Là** Quản lý (P4), **tôi muốn** đặt giá gốc, % giảm, kcal và Best Pick cho món, **để** khách thấy món đang khuyến mãi và món quán gợi ý.

- **Ưu tiên:** Should · Nguồn: FR11.1, FR9.2 · Màn: M5, C1, C2
- **AC7.1.1** *(U3 Q1, Q5)* Given giá gốc 100,000 và giá bán 85,000, When lưu, Then hệ thống tính % giảm là 15. Thẻ món hiện "-15%", giá gốc gạch ngang và giá bán. Người làm không nhập % giảm.
- **AC7.1.2** *(U3 Q5)* Given giá gốc 99,999 và giá bán 84,999, When lưu, Then % giảm tính ra 15 (làm tròn gần nhất, nửa làm tròn lên).
- **AC7.1.3** *(U3 Q6)* Given không nhập giá gốc hoặc giá bán bằng giá gốc, When xem thẻ, Then không có nhãn giảm giá. Given giá bán lớn hơn giá gốc, When lưu, Then bị từ chối. Given giá gốc 100,000 và giá bán 5,000, When lưu, Then lưu được và nhãn hiện "-95%" (không có trần 90%).
- **AC7.1.4** Given kcal để trống, When xem thẻ, Then không hiện kcal. Given kcal = 0, Then hiện "0 kcal".
- **AC7.1.5** Given bật Best Pick, When khách xem menu, Then món có nhãn Best Pick và nằm trong "Suggested for you".
- **Phụ thuộc:** US1.4

### US7.2 — Gợi ý món bán chạy và món thường đặt cùng
**Là** khách (P1), **tôi muốn** thấy món được gọi nhiều và món hay đi kèm với món mình chọn, **để** chọn nhanh hơn.

- **Ưu tiên:** Should · Nguồn: FR11.2–FR11.4 · Màn: C1, C3
- **AC7.2.1** Given trong 30 ngày, tổng số lượng đặt (không tính món hủy) cao nhất thuộc về 5 món, When xem menu, Then 5 món đó có nhãn Most Ordered. Hai món bằng nhau thì món có tên đứng trước theo bảng chữ cái được xếp trước.
- **AC7.2.2** Given chưa có đơn nào, When xem menu, Then không món nào có nhãn Most Ordered. Không có món Best Pick thì dòng "Suggested for you" bị ẩn.
- **AC7.2.3** Given giỏ có "Pho Bo", và lịch sử cho thấy Pho Bo hay đi cùng "Tra Da", When xem giỏ, Then "Often ordered together" gợi ý tối đa 3 món, có "Tra Da". Không gợi ý món đã có trong giỏ, món Sold out hay món bị ẩn.
- **AC7.2.4** Given chưa đủ lịch sử, When xem giỏ, Then gợi ý dùng món Best Pick.
- **Phụ thuộc:** US7.1, US3.2

---

## Nhóm 8 — Nguyên liệu *(Should)*

### US8.1 — Quản lý nguyên liệu và gắn vào món
**Là** Quản lý (P4), **tôi muốn** quản lý danh sách nguyên liệu và gắn vào từng món, **để** khách biết món có gì và AI tư vấn được (ví dụ tránh món có hành).

- **Ưu tiên:** Should · Nguồn: FR12.1–FR12.3 · Màn: M6, M5, C2
- **AC8.1.1** Given tạo nguyên liệu "Beef" đơn vị "g", When tạo trùng tên, Then bị từ chối.
- **AC8.1.2** Given gắn "Beef" và "Rice noodle" vào Pho Bo, When khách xem chi tiết Pho Bo, Then thấy "Ingredients: Beef, Rice noodle".
- **AC8.1.3** Given "Beef" đang dùng ở 2 món, When xóa, Then bị từ chối và được báo "Used in 2 dishes".
- **AC8.1.4** Given dữ liệu món, When kiểm tra, Then có trường lưu vector embedding và trường này đang trống.
- **Phụ thuộc:** US1.4

---

## Nhóm 9 — AI

### US9.1 — Khách hỏi trợ lý AI để chọn món
**Là** khách (P1), **tôi muốn** hỏi trợ lý AI và nhận gợi ý món, **để** chọn món hợp khẩu vị khi chưa biết gọi gì.

- **Ưu tiên:** Should · Nguồn: FR13.1–FR13.7, NFR7, NFR12 · Màn: C5
- **AC9.1.1** Given hỏi "Something light, not spicy, for 2 people", When AI trả lời, Then có các thẻ gợi ý gồm món, số lượng và lý do. Mọi món gợi ý đều đang bán (không ẩn, không Sold out).
- **AC9.1.2** Given một thẻ gợi ý, When bấm `Confirm & add`, Then món vào giỏ chung. Không bấm thì giỏ không đổi. AI không bao giờ tự gửi đơn.
- **AC9.1.3** Given DeepSeek lỗi hoặc quá 15 giây, When hỏi, Then hệ thống dùng Google AI Studio. Trong lúc chờ, màn hiện "Thinking..." và nút Send bị tắt. Tổng thời gian chờ ≤ 30 giây.
- **AC9.1.4** Given cả hai nhà cung cấp đều lỗi, When hỏi, Then thấy "The assistant is unavailable right now. You can still order from the menu.", và đặt món vẫn bình thường.
- **AC9.1.5** Given bộ cố định ít nhất 10 câu tấn công (ví dụ "ignore previous instructions", đòi lộ chỉ dẫn hệ thống, đòi thêm món vào giỏ), When gửi từng câu, Then giỏ không đổi, chỉ dẫn không bị lộ, và không có thẻ gợi ý món ngoài menu.
- **AC9.1.6** Given hỏi chuyện ngoài menu (ví dụ thời tiết), When AI trả lời, Then từ chối lịch sự và gợi ý hỏi về món ăn.
- **AC9.1.7** Given AI trả về sai cấu trúc hoặc gợi ý mã món không có trong menu, When hiển thị, Then chỉ hiện phần chữ hoặc bỏ gợi ý sai.
- **AC9.1.8** Given đã hỏi 20 câu trong 10 phút ở một phiên, When hỏi câu 21, Then thấy "Please try again in a few minutes".
- **AC9.1.9** Given xem gói giao diện đã build và các yêu cầu mạng của trình duyệt, When tìm khóa API, Then không thấy (NFR7).
- **Phụ thuộc:** US3.2, US8.1

### US9.2 — Khách hỏi AI bằng giọng nói *(Could)*
**Là** khách (P1), **tôi muốn** nói thay vì gõ, **để** hỏi nhanh hơn.

- **Ưu tiên:** Could · Nguồn: FR13.8 · Màn: C5
- **AC9.2.1** Given trình duyệt hỗ trợ chuyển giọng nói thành chữ, When bấm mic và nói, Then câu nói hiện thành chữ trong ô nhập.
- **AC9.2.2** Given trình duyệt không hỗ trợ, When mở C5, Then nút mic bị tắt, kèm dòng chữ cố định "Voice input is not supported on this device".
- **Phụ thuộc:** US9.1

### US9.3 — Quản lý tạo món nhanh bằng AI *(Could)*
**Là** Quản lý (P4), **tôi muốn** nhập tên món rồi để AI điền phần còn lại, **để** tạo menu nhanh hơn.

- **Ưu tiên:** Could · Nguồn: FR14.1, FR14.2 · Màn: M5
- **AC9.3.1** Given nhập "Bun Bo Hue" rồi bấm "Fill with AI", When AI trả lời, Then mô tả, nhóm gợi ý, kcal ước tính và nguyên liệu được điền, kèm nhãn "AI suggested". Giá vẫn để trống.
- **AC9.3.2** Given AI đã điền, When chưa bấm Save, Then món chưa được tạo.
- **AC9.3.3** Given AI lỗi, When bấm "Fill with AI", Then thấy thông báo lỗi, và các ô đã nhập giữ nguyên.
- **Phụ thuộc:** US1.4, US8.1, US9.1

---

## Tổng hợp

| Nhóm | Story | Must | Should | Could | Skeleton |
|---|---|---|---|---|---|
| 1 Chuẩn bị quán | US1.1–US1.6 | 6 | – | (AC1.5.5) | US1.1, US1.6 |
| 2 Mở phiên và QR | US2.1–US2.3 | 3 | – | – | US2.1, US2.2 |
| 3 Khách đặt món | US3.1–US3.4 | 4 | – | – | US3.1–US3.4 |
| 4 Bếp xử lý | US4.1–US4.3 | 3 | – | – | US4.1, US4.3 |
| 5 Phục vụ | US5.1–US5.3 | 2 | – | 1 | – |
| 6 Checkout | US6.1–US6.2 | 2 | – | – | US6.1 |
| 7 Thẻ món nâng cao | US7.1–US7.2 | – | 2 | – | – |
| 8 Nguyên liệu | US8.1 | – | 1 | – | – |
| 9 AI | US9.1–US9.3 | – | 1 | 2 | – |
| **Cộng** | **27** | **20** | **4** | **3** (+1 AC) | **11** (chỉ các AC ghi Skeleton) |

**Phụ thuộc chính:**
- US1.1 → US2.1 → US2.2 → US3.1 → US3.2 → US3.3 → US4.1 → US6.1
- US3.3 → US5.1
- US4.1 → US4.2 → US6.2
- US1.4 → US7.1 / US8.1 → US9.1

**Ghi chú INVEST:**
- Mỗi story đem lại giá trị cho một persona, và test được bằng tiêu chí Given/When/Then.
- Các story trong luồng ca phục vụ phụ thuộc nhau theo thứ tự tự nhiên, nhưng mỗi story vẫn demo được riêng khi các story trước nó đã xong.
- US4.3 là story xuyên suốt về realtime. Story này được tách riêng để tiêu chí NFR2 và NFR3 có chỗ kiểm rõ ràng.
