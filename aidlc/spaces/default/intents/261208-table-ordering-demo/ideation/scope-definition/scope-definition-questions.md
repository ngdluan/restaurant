# Câu hỏi làm rõ — Scope Definition

Đầu vào: `intent-statement.md`, `feasibility-assessment.md`, `constraint-register.md`, `raid-log.md`.

Đã chốt ở các bước trước (không hỏi lại): ca phục vụ hoàn chỉnh (1-A/1-B, QR có hạn, phục vụ đặt hộ, bếp cập nhật trạng thái qua SSE, checkout thu hồi quyền); cài đặt quán cơ bản; checkout hiển thị tổng tiền; giao diện tiếng Anh; AI tư vấn ở màn chọn món với khách xác nhận từng gợi ý; ngoài bản đầu: kho, đặt chỗ, SSO, thiết bị tại quán, cấu hình quán nâng cao, thanh toán trực tuyến; một người làm, dưới 2 tuần, không CI.

## Q1. [Chủ sản phẩm] AI tư vấn có mức ưu tiên nào trong bản demo?

Bối cảnh: bạn đã đưa AI tư vấn vào bản demo. Với thời hạn dưới 2 tuần và một người làm, cần biết bản demo có được coi là "đạt" nếu thiếu AI hay không.

A. Must — bản demo không đạt nếu thiếu AI tư vấn
B. Should — làm ngay sau khi ca phục vụ chạy ổn; được cắt nếu trễ hạn
C. Could — chỉ làm nếu còn dư thời gian
D. Chưa quyết định
X. Other (please specify)

[Answer]: B. Should — làm ngay sau khi ca phục vụ chạy ổn; được cắt nếu trễ hạn

## Q2. [Chủ sản phẩm] Menu món ăn trong bản demo được tạo bằng cách nào?

Bối cảnh: yêu cầu ban đầu không nói tới việc quản lý menu; mockup có nhóm món (Mains, Noodle Soups, Starters, Drinks), ảnh, mô tả, giá.

A. Quản lý tạo/sửa/ẩn món, nhóm món, giá, ảnh, mô tả ngay trong giao diện quản lý
B. Menu nạp sẵn bằng dữ liệu mẫu; trong giao diện chỉ bật/tắt "đang bán" cho từng món
C. Menu nạp sẵn hoàn toàn, không có màn hình quản lý menu
D. Chưa quyết định
X. Other (please specify)

[Answer]: A. Quản lý tạo/sửa/ẩn món, nhóm món, giá, ảnh, mô tả ngay trong giao diện quản lý

## Q3. [Chủ sản phẩm] Nhân viên (quản lý, phục vụ, bếp) vào hệ thống thế nào?

Bối cảnh: docs/brief.md nói người dùng đăng nhập được có thể chuyển qua lại giữa các vai trò theo quyền được cấp; phân quyền chi tiết do quản lý cài đặt đã nằm trong backlog (cấu hình quán nâng cao).

A. Mỗi nhân viên có tài khoản và mật khẩu riêng, gắn một vai trò cố định (quản lý / phục vụ / bếp); tài khoản được nạp sẵn
B. Mỗi tài khoản có thể có nhiều vai trò và chuyển qua lại; tài khoản và vai trò được nạp sẵn
C. Không cần đăng nhập: chọn vai trò trên màn hình (chỉ để demo)
D. Chưa quyết định
X. Other (please specify)

[Answer]: X. thông tin user phiên bản demo được seeding sẵn 1 danh sách user theo role để có thể demo cùng với danh sách món ăn và nguyên liệu cũng được seeding. có màn để admin add account mới cho nhân viên. admin có thể update user role.

## Q4. [Chủ sản phẩm] Những thông tin nào trên thẻ món trong mockup cần có trong bản demo? (select all that apply)

Bối cảnh: mockup `customer-ordering-stitch..html` hiển thị giá gốc và % giảm giá, nhãn "Best Pick"/"Top Order", calo (kcal), và "10 left"/"Unlimited". Số lượng còn lại thuộc quản lý kho, đang nằm trong backlog.

A. Giá gốc và phần trăm giảm giá do quản lý đặt
B. Nhãn nổi bật: "Best Pick" (quản lý chọn) và "Most Ordered" (tính từ số đơn thực tế)
C. Lượng calo
D. Không có thông tin nào kể trên — chỉ tên, ảnh, mô tả, giá
X. Other (please specify)

