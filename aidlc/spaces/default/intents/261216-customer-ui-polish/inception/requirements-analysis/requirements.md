# Requirements: Customer ordering screen polish

## Intent analysis

Initial description: người dùng muốn làm mới màn hình của khách đặt hàng: thay tiêu đề "Table Ordering" bằng tên quán và logo; làm gọn thẻ món trong giỏ (nút +/- dễ bấm, ô note chỉ hiện khi cần, giá nổi bật và không bị xuống dòng, nút xóa bằng icon thùng rác); sửa lỗi hộp xác nhận "Send order" hiện ở đầu trang khi đã cuộn xuống; làm thẻ món đã đặt hiện đại hơn với nút hủy "x" nhỏ, đặt tuyệt đối ở góc trên bên phải.

Mục tiêu là cải thiện giao diện và sửa một lỗi hiển thị. Không đổi hành vi nghiệp vụ (giỏ, gửi đơn, hủy món), không đổi API. [desc]

## Functional requirements

### FR1. Header của khách [desc] [Q3]

- FR1.1: Header của màn khách hiển thị logo và tên quán lấy từ thông tin quán đã có (`useShop()` / `ShopMark`), thay cho chữ cố định "Table Ordering".
- FR1.2: Header vẫn hiển thị nhãn bàn (`guest-label`) nhỏ ở bên phải.
- FR1.3: Khi thông tin quán chưa tải xong hoặc quán chưa có logo, header hiển thị chữ cái đầu của tên quán (hành vi sẵn có của `ShopMark`) và không để lỗi hay ô trống.
- FR1.4: Tiêu đề trang của trình duyệt (`<title>`) không còn là "Table Ordering" cố định khi tên quán đã tải. [assumption]

Acceptance:
- Given quán có tên "Quán A" và logo, When khách mở màn hình bất kỳ của khách, Then header hiện logo và "Quán A" bên trái và nhãn bàn bên phải, không còn chữ "Table Ordering".
- Given quán chưa có logo, When header hiển thị, Then hiện chữ cái đầu của tên quán thay logo.

### FR2. Thẻ món trong giỏ [desc]

- FR2.1: Nút − và + có vùng chạm tối thiểu 44 px, đặt cách nhau rõ ràng cùng số lượng ở giữa, tách khỏi khu vực tên và giá để không bị chật.
- FR2.2: Giá dòng (đơn giá × số lượng) hiển thị nổi bật (cỡ chữ lớn hơn, đậm, màu nhấn) và không bao giờ xuống dòng giữa chừng, kể cả số tiền dài (ví dụ "1,250,000 ₫").
- FR2.3: Nút xóa dòng là icon thùng rác, có `aria-label` "Remove {dishName}" và vùng chạm tối thiểu 44 px; thay cho nút chữ "Remove". Hành vi xóa và hộp xác nhận xóa giữ nguyên.
- FR2.4: Ô ghi chú (note) ẩn mặc định. Mỗi dòng có nút nhỏ kiểu ghost "Add note"; bấm vào mới hiện ô nhập (tối đa 200 ký tự, lưu khi rời ô như hiện tại). [Q1]
- FR2.5: Dòng đã có note hiển thị note dưới dạng chữ kèm nút ghost "Edit" để mở lại ô nhập. [Q1] [assumption]
- FR2.6: Giữ nguyên số lượng tối đa 20 mỗi món, thông tin "Added by ...", cảnh báo và hộp xác nhận hiện có.

Acceptance:
- Given giỏ có món giá 1,250,000 ₫ trên màn hình điện thoại hẹp (360 px), When hiển thị giỏ, Then giá nằm trên một dòng và không bị cắt.
- Given dòng chưa có note, When khách bấm "Add note", Then ô nhập hiện ra và có focus; When khách nhập và rời ô, Then note được lưu và hiện dạng chữ kèm "Edit".
- Given khách bấm icon thùng rác của một dòng, Then hộp xác nhận xóa hiện ra như hiện tại.

### FR3. Hộp xác nhận không bị trôi theo trang [desc] [Q2]

- FR3.1: `Dialog` dùng chung trong `@app/ui` hiển thị dạng modal cố định theo màn hình: ở giữa viewport, có nền mờ phía sau, và trang phía sau không cuộn khi hộp đang mở.
- FR3.2: Hộp xác nhận "Send N items to the kitchen?" và mọi hộp dùng `Dialog` (xóa dòng, hủy món, yêu cầu hủy, các hộp ở admin và checkout) đều thấy được dù trang đang cuộn ở vị trí nào.
- FR3.3: Hộp đóng được bằng phím Escape hoặc nút Cancel hiện có và trả focus về nút đã mở; nút hành động chính trong hộp nhận focus đầu tiên là Cancel/an toàn như hiện tại. [assumption]
- FR3.4: Thông báo "Order sent" ở đầu màn "Your orders" giữ nguyên vị trí và hành vi hiện tại. [assumption]

Acceptance:
- Given giỏ dài, trang đã cuộn xuống cuối, When khách bấm "Send order", Then hộp xác nhận hiện ngay giữa màn hình, với nút Confirm và Cancel bấm được mà không phải cuộn.
- Given hộp đang mở, When khách bấm Escape, Then hộp đóng và không gửi đơn.

### FR4. Thẻ món đã đặt [desc]

