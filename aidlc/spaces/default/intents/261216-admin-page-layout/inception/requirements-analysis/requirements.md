# Requirements: admin-page-layout

Conversation language: Vietnamese. Depth: Minimal.

## Intent analysis

Người làm muốn các màn quản trị Menu, Ingredients, Table setup và Users trông nhất quán. Hiện hai điều làm các màn lệch nhau và tốn chỗ trống: (1) Table setup luôn hiện form thêm bàn, trong khi các màn khác chỉ mở form khi bấm nút Add; (2) tab, ô search và nút Add mỗi thứ nằm một dòng riêng. [desc]

## Functional requirements

### FR1. Table setup: form chỉ hiện khi bấm Add
- FR1.1 Khi vào màn Table setup (M7), form thêm/sửa bàn ẩn. Màn có nút "Add table" (`m7-add`). [desc]
- FR1.2 Bấm "Add table" mở form thêm bàn; trong lúc form mở, nút Add ẩn, như Ingredients (`m6-add`). [desc] [assumption]
- FR1.3 Bấm Cancel hoặc lưu thành công thì form đóng và nút Add hiện lại. [assumption]
- FR1.4 Bấm icon sửa trên một hàng mở form với dữ liệu hàng đó; lưu hoặc Cancel thì đóng. [assumption]
- FR1.5 Các hành vi hiện có của form được giữ: kiểm tra trường, lỗi `TABLE_NAME_TAKEN` dưới ô name, banner `CONFLICT_IN_USE`. [assumption]

### FR2. Hàng công cụ một dòng
- FR2.1 Trên Menu (M4), Ingredients (M6), Table setup (M7) và Users (M9/A1), tab, search + filter và nút Add nằm chung một hàng `flex`. [desc]
- FR2.2 Thứ tự trong hàng: tab ở trái, search + filter ở giữa (co giãn), nút Add ở phải. [Q1]
- FR2.3 Màn không có tab (Ingredients, Table setup, A1) có hàng gồm search + filter ở trái và Add ở phải. Tab Categories của Menu không có search nên hàng chỉ gồm tab và Add. [assumption]
- FR2.4 Khi đổi tab, nội dung hàng (search, filter, Add) đổi theo tab đang chọn; tab Permissions của M9 không có search và Add. [assumption]
- FR2.5 Trên màn hẹp, hàng công cụ xuống dòng thay vì tràn ngang. [assumption]
- FR2.6 Khoảng trắng dọc giữa tiêu đề, hàng công cụ và bảng giảm so với hiện tại, vì ba dòng gộp thành một. [desc]

### FR3. Độ rộng thống nhất
- FR3.1 Bốn màn dùng cùng độ rộng nội dung `max-w-6xl`. [Q2]

## Non-functional requirements

- NFR1 Các `data-testid` hiện có (`m4-add-category`, `m4-add-dish`, `m4-tab-*`, `m6-add`, `a1-add`, `m9-tab-*`, `m7-*`) giữ nguyên; thêm `m7-add`. Kiểm chứng: bộ test web hiện có xanh sau khi chỉnh test M7. [assumption]
- NFR2 Mục tiêu chạm của tab và nút trong hàng công cụ không nhỏ hơn hiện tại (`min-h-11`). Kiểm chứng: kiểm tra markup. [assumption]
- NFR3 Lệnh kiểm tra local (lint Biome, `tsc --noEmit`, `bun test`) xanh trước commit vào `claude`. [memory:M1]

## Constraints

- Chỉ đổi giao diện web (`apps/web`); không đổi API, hợp đồng dữ liệu hay schema. [scope]
- Định danh trong mã và chuỗi giao diện bằng tiếng Anh. [memory:M1]

## Assumptions

Xem `## Assumptions & Open Questions`.

## Out of scope

- Màn Profile, Kitchen và các màn khác ngoài bốn màn trên.
- Thay đổi hành vi nghiệp vụ, API hay phân quyền.
- Thiết kế lại giao diện form Add/Edit của các màn khác.

## Open questions

Không còn câu hỏi mở.

## Sources

- [desc] Initial description: yêu cầu của người làm về form Table setup ẩn khi chưa bấm Add, và tab/search/nút Add trên một hàng `flex`.
- [scope] Workflow-selected scope: express.
- [Q1] `requirements-analysis-questions.md`, Q1: thứ tự hàng công cụ, đáp án A.
- [Q2] `requirements-analysis-questions.md`, Q2: độ rộng thống nhất, đáp án A.
- [assumption] Các giả định đã được người làm chấp nhận (xác nhận giả định: A).
- [memory:M1] `aidlc/spaces/default/memory/team.md` (Testing Posture, Code Style).
- Hiện trạng code: `aidlc/spaces/default/codekb/poc-claude/architecture.md` mục "Bố cục thanh công cụ các màn admin".

## Assumptions & Open Questions

- [assumption] Màn không có tab chỉ gồm search + filter trái và Add phải; tab Categories chỉ gồm tab và Add.
- [assumption] Màn hẹp thì hàng công cụ xuống dòng (`flex-wrap`).
- [assumption] Form Table setup hoạt động như Ingredients (Add mở form, Cancel/lưu đóng, icon sửa mở form với dữ liệu hàng).
- [assumption] Giữ các `data-testid` hiện có và thêm `m7-add`.

## Assumption Confirmation

A. Accept assumptions
