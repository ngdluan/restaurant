# Requirements: Nút hành động dùng icon (lucide-react)

## Intent Analysis

Người làm muốn các nút hành động cấp dòng trên bảng (Edit, Delete, ...) không còn dùng chữ mà dùng icon `lucide-react`, theo một chuẩn chung, và áp dụng được cho các màn khác. [desc] Nơi icon không đủ rõ nghĩa thì giữ chữ ngắn để người dùng hiểu. [Q1]

Hiện trạng (từ khảo sát code): nút Edit/Delete/bật-tắt Sold out/Hidden ở cột Actions của 4 bảng quản trị (`accounts-view.tsx`, `ingredients-view.tsx`, `menu-admin-view.tsx`, `tables-admin-view.tsx`) là `Button` có chữ; các nút hành động cấp dòng ở `orders-view.tsx` và `waiter/SessionDetail.tsx` (Mark served, Cancel item, Request cancel, Withdraw cancel request) cũng là chữ. `KitchenItemCard` đã dùng nút icon có `aria-label` và `title`. `lucide-react` 1.89.0 có trong `apps/web`, chưa có trong `packages/ui`.

## Functional Requirements

- **FR1 Component nút icon chuẩn dùng chung**
  - **FR1.1** Có một component `IconButton` duy nhất trong `packages/ui`, dựng trên `Button` hiện có (giữ `variant`, `disabled`, `data-testid`, `aria-*`). [Q3]
  - **FR1.2** `IconButton` nhận icon lucide qua prop và luôn có `aria-label` bắt buộc; hiển thị `title` trùng nhãn làm tooltip. [Q2]
  - **FR1.3** `IconButton` hỗ trợ chế độ icon kèm chữ ngắn cho nơi icon không đủ rõ nghĩa. [Q1]
  - **FR1.4** `lucide-react` được khai báo là dependency của `packages/ui`, cùng phiên bản với `apps/web`. [Q3]
- **FR2 Quy chuẩn icon cho hành động cấp dòng thường gặp**
  - **FR2.1** Có một bảng ánh xạ hành động sang icon (ví dụ Edit, Delete, Reset password, Mark served, Cancel, Withdraw) dùng chung để mọi màn chọn cùng một icon cho cùng một hành động. [desc]
  - **FR2.2** Hành động xoá dùng variant `danger` như hiện tại. [assumption]
- **FR3 Áp dụng ở các bảng quản trị**
  - **FR3.1** Cột Actions của accounts, ingredients, menu/dishes, tables dùng `IconButton` thay cho nút chữ. [desc]
  - **FR3.2** Nút bật/tắt Sold out và Hidden ở bảng món giữ `aria-pressed` và thể hiện trạng thái bật/tắt bằng icon (hoặc icon đổi dạng). [Q1]
  - **FR3.3** Nút Move up/Move down của danh mục (đã là icon) chuyển sang dùng `IconButton` để nhất quán. [assumption]
- **FR4 Áp dụng ở các danh sách khác**
  - **FR4.1** Hành động cấp dòng ở danh sách đơn hàng (`orders-view.tsx`) và phiên của waiter (`waiter/SessionDetail.tsx`) dùng `IconButton`. [Q1]
  - **FR4.2** Hành động mà icon không làm rõ nghĩa (ví dụ Request cancel và Withdraw cancel request) dùng chế độ icon kèm chữ ngắn thay vì chỉ icon. [Q1]
- **FR5 Nút chính và nút trong form/hộp thoại**
  - **FR5.1** Nút chính của form và hộp thoại (Add, Save, Cancel, Keep, Confirm) giữ nguyên chữ, vì đó là hành động cấp form chứ không phải cấp dòng. [assumption]

## Non-Functional Requirements

- **NFR1 Truy cập được**: mọi nút chỉ có icon có `aria-label` không rỗng; nút bật/tắt giữ `aria-pressed`. Kiểm chứng bằng test truy vấn theo role và tên. [Q2]
- **NFR2 Không đổi hành vi**: bấm nút gọi đúng handler như trước; `data-testid` hiện có giữ nguyên. Kiểm chứng bằng bộ test hiện có vẫn xanh sau khi cập nhật các khẳng định dựa trên chữ. [assumption]
- **NFR3 Kích thước chạm**: nút icon có vùng bấm tối thiểu 36px mỗi chiều, đủ dùng trên điện thoại và máy tính bảng. [assumption]
- **NFR4 Cổng kiểm tra local**: Biome, `tsc --noEmit` và `bun test` đều xanh trước khi commit. [memory:M1]

## Constraints

- Dùng `lucide-react` cho mọi icon mới, không thêm thư viện icon khác. [desc]
- Chuỗi giao diện và định danh trong mã bằng tiếng Anh. [memory:M1]
- Công việc xây trên các thay đổi chưa commit của bảng dữ liệu chung (`data-table`, `query-table`) trong cây làm việc hiện tại. [scope]

## Assumptions

- FR2.2, FR3.3, FR5.1, NFR2 và NFR3 là giả định của trợ lý, chưa được người làm xác nhận; cần xác nhận khi duyệt.
- Test hiện đang khẳng định chữ (ví dụ `m4.test.tsx:88` với `Sold out` và `Back in stock`) sẽ được cập nhật sang truy vấn theo `data-testid` hoặc tên truy cập.

## Out of Scope

- Đổi kiểu hiển thị của nút chính form và hộp thoại (FR5.1).
- Đổi icon của `KitchenItemCard` và các nút kitchen hiện đã dùng icon, trừ khi cần để dùng `IconButton`.
- Thiết kế lại bố cục bảng, thêm hành động mới, hay thay đổi quyền.

## Open Questions

- Danh sách chính xác các hành động nào "icon không đủ rõ nghĩa" sẽ chốt khi thiết kế bảng ánh xạ (FR2.1); mặc định theo FR4.2.
