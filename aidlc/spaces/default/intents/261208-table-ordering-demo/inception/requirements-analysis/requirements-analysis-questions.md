# Câu hỏi làm rõ — Requirements Analysis

Đầu vào: `intent-statement.md`, `scope-document.md`, `intent-backlog.md`, `wireframes.md`, `user-flow.md`, `team-practices.md`, cùng các điểm mở mà bước review Rough Mockups đã ghi (R-01..R-09).

Đã chốt ở các bước trước (không hỏi lại):
- Ca phục vụ hoàn chỉnh: phiên 1-A/1-B, QR có hạn, phục vụ đặt hộ, bếp cập nhật trạng thái qua SSE, checkout thu hồi quyền.
- Checkout: thanh toán tiền mặt; món chưa phục vụ thì chọn mang về / đợi / hủy.
- Mức ưu tiên các phần việc: MoSCoW.
- Màn hình và luồng theo wireframes.
- Kiểm thử test-after, không đặt mức phủ tối thiểu.

Những góc có thể tự đặt mặc định hợp lý sẽ được ghi thành giả định trong `requirements.md` để bạn sửa nếu cần. Dưới đây chỉ hỏi những quy tắc kinh doanh mà bạn quyết.

## Q1. [Chủ sản phẩm] QR của một phiên có hạn bao lâu?

A. Cố định 3 giờ kể từ lúc mở phiên; quản lý tạo lại QR được nếu hết hạn
B. Có hiệu lực tới khi checkout; QR chỉ dùng để vào trong 15 phút đầu, ai đã vào thì dùng tiếp tới checkout
C. Quản lý chọn thời hạn khi mở phiên (1h / 2h / 3h / tới khi checkout)
D. Chưa quyết định
X. Other (please specify)

[Answer]: B. Có hiệu lực tới khi checkout; QR chỉ dùng để vào trong 15 phút đầu, ai đã vào thì dùng tiếp tới checkout

## Q2. [Chủ sản phẩm] Nhiều điện thoại cùng quét QR của một phiên thì giỏ hàng thế nào?

A. Mỗi điện thoại có giỏ riêng; đơn gửi đi đều vào chung phiên, ai cũng thấy History chung của phiên
B. Giỏ dùng chung trong phiên, cập nhật trực tiếp trên mọi điện thoại
C. Chỉ một điện thoại được đặt món cho mỗi phiên (điện thoại đầu tiên quét)
D. Chưa quyết định
X. Other (please specify)

[Answer]: X. giỏ chung đặt về một nơi. sau này có thể ghi chú cho đơn. nên có đánh dấu thiết bị nếu team muốn split bill. điện thoại lúc vào có thể tạo qr phiên cho điện thoại khác vào đặt.

## Q3. [Chủ sản phẩm] Sau khi gửi đơn, có hủy hoặc sửa đơn được không?

A. Khách không tự hủy; nhân viên (phục vụ hoặc quản lý) hủy được món khi bếp chưa bắt đầu làm (còn ở New)
B. Khách tự hủy được món khi bếp chưa bắt đầu làm; sau đó phải nhờ nhân viên
C. Không ai hủy được, trừ lúc checkout
D. Chưa quyết định
X. Other (please specify)

[Answer]: B. Khách tự hủy được món khi bếp chưa bắt đầu làm; sau đó phải nhờ nhân viên

## Q4. [Chủ sản phẩm] Trạng thái (New / Cooking / Ready / Served) gắn với cả đơn hay từng món?

Bối cảnh: bảng bếp là kanban theo đơn (mỗi thẻ là một đơn), còn History của khách hiển thị theo từng món.

A. Theo cả đơn: mọi món trong một đơn đi cùng nhau; History hiển thị mỗi món theo trạng thái của đơn chứa nó
B. Theo từng món: bếp chuyển từng món trong thẻ đơn; thẻ đơn sang cột kế tiếp khi mọi món đều đã sang
C. Chưa quyết định
X. Other (please specify)

[Answer]: B. Theo từng món: bếp chuyển từng món trong thẻ đơn; thẻ đơn sang cột kế tiếp khi mọi món đều đã sang

## Q5. [Chủ sản phẩm] Ai được chuyển món/đơn sang "Served"?

A. Cả phục vụ và bếp
B. Chỉ phục vụ (người mang món ra)
C. Chỉ bếp
D. Chưa quyết định
X. Other (please specify)

[Answer]: A. Cả phục vụ và bếp

## Q6. [Chủ sản phẩm] Nhãn "Sold out" (hết món) được đặt thế nào? Tồn kho nằm ngoài bản demo.

A. Một công tắc riêng "Sold out" do quản lý hoặc bếp bật/tắt; món vẫn hiện nhưng không đặt được. Khác với "ẩn món" (không hiện)
B. Không có "Sold out"; hết món thì quản lý ẩn món
C. Như A, và bếp bật được ngay từ màn bếp
D. Chưa quyết định
X. Other (please specify)