[Answer]: A, B, C, X. Hiển thị lượng kcal của món nếu có. khởi tạo món ăn quản lý nhập tên món ăn có thể gọi tới agent để fill những thông tin còn lại và fill nguyên liệu. hỗ trợ quản lý tạo món nhanh. Ảnh món ăn upload lên hiện tại store ở trong thư mục chưa cần sử dụng các dịch vụ ngoài như s3 .... (phần này là có thể làm nếu đủ thời gian)

## Q5. [Chủ sản phẩm] Nếu trễ hạn, cắt phần nào trước? (select all that apply)

Bối cảnh: rủi ro lớn nhất trong raid-log là không kịp dưới 2 tuần (R1). Phần cốt lõi của ca phục vụ không bị cắt.

A. AI tư vấn
B. Màn hình cài đặt quán (tạm dùng tên/logo nạp sẵn)
C. Màn hình quản lý menu (tạm dùng menu nạp sẵn)
D. Tìm kiếm và lọc món (giữ lại phần duyệt theo nhóm món)
X. Other (please specify)

[Answer]: X. cứ để theo các user story để implement dần dần. tại thời điểm show POC sẽ đi những user story đã hoàn thành.

## Q6. [Quản lý dự án] Thứ tự thực hiện ưu tiên theo hướng nào?

Bối cảnh: feasibility-assessment đề xuất kiểm chứng sớm 4 điểm chưa chắc (S1 Bun + TanStack Start, S2 ADK trên Bun, S3 ADK gọi DeepSeek, S4 SSE qua Cloudflare tunnel).

A. Rủi ro trước: kiểm chứng S1–S4 trong 1–2 ngày đầu, rồi dựng ca phục vụ từ đầu tới cuối ở mức đơn giản nhất, rồi làm dày từng phần, AI cuối cùng
B. Giá trị trước: làm màn hình khách đặt món thật đẹp trước, phần còn lại sau
C. Theo phụ thuộc: dữ liệu → API → các màn hình, từng lớp một
D. Chưa quyết định
X. Other (please specify)

[Answer]: A. Rủi ro trước: kiểm chứng S1–S4 trong 1–2 ngày đầu, rồi dựng ca phục vụ từ đầu tới cuối ở mức đơn giản nhất, rồi làm dày từng phần, AI cuối cùng

## Q7. [Chủ sản phẩm] Thứ tự backlog cho các mục ngoài bản đầu là gì?

Bối cảnh: yêu cầu ban đầu muốn backlog có thứ tự. Các mục: cấu hình quán nâng cao (ngôn ngữ, quảng cáo khi không hoạt động, phân quyền), kho và nguyên liệu, thiết bị đặt món tại quán, đặt chỗ trước, SSO và tài khoản khách, thanh toán trực tuyến.

A. Cấu hình quán nâng cao → Kho và nguyên liệu → Thiết bị tại quán → Đặt chỗ trước → SSO và tài khoản khách → Thanh toán trực tuyến
B. Kho và nguyên liệu → Cấu hình quán nâng cao → Thiết bị tại quán → Đặt chỗ trước → SSO và tài khoản khách → Thanh toán trực tuyến
C. Đặt chỗ trước → SSO và tài khoản khách → Kho và nguyên liệu → Cấu hình quán nâng cao → Thiết bị tại quán → Thanh toán trực tuyến
D. Chưa quyết định — để tôi đề xuất theo phụ thuộc kỹ thuật
X. Other (please specify)

[Answer]: A. Cấu hình quán nâng cao → Kho và nguyên liệu → Thiết bị tại quán → Đặt chỗ trước → SSO và tài khoản khách → Thanh toán trực tuyến

## Q8. [Chủ sản phẩm] Một bàn có tối đa bao nhiêu phiên cùng lúc, và bàn được tạo thế nào?

Bối cảnh: kịch bản demo dùng hai phiên 1-A và 1-B trên cùng bàn vật lý.

A. Không giới hạn số phiên trên một bàn; bàn được nạp sẵn (không có màn hình quản lý bàn)
B. Không giới hạn số phiên; quản lý tạo/sửa bàn trong giao diện quản lý
C. Tối đa 2 phiên mỗi bàn; bàn được nạp sẵn
D. Chưa quyết định
X. Other (please specify)

[Answer]: B. Không giới hạn số phiên; quản lý tạo/sửa bàn trong giao diện quản lý

## Q9. [Chủ sản phẩm] Nguyên liệu dùng vào việc gì trong bản demo?

