# Câu hỏi làm rõ — Rough Mockups

Đầu vào: `intent-statement.md`, `scope-document.md`, `intent-backlog.md`, mockup tham khảo `docs/design/customer-ordering-stitch..html` và `docs/design/customer-ai-assist-stitch.html`.

Đã chốt ở các bước trước (không hỏi lại): ca phục vụ hoàn chỉnh (bàn 1-A/1-B, QR có hạn, phục vụ đặt hộ, bếp cập nhật trạng thái qua SSE, checkout thu hồi quyền); giao diện tiếng Anh; AI tư vấn ở màn chọn món, khách xác nhận từng gợi ý; quản lý menu đầy đủ; nguyên liệu; quản trị tài khoản (super admin, mỗi nhân viên một vai trò); cài đặt quán cơ bản (tên, logo, liên hệ).

## Q1. [Thiết kế] Mỗi vai trò dùng giao diện trên thiết bị nào?

Bối cảnh: khách quét QR bằng điện thoại. Bếp, phục vụ và quản lý chưa xác định thiết bị; điều này quyết định bố cục chính của từng màn.

A. Khách: điện thoại; phục vụ: điện thoại; bếp: máy tính bảng ngang; quản lý/admin: máy tính
B. Khách: điện thoại; phục vụ, bếp, quản lý: máy tính bảng
C. Tất cả màn hình đều responsive, thiết kế ưu tiên điện thoại
D. Chưa quyết định
X. Other (please specify)

[Answer]: Khách và phục vụ dùng điện thoại bết dùng màn hình lớn quay ngang. quản lý admin dùng máy tính. có một màn lớn để hỗ trợ đặt hàng kiểu hỗ trợ cho các quán có thể thoải mái chọn bàn tự do như kiểu KFC. hoặc đặt đồ mang về. không cần match bàn với thực đơn. -> sau này có thể tạo ra trang để mua hàng online hoặc đặt chỗ trước online --> xem xét đưa vào backlog nếu còn thời gian thì có thể xem xét triển khai.

## Q2. [Thiết kế] Giao diện bám theo mockup có sẵn đến mức nào?

Bối cảnh: hai file trong `docs/design/` có bảng màu, thẻ món (ảnh bên trái, % giảm giá, "10 left", kcal), giỏ hàng bên phải trên màn rộng, trợ lý AI "AZ Zenny".

A. Bám sát mockup cho màn khách (bố cục, thẻ món, màu); màn nhân viên dùng mặc định shadcn/ui
B. Bám sát mockup cho mọi màn, kể cả màn nhân viên
C. Chỉ lấy cảm hứng; tất cả dùng mặc định shadcn/ui, màu chính lấy từ cài đặt quán
D. Chưa quyết định
X. Other (please specify)

[Answer]: C. Chỉ lấy cảm hứng; tất cả dùng mặc định shadcn/ui, màu chính lấy từ cài đặt quán

## Q3. [Thiết kế] Trợ lý AI xuất hiện thế nào trên màn chọn món của khách?

Bối cảnh: mockup có cả chat và giọng nói, nút "Confirm & Add" cho từng gợi ý.

A. Nút nổi mở khung chat dạng bảng trượt từ dưới lên (điện thoại); chỉ chat chữ
B. Như A, có thêm nhập bằng giọng nói
C. Một tab riêng "Ask AI" cạnh tab menu và giỏ hàng; chỉ chat chữ
D. Chưa quyết định
X. Other (please specify)

[Answer]: B. Như A, có thêm nhập bằng giọng nói

## Q4. [Thiết kế] Màn bếp hiển thị đơn theo cách nào, với những trạng thái nào?

Bối cảnh: bếp nhận đơn và cập nhật trạng thái theo thời gian thực; các trạng thái chưa được chốt.