- FR4.1: Thẻ món ở màn "Your orders" được làm lại theo kiểu hiện đại: bo góc lớn, bóng nhẹ, khoảng cách rõ ràng, nhóm thông tin theo thứ bậc (tên món và số lượng, ghi chú, giá nổi bật, huy hiệu trạng thái).
- FR4.2: Nút hủy "x" của món trạng thái New nhỏ hơn hiện tại và đặt `absolute` ở góc trên bên phải thẻ, vẫn có vùng chạm đủ dùng (tối thiểu 44 px bằng vùng chạm mở rộng) và `aria-label` "Cancel {dishName}".
- FR4.3: Giá của thẻ hiển thị nổi bật và không xuống dòng giữa chừng, theo cùng kiểu với FR2.2.
- FR4.4: Giữ nguyên các nút "Request cancel" (Cooking/Ready), "Withdraw cancel request", huy hiệu trạng thái và thẻ Subtotal; bố cục thẻ không làm nút hủy che nội dung (có chừa chỗ phía trên bên phải).

Acceptance:
- Given món trạng thái New, When hiển thị, Then nút "x" nhỏ nằm ở góc trên bên phải thẻ và không đẩy bố cục các phần tử khác.
- Given món trạng thái Cooking, When hiển thị, Then không có nút "x" và vẫn có "Request cancel".

## Non-functional requirements

- NFR1 (khả năng chạm): mọi nút tương tác mới hoặc sửa trên màn khách có vùng chạm tối thiểu 44 × 44 px (giữ NFR9.1 sẵn có), đo bằng class `min-h-11 min-w-11` hoặc vùng chạm mở rộng tương đương; kiểm bằng test markup tĩnh.
- NFR2 (truy cập): mọi nút chỉ có icon có `aria-label`; hộp modal có `role` dialog, đóng được bằng Escape; độ tương phản màu của token mới vượt `packages/ui/test/contrast.test.ts` (đạt hiện có).
- NFR3 (tương thích hành vi): không đổi hợp đồng API và không đổi quy tắc nghiệp vụ; mọi `data-testid` hiện có của `c3-*`, `c4-*`, `guest-label`, `nav-*` và các chuỗi mà `u4-ui.test.tsx`, `u7-ui.test.tsx` đang so khớp được giữ nguyên (bộ test hiện có vẫn xanh) trừ chuỗi nút "Remove" (xem FR2.3, test được cập nhật cho khớp `aria-label`).
- NFR4 (không hồi quy ở nơi dùng chung): `CartPanel` / `OrdersPanel` còn dùng ở cột phải hẹp của C1w và màn nhân viên, `Dialog` dùng ở admin và checkout; các màn đó vẫn hiển thị đúng (kiểm bằng test hiện có và duyệt bằng mắt).
- NFR5 (hiệu năng): không thêm lần gọi mạng nào; thông tin quán dùng lại `GET /shop` đã tải một lần mỗi lần mở trang.
- NFR6 (cổng chất lượng): `bun run verify` (Biome + `tsc --noEmit` + `bun test`) xanh trước commit vào nhánh `claude`.

## Constraints

- Chuỗi giao diện và định danh bằng tiếng Anh (quy ước team). [memory]
- Dùng Tailwind 4 và primitive trong `@app/ui` (`Card`, `Button`, `IconButton`, `Dialog`, `Banner`); icon từ `lucide-react` (thêm icon thùng rác và ghi chú). Không thêm thư viện mới. [assumption]
- Không dùng `dangerouslySetInnerHTML` (Biome `noDangerouslySetInnerHtml` = error).
- Không đụng dữ liệu khách thật; chỉ dữ liệu thử.

## Assumptions

- Popup mà người dùng nói là hộp xác nhận "Send order" (`c3-confirm`, `<dialog open>` không modal). Nguyên nhân tìm được từ đọc mã, chưa kiểm chứng trên trình duyệt; sẽ kiểm chứng lại khi sửa. (FR3)
- Sửa ở `Dialog` dùng chung vì cùng lỗi áp dụng cho các hộp khác; chấp nhận thay đổi nhìn thấy được ở admin và checkout. (FR3.2)
- Hiển thị note đã có dạng chữ kèm "Edit" (FR2.5), và `<title>` theo tên quán (FR1.4) là suy luận từ ý "hiển thị tên quán"; xác nhận lại ở bước duyệt.
- Vùng chạm 44 px cho nút "x" nhỏ được đáp ứng bằng vùng chạm mở rộng (padding ẩn) thay vì kích thước icon.

## Out of scope

- Đổi API, hợp đồng dữ liệu, quy tắc nghiệp vụ giỏ hàng và hủy món.
- Giao diện admin, bếp, nhân viên (ngoài tác động phụ của `Dialog` dùng chung).
- Đa ngôn ngữ (i18n), chế độ tối, toast cố định mới.
- Màn menu và thẻ món ở menu (C1), checkout.

## Open questions

- Có cần thêm tự ẩn cho thông báo "Order sent" không? Hiện để nguyên (FR3.4).

## Sources

- [desc] Initial description (project-description.json)
- [Q1] [Q2] [Q3] requirements-analysis-questions.md
- [memory] aidlc/spaces/default/memory/team.md (UI tiếng Anh, `bun run verify`)
- Codekb: `aidlc/spaces/default/codekb/poc-claude/` và `inception/reverse-engineering/developer-scan.md`