Bối cảnh: ở Q3 và Q4 bạn nói danh sách nguyên liệu được nạp sẵn và AI có thể điền nguyên liệu khi tạo món nhanh. Nhưng kho và nguyên liệu (số lượng tồn, giới hạn món theo nguyên liệu, cảnh báo sắp hết) đang nằm trong backlog.

A. Chỉ là danh sách thành phần của món (tên nguyên liệu gắn với món), để hiển thị và để AI tư vấn biết món có gì (ví dụ tránh món cay/dị ứng); không có số lượng tồn
B. Như A, kèm tỉ lệ nguyên liệu cho mỗi món, nhưng chưa trừ tồn kho
C. Đưa phần kho cơ bản vào bản demo (tồn kho, trừ khi đặt món)
D. Chưa quyết định
X. Other (please specify)

[Answer]: X. Nguyên liệu là những thứ để tạo nên món ăn ý bạn. cần có user story để quản lý nguyên liệu này. phần này có ưu tiên thấp hơn món ăn. sau này quản lý có thể quản lý nguyên liệu thừa thiếu... và phần nguyên liệu này như bạn nói cũng là một phần quan trọng trong thông tin món ăn để ai có thể tư vấn.

## Q10. [Chủ sản phẩm] "Admin" là ai, và một nhân viên có thể giữ mấy vai trò?

Bối cảnh: ở Q3 bạn nói admin thêm tài khoản nhân viên và đổi vai trò của họ. docs/brief.md nhắc tới một "super admin" được tạo lúc khởi tạo hệ thống, và người dùng có thể chuyển qua lại giữa các vai trò.

A. Admin chính là vai trò Quản lý; mỗi nhân viên có đúng một vai trò, admin đổi được vai trò đó
B. Admin là tài khoản super admin riêng, nạp sẵn lúc khởi tạo; Quản lý là vai trò khác; mỗi nhân viên có một vai trò
C. Như A hoặc B, nhưng mỗi nhân viên có thể giữ nhiều vai trò và chuyển qua lại khi đang làm việc
D. Chưa quyết định
X. Other (please specify)

[Answer]: B. Admin là tài khoản super admin riêng, nạp sẵn lúc khởi tạo; Quản lý là vai trò khác; mỗi nhân viên có một vai trò

## Consolidated Summary Confirmation

Does this all look correct before I generate the artifact?

- AI tư vấn: Should — làm ngay sau khi ca phục vụ chạy ổn, được cắt nếu trễ (Q1)
- Menu: quản lý menu đầy đủ trong giao diện quản lý — tạo/sửa/ẩn món, nhóm món, giá, ảnh, mô tả (Q2)
- Thẻ món: giá gốc + % giảm giá, nhãn "Best Pick"/"Most Ordered", lượng kcal nếu có (Q4)
- Tạo món nhanh bằng AI: quản lý nhập tên món, agent điền phần còn lại và nguyên liệu; ảnh món upload lưu trong thư mục cục bộ, chưa dùng dịch vụ ngoài — làm nếu đủ thời gian (Q4)
- Nguyên liệu: là thành phần tạo nên món, phần quan trọng của thông tin món để AI tư vấn; có user story quản lý nguyên liệu, ưu tiên thấp hơn món ăn; quản lý thừa/thiếu nguyên liệu để sau (Q9)
- Người dùng: dữ liệu nạp sẵn gồm danh sách user theo vai trò, món ăn và nguyên liệu (Q3); super admin riêng nạp sẵn lúc khởi tạo, thêm tài khoản nhân viên và đổi vai trò; Quản lý là vai trò khác; mỗi nhân viên một vai trò (Q3, Q10)
- Bàn và phiên: không giới hạn số phiên trên một bàn; quản lý tạo/sửa bàn trong giao diện quản lý (Q8)
- Cắt giảm: không chọn trước phần cắt; làm dần theo user story, lúc demo POC chỉ đi qua các user story đã hoàn thành (Q5)
- Thứ tự thực hiện: rủi ro trước — kiểm chứng S1–S4 trong 1–2 ngày đầu, dựng ca phục vụ đầu-cuối đơn giản nhất, làm dày từng phần, AI cuối cùng (Q6)
- Thứ tự backlog: Cấu hình quán nâng cao → Kho và nguyên liệu → Thiết bị tại quán → Đặt chỗ trước → SSO và tài khoản khách → Thanh toán trực tuyến (Q7)

- Looks correct
- Request changes

[Answer]: Looks correct