A. Bảng cột (kanban) theo trạng thái: New → Cooking → Ready → Served; mỗi thẻ là một đơn theo bàn/phiên
B. Danh sách từng món (không gom theo đơn), mỗi món có trạng thái riêng
C. Thẻ theo đơn, bên trong từng món có trạng thái riêng (đơn hoàn tất khi mọi món xong)
D. Chưa quyết định
X. Other (please specify)

[Answer]: A. Bảng cột (kanban) theo trạng thái: New → Cooking → Ready → Served; mỗi thẻ là một đơn theo bàn/phiên

## Q5. [Thiết kế] Quản lý mở phiên và đưa QR cho khách như thế nào?

Bối cảnh: một bàn có thể có nhiều phiên (1-A, 1-B); QR có thời hạn.

A. Sơ đồ/lưới bàn; bấm bàn → "Open session" → hiện QR toàn màn hình để khách quét ngay trên máy
B. Như A, và có thêm nút in QR
C. Danh sách phiên dạng bảng; QR mở trong hộp thoại
D. Chưa quyết định
X. Other (please specify)

[Answer]: A. Sơ đồ/lưới bàn; bấm bàn → "Open session" → hiện QR toàn màn hình để khách quét ngay trên máy

## Q6. [Thiết kế] Phục vụ đặt món hộ khách bằng màn nào?

A. Dùng lại đúng màn menu của khách, có thêm thanh chọn bàn/phiên ở trên cùng
B. Màn riêng gọn hơn: tìm nhanh theo tên, danh sách dạng dòng, không ảnh lớn
C. Chưa quyết định
X. Other (please specify)

[Answer]: tạm thời có thể tận dụng lại màn menu của khách. nhưng nếu có thời gian thì nên có màn riêng tối ưu cho điện thoại để phục vụ đặt đơn gắn khách nhanh hơn. như các máy đặt đơn ở các quán trước mình đã có từng dùng -> chọn danh sách món. -> chọn target nếu có -> place đơn.

## Q7. [Thiết kế] Khách thấy gì sau khi gửi đơn và khi phiên đã checkout hoặc QR hết hạn?

A. Sau khi gửi: trang "Your orders" với trạng thái từng món cập nhật trực tiếp; khi bị thu hồi: màn chặn "Session closed — please ask staff"
B. Sau khi gửi: chỉ thông báo thành công, quay lại menu; khi bị thu hồi: màn chặn như A
C. Chưa quyết định
X. Other (please specify)

[Answer]: với máy người dùng thì nếu là điện thoại thì màn chính sẽ show danh sách món ăn. nút danh sách đã đặt colapse vào thành một button history ở menu. bấm vào thì có danh sách các món đã đặt và status. hiển thị món đã phục vụ ở dưới cùng. các món đang làm theo thứ tự từ cũ tới mới từ trên xuống. màn tablet thì gần giống file design màn chia làm 2 phần. phần bên trái hiển thị carousel danh sách các món ăn (phía trên là categories và các suggestion) (carousel này hỗ trợ swipe để chuyển trang) có pagination. bên phải là history với status. khi chọn món thì sẽ hiển thị danh sách hiện tại đang lựa chọn kiểu như design. ở bên dưới là suggestion những món thường đặt cùng menu này. checkout thì khi bấm thì sẽ có giai đoạn có thể thanh toán bằng tiền mặt tại quầy (add backlog support khách thanh toán không tiền mặt sau này sẽ add các màn hỗ trợ này vào app) nếu đang còn món chưa phục vụ thì sẽ cần nhân viên confirm khách đang còn món a,b,c chưa phục vụ mang về hay tiếp tục đợi để ăn tiếp hoặc hủy một số món chỉ ăn hoặc mang về 1 số món. (có thể linh động theo rule của các quán) sau này một instance app này chỉ phục vụ cho một quán.

## Q8. [Thiết kế] Yêu cầu trợ năng (accessibility) cho bản demo?