[Answer]: X. có thể setting bởi phục vụ và nhân viên quản lý. backlog có thể phát triển thêm setting tồn kho theo số lượng đã nấu và tồn kho của nguyên liệu. ví dụ món a tạo ra từ nguyên liệu 1,2,3 theo tỉ lệ công thức nào đó. trong sản phầm có thể set tồn kho theo nguyên liệu. theo tồn kho + nguyên liệu. hoặc đặt không giới hạn tồn kho ... cho sản phẩm.

## Q7. [Chủ sản phẩm] Super admin và Quản lý chia quyền thế nào?

A. Super admin chỉ quản lý tài khoản và vai trò; Quản lý làm mọi việc vận hành (phiên, checkout, bàn, menu, nguyên liệu, cài đặt quán)
B. Super admin làm được mọi việc của Quản lý, cộng thêm quản lý tài khoản
C. Như A, nhưng cài đặt quán (tên, logo, liên hệ) do super admin làm
D. Chưa quyết định
X. Other (please specify)

[Answer]: X. đơn giản super admin là tk init. không chuyển role được vai trò thì giống quản lý. recommend là chỉ dùng tk super admin để tạo tài khoản quản lý.

## Q8. [Chủ sản phẩm] Super admin cần làm gì với tài khoản ngoài tạo mới và đổi vai trò?

A. Thêm: đặt lại mật khẩu và khóa/mở khóa tài khoản
B. Chỉ tạo mới và đổi vai trò
C. Thêm: đặt lại mật khẩu, khóa/mở khóa và xóa tài khoản
D. Chưa quyết định
X. Other (please specify)

[Answer]: D. Chưa quyết định

## Q9. [Chủ sản phẩm] Tổng tiền khi checkout có tính thêm khoản nào không?

A. Không: tổng = cộng giá món (giá đã giảm tại thời điểm đặt) × số lượng
B. Có thuế VAT theo % quản lý cài đặt
C. Có thuế VAT và phí phục vụ theo % quản lý cài đặt
D. Chưa quyết định
X. Other (please specify)

[Answer]: X. tạm thời chưa quyết định nhưng cần có task backlog như có thể setup sản phẩm đã bao gồm thuế phí hay chưa bao gồm những phí nào được cộng thêm tỉ lệ như thế nào.

## Q10. [Chủ sản phẩm] Nút "Checkout" và "Close session" khác nhau thế nào?

A. Gộp lại: chỉ có "Checkout"; phiên chưa có đơn thì checkout với tổng 0
B. "Close session" chỉ dùng cho phiên chưa có đơn nào (mở nhầm); phiên có đơn phải "Checkout"
C. "Close session" đóng phiên không tính tiền (ví dụ khách bỏ đi), cần xác nhận và ghi lý do
D. Chưa quyết định
X. Other (please specify)

[Answer]: A. Gộp lại: chỉ có "Checkout"; phiên chưa có đơn thì checkout với tổng 0

## Q11. [Chủ sản phẩm] Khi quản lý tạo lại QR của một phiên, những điện thoại đã vào bằng QR cũ thì sao?

A. Vẫn dùng tiếp; chỉ QR cũ không dùng để vào mới được nữa
B. Bị đẩy ra, phải quét QR mới
C. Chưa quyết định
X. Other (please specify)

[Answer]: X. QR chỉ là mã dùng một lần để vào phiên nếu điện thoại đã vào rồi mà bị miss hoặc cần vào lại thì nhân viên có thể tạo lại QR cho phiên đó. còn nếu phiên mới thì phải close phiên cũ đi.

## Q12. [Chủ sản phẩm] Nhãn "Most Ordered" tính thế nào?

A. Top 5 món có tổng số lượng đặt cao nhất trong 30 ngày gần nhất
B. Top 5 món đặt nhiều nhất từ trước tới nay
C. Top 5 món đặt nhiều nhất trong ngày hôm nay
D. Chưa quyết định
X. Other (please specify)

[Answer]: X. tạm thời để top 5 trong 30 ngày. sau này quản lý có thể setting phần này (backlog)

## Q13. [Chủ sản phẩm] Bếp có được lùi trạng thái khi bấm nhầm không?

A. Có, lùi một bước (ví dụ Ready về Cooking), trừ khi đã Served
B. Không; bấm nhầm thì nhờ quản lý sửa
C. Chưa quyết định
X. Other (please specify)

[Answer]: X. Lùi là bình thường bạn ơi. khi món bị chế biến hỏng thì có options để làm lại là chấp nhận được nhỉ

## Q14. [Chủ sản phẩm] Quản lý có tự tạo tài khoản Phục vụ và Bếp không?

