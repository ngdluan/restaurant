# Requirements — Menu tên bàn và popup chia sẻ phiên (trang đặt hàng của khách)

## Sources

- [desc] Initial description: "Mình muốn update menu trang đặt hàng của người dùng ở thanh trên hiện có logo, name và tên bàn. mình muốn bổ sung thêm action khi click vào tên bàn sẽ hiện ra một dropdown menu trong đó có các options (tạm thời hiện tại chỉ cần 1 option là để share phiên đặt hàng cho người khác cùng vào đặt hàng cùng. khi bấm nút đó thì một popup sẽ hiển thị lên pop up thông tin bàn mã QR, link và short code)"
- [scope] Workflow-selected scope: express
- [Q1] Tên bàn có mũi tên ▾ (câu trả lời A)
- [Q2] Bỏ trang `/c7` (câu trả lời B)
- Kho mã nguồn: `aidlc/spaces/default/codekb/poc-claude/` (mục "Khu khách: header, chia sẻ phiên")

## Intent analysis

Khách đang ngồi bàn muốn mời người cùng bàn vào đặt món chung trong một phiên. Hôm nay khách không có lối nào tới màn mời (`/c7` tồn tại nhưng không có liên kết). Mục tiêu: đặt lối vào đó ngay tại tên bàn trên thanh trên, và hiển thị thông tin chia sẻ trong popup ngay trang hiện tại.

Loại thay đổi: tính năng nhỏ, chỉ giao diện web. Server, contracts và DB không đổi: endpoint tạo mã tham gia cho phép khách, và chỉ cho phiên của chính thiết bị đó.

## Functional requirements

- **FR1 — Menu tên bàn**
  - **FR1.1** Tên bàn trên thanh trên của trang khách có mũi tên ▾ cạnh nó và bấm được (Q1).
  - **FR1.2** Bấm tên bàn mở dropdown menu ngay dưới tên bàn. Bấm ra ngoài hoặc chọn một mục thì đóng menu.
  - **FR1.3** Menu hiện chỉ có một mục: "Chia sẻ phiên đặt hàng".
- **FR2 — Popup chia sẻ phiên**
  - **FR2.1** Chọn "Chia sẻ phiên đặt hàng" đóng menu và mở popup ở trang hiện tại, không điều hướng sang trang khác.
  - **FR2.2** Popup hiển thị tên bàn, mã QR, đường dẫn tham gia và mã ngắn của phiên hiện tại. Dữ liệu và cách hiển thị giống popup mời của nhân viên (`InviteQrDialog`), bao gồm đếm ngược hết hạn.
  - **FR2.3** Popup đóng được bằng nút đóng hoặc thao tác huỷ thông thường của hộp thoại; đóng xong khách về lại trang đặt hàng như cũ.
  - **FR2.4** Khi không lấy được mã (lỗi mạng, bị giới hạn tần suất, phiên đã đóng), popup báo lỗi rõ ràng và không làm hỏng trang đặt hàng.
- **FR3 — Dọn trang cũ**
  - **FR3.1** Gỡ trang `/c7` và các test chỉ phục vụ riêng trang đó (Q2); phần dùng chung (`InviteView`, `join-store`) giữ lại vì popup còn dùng.

## Non-functional requirements

- **NFR1 — Bảo mật:** khách chỉ lấy được mã của phiên mình đang tham gia; không thêm endpoint hay quyền mới. Kiểm chứng: gọi tạo mã cho phiên khác bị từ chối `FORBIDDEN` (hành vi hiện có, không được làm yếu đi).
- **NFR2 — Tương thích:** `GuestHeader` vẫn render được không cần router hay context khi không truyền thông tin chia sẻ, để `guest-header.test.tsx` hiện có vẫn xanh.
- **NFR3 — Dùng được trên điện thoại:** menu và popup nằm gọn trong màn hình điện thoại rộng 360 px, không tràn ngang, các vùng bấm cao tối thiểu 40 px.
- **NFR4 — Chất lượng:** lệnh kiểm tra local (Biome, `tsc --noEmit`, `bun test`) xanh trước khi commit vào nhánh `claude`.

## Constraints

- Chỉ dùng dữ liệu thử, không dùng dữ liệu khách thật.
- Nhãn giao diện và định danh trong mã bằng tiếng Anh (quy ước của nhóm); văn bản người dùng nhìn thấy theo ngôn ngữ giao diện hiện có của app.
- Không đổi quyền, vai trò hay schema DB.

## Assumptions

- [assumption] Mỗi lần mở popup có thể tạo mã mới nếu mã đã lưu hết hạn; dùng lại logic `loadJoin` hiện có. Lý do: hành vi này đã có ở màn mời của nhân viên và `/c7`.
- [assumption] Khi phiên đã đóng, khách bị chuyển sang trang kết thúc phiên nên không cần xử lý riêng cho menu ở trạng thái đó. Lý do: `_guest.tsx` đã điều hướng khi `stopReason` là `session-closed`.
- [assumption] Dùng lại `InviteQrDialog` hiện có, có thể chuyển sang thư mục dùng chung; việc đó thuộc thiết kế.

## Out of scope

- Thêm các mục menu khác ngoài "Chia sẻ phiên đặt hàng".
- Thay đổi cách nhân viên mời khách hoặc popup mời bên nhân viên (ngoài việc chuyển thư mục nếu cần).
- Thay đổi API, thời hạn mã, giới hạn tần suất.

## Open questions

None.

## Assumptions & Open Questions

- Assumptions: xem mục "Assumptions" ở trên (ba mục đánh dấu `[assumption]`).
- Open questions: None.