A. Mục tiêu WCAG 2.2 AA: tương phản đủ, dùng được bằng bàn phím, nhãn cho trình đọc màn hình, vùng chạm tối thiểu 44px
B. Chỉ những gì shadcn/ui có sẵn, không kiểm tra thêm
C. Chưa quyết định
X. Other (please specify)

[Answer]: C. Chưa quyết định

## Q9. [Chủ sản phẩm] Màn hình lớn tự đặt món (chọn chỗ ngồi tự do kiểu KFC hoặc mang về) xếp ở đâu?

Bối cảnh: câu trả lời Q1 thêm một màn hình lớn tại quán cho khách tự đặt, không gắn đơn với bàn, hỗ trợ mang về; về sau có thể mở rộng thành đặt hàng hoặc đặt chỗ online. Ở bước Scope Definition, "thiết bị tại quán" đã nằm trong backlog sau demo (BL-03).

A. Đưa vào danh sách công việc của demo với mức Could (làm sau IB-16 nếu còn thời gian); phác thảo khung màn hình ngay ở bước này
B. Giữ ở backlog sau demo (gộp vào BL-03), chỉ ghi chú hướng mở rộng (đặt online, đặt chỗ online); không phác thảo màn hình
C. Đưa vào demo với mức Should, xếp trước AI tư vấn
X. Other (please specify)

[Answer]: B. Giữ ở backlog sau demo (gộp vào BL-03), chỉ ghi chú hướng mở rộng (đặt online, đặt chỗ online); không phác thảo màn hình

## Q10. [Thiết kế] Nhập bằng giọng nói cho trợ lý AI xử lý thế nào?

Bối cảnh: bạn chọn có giọng nói (Q3). DeepSeek không nhận âm thanh; trình duyệt có sẵn tính năng chuyển giọng nói thành chữ nhưng mức hỗ trợ khác nhau giữa các trình duyệt (iOS Safari hạn chế hơn).

A. Dùng tính năng chuyển giọng nói thành chữ của trình duyệt; trình duyệt không hỗ trợ thì ẩn nút micro, khách vẫn chat bằng chữ
B. Gửi âm thanh lên Google AI Studio để chuyển thành chữ
C. Giọng nói xếp mức Could, làm sau khi chat chữ chạy ổn
X. Other (please specify)

[Answer]: tạm thời sẽ sử dụng sẵn có của trình duyệt hoặc thiết bị. sau này sẽ add một bản app react native build app cho máy tại bàn(không cần đưa vào backlog phát triển độc lập sau). nếu trình duyệt hoặc thiết bị không support thì disable nút micro hoặc đơn giản show tootip thông báo là thiết bị/ trình duyệt không hỗ trợ là được. function hày cũng kiểu could. chỉ làm khi đủ thời gian.

## Q11. [Thiết kế] Bố cục máy tính bảng cho khách (2 cột như mockup) dùng trên thiết bị nào?

Bối cảnh: câu trả lời Q7 mô tả bố cục riêng cho màn tablet của khách. Q1 nói khách dùng điện thoại, và thiết bị đặt tại quán đang nằm ở backlog (BL-03).

A. Màn khách là responsive: điện thoại dùng bố cục 1 cột; màn rộng (tablet hoặc máy tính, kể cả khi khách quét QR bằng tablet riêng) dùng bố cục 2 cột. Không có thiết bị gắn cố định tại bàn trong demo.
B. Quán đặt sẵn tablet tại bàn chạy bố cục 2 cột; đưa vào demo (kéo một phần BL-03 lên)
C. Demo chỉ làm bố cục điện thoại; bố cục tablet đưa vào backlog
X. Other (please specify)

[Answer]: A. Màn khách là responsive: điện thoại dùng bố cục 1 cột; màn rộng (tablet hoặc máy tính, kể cả khi khách quét QR bằng tablet riêng) dùng bố cục 2 cột. Không có thiết bị gắn cố định tại bàn trong demo.

## Q12. [Chủ sản phẩm] Ở màn đặt hộ nhanh của phục vụ, "chọn target nếu có" nghĩa là gì?