Bối cảnh: Q7 nói super admin là tài khoản khởi tạo, không đổi vai trò được, quyền giống Quản lý, và nên chỉ dùng để tạo tài khoản Quản lý.

A. Có: Quản lý tạo tài khoản và đổi vai trò cho Phục vụ và Bếp; chỉ super admin tạo được tài khoản Quản lý
B. Không: chỉ super admin tạo và đổi vai trò mọi tài khoản
C. Có: Quản lý tạo được mọi vai trò, kể cả Quản lý khác
X. Other (please specify)

[Answer]: A. Có: Quản lý tạo tài khoản và đổi vai trò cho Phục vụ và Bếp; chỉ super admin tạo được tài khoản Quản lý

## Q15. [Chủ sản phẩm] Mã QR dùng một lần (Q11) và "vào trong 15 phút" (Q1) kết hợp thế nào?

A. Mỗi QR chỉ cho một điện thoại vào, và hết hạn sau 15 phút nếu chưa ai dùng; điện thoại đã vào dùng tiếp tới checkout; nhân viên hoặc điện thoại đã vào (Q2) tạo QR mới cho người khác
B. Mỗi QR cho nhiều điện thoại vào trong 15 phút; hết 15 phút thì phải tạo QR mới
X. Other (please specify)

[Answer]: A. Mỗi QR chỉ cho một điện thoại vào, và hết hạn sau 15 phút nếu chưa ai dùng; điện thoại đã vào dùng tiếp tới checkout; nhân viên hoặc điện thoại đã vào (Q2) tạo QR mới cho người khác

## Consolidated Summary Confirmation

Does this all look correct before I generate the artifact?

- QR: mỗi mã chỉ cho một điện thoại vào phiên, hết hạn sau 15 phút nếu chưa dùng; điện thoại đã vào dùng được tới checkout. Nhân viên tạo lại QR cho người bị lỡ hoặc cần vào lại; điện thoại đã vào tạo được QR mời người khác. Điện thoại đã vào trước đó không bị đẩy ra khi tạo QR mới. Muốn phiên mới thì phải đóng phiên cũ (Q1, Q11, Q15, Q2)
- Giỏ hàng: dùng chung trong phiên, cập nhật trực tiếp trên mọi điện thoại; mỗi món ghi lại thiết bị đã thêm (để sau này chia hóa đơn). Ghi chú cho đơn và chia hóa đơn để sau (Q2)
- Hủy món: khách tự hủy khi món còn New; sau đó phải nhờ nhân viên (Q3)
- Trạng thái theo từng món: bếp chuyển từng món; thẻ đơn sang cột kế tiếp khi mọi món đã sang (Q4). Phục vụ và bếp đều chuyển được sang Served (Q5). Lùi trạng thái được phép; món làm hỏng có thao tác "làm lại" đưa món về Cooking, không tính thêm tiền (Q13)
- Sold out: công tắc riêng do phục vụ hoặc quản lý bật/tắt; món vẫn hiện nhưng không đặt được, khác với ẩn món. Backlog BL-02 thêm: tồn kho theo số lượng đã nấu, theo nguyên liệu với tỉ lệ công thức, hoặc không giới hạn (Q6)
- Super admin: tài khoản khởi tạo, không đổi vai trò được, có mọi quyền của Quản lý cộng quản lý tài khoản; nên chỉ dùng để tạo tài khoản Quản lý. Quản lý tạo tài khoản và đổi vai trò cho Phục vụ và Bếp; chỉ super admin tạo được Quản lý (Q7, Q14)
- Đặt lại mật khẩu, khóa tài khoản: chưa quyết định (Q8) — giả định: demo chỉ tạo tài khoản và đổi vai trò; đặt lại mật khẩu và khóa tài khoản ở mức Could
- Tổng tiền: chưa quyết định thuế/phí (Q9) — demo tính tổng = giá món tại thời điểm đặt × số lượng; backlog thêm cấu hình giá đã gồm thuế hay chưa, các khoản phí cộng thêm và tỉ lệ
- Chỉ có một thao tác "Checkout"; phiên chưa có đơn checkout với tổng 0 (Q10)
- Most Ordered: top 5 món theo tổng số lượng trong 30 ngày gần nhất; backlog cho quản lý tự cấu hình (Q12)
- Các góc sẽ ghi thành giả định để bạn sửa nếu cần: quản lý nhóm món ngay trong màn Menu, không xóa nhóm còn món; giá món được chốt tại lúc đặt; món mang về khi checkout vẫn chạy tiếp trên màn bếp; AI chỉ trả lời về menu của quán và không tự thêm món; phiên đăng nhập nhân viên hết hạn sau 12 giờ

- Looks correct
- Request changes

[Answer]: Looks correct
