# Requirements — Kitchen card icon buttons

## Sources

- [desc] Initial description: "Hiện tại ở màn kitchen phần các button ở trong các card đang hiển thị hơi ngược ... đang hiển thị như trên -> Ready New <- ... mình muốn hiển thị theo đúng thứ tự chuyển qua cột trái phải. thay vì label như trên có khi dùng icon giúp mình nhé (lucide react)"
- [scope] Workflow-selected scope: express
- [Q1] Nút quay lại / sang cột kế chỉ dùng icon (A).
- [Q2] Nút Remake dùng icon xoay vòng (A).
- Code knowledge base: `aidlc/spaces/default/codekb/poc-claude/` (`KitchenItemCard.tsx`, `lib/kitchen.ts`).

## Intent analysis

Trên thẻ món của màn Kitchen (K1), các nút đang là nút chữ theo thứ tự "bước kế → quay lại" (ví dụ `-> Ready` rồi `New <-`), ngược với chiều các cột (New → Cooking → Ready → Served, trái sang phải). Người làm muốn nút xếp đúng chiều chuyển cột và dùng icon `lucide-react` thay cho nhãn chữ.

## Functional requirements

- **FR1** Thứ tự nút trên thẻ món K1 khớp chiều các cột.
  - **FR1.1** Nút quay lại cột trước nằm bên trái, nút sang cột kế nằm bên phải trong cùng hàng.
  - **FR1.2** Nút Remake (chỉ ở thẻ Ready và Served) nằm ngoài cùng bên phải.
  - **FR1.3** Thẻ New không có nút quay lại; thẻ Served không có nút sang cột kế. Nút nào không áp dụng thì không hiển thị (giữ quy tắc hiện có).
- **FR2** Các nút dùng icon từ `lucide-react`, không có nhãn chữ.
  - **FR2.1** Nút quay lại dùng mũi tên trái; nút sang cột kế dùng mũi tên phải ([Q1]).
  - **FR2.2** Nút Remake dùng icon xoay vòng ([Q2]).
  - **FR2.3** Mỗi nút icon có `aria-label` và `title` nêu rõ hành động và cột đích (ví dụ "Move to Ready", "Back to New", "Remake").
- **FR3** Hành vi không đổi: bấm nút gọi đúng lệnh advance / revert / remake như trước; `data-testid` `k1-advance-*`, `k1-revert-*`, `k1-remake-*` được giữ; nút vẫn bị khoá khi `busy`; nút Approve / Reject của yêu cầu huỷ không đổi.
- **FR4** Thêm phụ thuộc `lucide-react` vào `apps/web`.

## Non-functional requirements

- **NFR1** Khả năng truy cập: mỗi nút icon có tên truy cập được (accessible name) và vùng bấm không nhỏ hơn kích thước nút hiện tại.
- **NFR2** `bun test`, Biome và `tsc --noEmit` đều xanh; các test đang kiểm tra nhãn chữ (`kitchen-card.test.tsx`, `u5-merge.test.ts`, `k1.test.tsx`, `w1.test.tsx`) được cập nhật theo.

## Constraints

- Mã định danh và chuỗi giao diện bằng tiếng Anh (team.md Code Style).
- Không sửa menu `ItemMenu` của màn Waiter (W1): nó là component riêng và vẫn dùng nhãn hiện tại.

## Assumptions & Open Questions

- [assumption] Có thể thêm `lucide-react` bằng `bun add` ở `apps/web`; phiên bản mới nhất tương thích React hiện dùng. Cần kiểm tra khi cài.
- [assumption] `no-raw-html.test.ts` không chặn component SVG của lucide; sẽ kiểm tra khi chạy test.

## Assumption Confirmation

A. Accept assumptions

## Out of scope

- Đổi layout cột, kéo thả, logic trạng thái hoặc API.
- Đổi nút trên màn Waiter (W1) hoặc `ItemMenu`.
- Đổi nút Approve / Reject.