Bối cảnh: câu trả lời Q6 mô tả luồng: chọn món → chọn target nếu có → đặt đơn.

A. Chọn bàn/phiên (ví dụ 1-A) mà đơn thuộc về; bỏ qua nếu phục vụ đã vào từ trang của phiên đó
B. Chọn người cụ thể trong phiên (ví dụ "khách 2") để biết món của ai
C. Ghi chú cho món (ít cay, không hành...) và chọn bàn/phiên
X. Other (please specify)

[Answer]: A. Chọn bàn/phiên (ví dụ 1-A) mà đơn thuộc về; bỏ qua nếu phục vụ đã vào từ trang của phiên đó

## Consolidated Summary Confirmation

Does this all look correct before I generate the artifact?

- Thiết bị: khách và phục vụ dùng điện thoại; bếp dùng màn hình lớn xoay ngang; quản lý và super admin dùng máy tính (Q1)
- Màn khách responsive: điện thoại 1 cột, danh sách món là màn chính, nút "History" trên thanh menu mở danh sách món đã đặt kèm trạng thái (món đang làm xếp từ cũ đến mới, món đã phục vụ ở cuối); màn rộng 2 cột: trái là danh mục + gợi ý + carousel món vuốt được có phân trang, phải là History; khi chọn món thì hiện giỏ đang chọn như mockup, dưới giỏ là gợi ý "món thường đặt cùng"; không có thiết bị gắn cố định tại bàn trong demo (Q7, Q11)
- Phong cách: chỉ lấy cảm hứng từ mockup; dùng mặc định shadcn/ui, màu chính lấy từ cài đặt quán (Q2)
- Trợ lý AI: nút nổi mở bảng chat trượt lên; nhập giọng nói dùng sẵn của trình duyệt/thiết bị, không hỗ trợ thì tắt nút micro kèm tooltip; giọng nói ở mức Could. App React Native cho máy tại bàn là việc độc lập về sau, không đưa vào backlog (Q3, Q10)
- Bếp: kanban theo đơn, cột New → Cooking → Ready → Served, mỗi thẻ là một đơn của một bàn/phiên (Q4)
- Mở phiên: lưới bàn → bấm bàn → "Open session" → QR toàn màn hình để khách quét ngay (Q5)
- Phục vụ đặt hộ: tạm dùng lại màn menu của khách với thanh chọn bàn/phiên; màn đặt nhanh riêng cho điện thoại (chọn món → chọn bàn/phiên nếu chưa có → đặt đơn) ở mức Could (Q6, Q12)
- Checkout: thanh toán tiền mặt tại quầy; nếu còn món chưa phục vụ, nhân viên xác nhận với khách cho từng món: mang về, tiếp tục đợi, hoặc hủy (Q7). Giả định: chọn "tiếp tục đợi" thì hủy lượt checkout này, phiên vẫn mở và checkout lại sau
- Backlog thêm: màn lớn tự đặt món (chỗ ngồi tự do kiểu KFC, mang về; không gắn bàn) gộp vào BL-03 kèm hướng đặt hàng online và đặt chỗ online (Q1, Q9); thanh toán không tiền mặt gộp vào BL-06 (Q7)
- Mỗi bản cài app chỉ phục vụ một quán (Q7)
- Gợi ý "món thường đặt cùng" — giả định: tính từ lịch sử đơn, xếp cùng IB-13 (Should); chưa có lịch sử thì dùng món "Best Pick" do quản lý chọn
- Trợ năng: chưa quyết định (Q8). Giả định: dùng mặc định của shadcn/ui, vùng chạm tối thiểu 44px trên màn khách và phục vụ, mỗi màn có ghi chú tiêu đề/vùng chính/điểm vào bằng bàn phím; không cam kết kiểm tra WCAG AA trong demo

- Looks correct
- Request changes

[Answer]: Looks correct
