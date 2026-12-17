# Requirements — Popup chia sẻ phiên vừa màn hình điện thoại và đóng được

## Sources

- [desc] Initial description: "có vấn đề là khi màn popup hiển thị của màn này lên chiều cao nó vượt phần view của mobile browser nên có nhiều phần ở trên và dưới không nhìn thấy được. với lại mình không close được cái popup hiển thị này (pop up share qr code) có thể là do phần nút close nó nằm ở ngoài khung view được của browser"
- [scope] Workflow-selected scope: express
- [Q1] Sửa `Dialog` dùng chung và đưa popup chia sẻ ra khỏi header (câu trả lời A)
- Kho mã nguồn: `aidlc/spaces/default/codekb/poc-claude/`; kết luận nguyên nhân ở `inception/reverse-engineering/developer-scan.md`

## Intent analysis

Khách mở popup chia sẻ phiên (làm ở workflow guest-table-menu) trên điện thoại nhưng không xem hết và không đóng được. Mục tiêu: popup luôn nằm gọn trong vùng nhìn thấy, đọc được mọi phần (QR, mã ngắn, link, đếm ngược) và luôn có cách đóng chạm tới được.

Loại thay đổi: sửa lỗi giao diện web, không đổi server, contracts, DB.

Nguyên nhân (từ mã nguồn, chưa đo trên máy thật):
- `Dialog` dùng `max-h-[90vh]`; trên di động `vh` lớn hơn vùng nhìn thấy nên nội dung vượt vùng mà thanh cuộn không bật, trong khi trang phía sau bị khoá cuộn.
- Popup nằm trong `<header>` `sticky z-10`, nên các thanh cố định phía dưới (z-10 đến z-30) đè lên nút Close.
- `<dialog open>` không phải modal: không có nền mờ để bấm đóng.

## Functional requirements

- **FR1 — Vừa vùng nhìn thấy**
  - **FR1.1** Hộp thoại dùng chung có chiều cao tối đa theo vùng nhìn thấy thật của trình duyệt di động (đơn vị `dvh`, có phương án dự phòng cho trình duyệt cũ), chừa lề trên và dưới.
  - **FR1.2** Khi nội dung cao hơn mức đó, phần thân của hộp thoại cuộn được; tiêu đề và vùng đóng không bị đẩy ra ngoài.
- **FR2 — Luôn đóng được**
  - **FR2.1** Hộp thoại có nút đóng luôn nhìn thấy mà không cần cuộn (nằm ở hàng tiêu đề hoặc cố định ở đáy hộp thoại).
  - **FR2.2** Bấm vào vùng tối ngoài hộp thoại cũng đóng popup chia sẻ.
  - **FR2.3** Escape tiếp tục đóng hộp thoại như hiện có.
- **FR3 — Không bị che**
  - **FR3.1** Popup chia sẻ không nằm trong `<header>`; nó nằm ngoài ngữ cảnh xếp lớp z-10 của header để không bị thanh điều hướng, nút giỏ hàng và nút trợ lý che.
  - **FR3.2** Menu tên bàn vẫn hoạt động như trước (mở menu, chọn "Share this session" mở popup).

## Non-functional requirements

- **NFR1 — Tương thích:** các màn khác dùng `Dialog` giữ nguyên `data-testid`, `id="dialog-title"`, hành vi Escape và các lớp `fixed inset-0`; test hiện có (`packages/ui/test/field.test.tsx` và các test màn dùng `Dialog`) vẫn xanh.
- **NFR2 — Dùng được trên điện thoại:** trên màn hình cao 600 px, popup chia sẻ có toàn bộ nội dung xem được bằng cuộn và nút đóng thấy được (kiểm chứng bằng lớp CSS, xem Assumptions).
- **NFR3 — Chất lượng:** Biome, `tsc --noEmit` và `bun test` xanh trước khi commit vào nhánh `claude`.

## Constraints

- Chỉ dữ liệu thử; nhãn giao diện bằng tiếng Anh.
- Không đổi server, contracts, DB và không thêm thư viện.

## Assumptions

- [assumption] Chưa chuyển sang `showModal()`. Lý do: nó đổi hành vi focus và các test render tĩnh; nền mờ hiện đã vẽ bằng `box-shadow`, nên bấm nền được thực hiện bằng cách bắt cú bấm trên chính phần tử `dialog` hoặc lớp nền.
- [assumption] Kích thước kiểm bằng lớp CSS và test chuỗi lớp, vì test hiện chỉ render tĩnh trong Node; việc xem trên điện thoại thật do bạn thực hiện.
- [assumption] `Drawer` và `AssistantPanel` có cùng lỗi đơn vị `vh` nhưng không gây lỗi này; ngoài phạm vi, chỉ đổi `Drawer` nếu thay đổi chung đơn giản.

## Out of scope

- Đổi nội dung hay bố cục thông tin chia sẻ (QR, mã ngắn, link).
- Chuyển toàn bộ hộp thoại sang `showModal()`.
- Sửa `AssistantPanel`.

## Open questions

None.

## Assumptions & Open Questions

- Assumptions: xem mục "Assumptions" ở trên (ba mục `[assumption]`).
- Open questions: None.
