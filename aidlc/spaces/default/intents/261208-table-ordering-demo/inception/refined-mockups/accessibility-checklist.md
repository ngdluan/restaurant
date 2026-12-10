# Checklist trợ năng — Demo đặt món tại bàn

Đầu vào: `requirements.md` (NFR9, NFR10, NFR11), `wireframes.md` (ghi chú A11y từng màn), `mockups.md`, `interaction-spec.md`.

**Mức cam kết (NFR10):** mức cơ bản. Dùng mặc định của shadcn/ui (dựa trên Radix, có sẵn vai trò ARIA và quản lý focus). Mỗi màn có tiêu đề, các vùng chính và điểm vào bằng bàn phím. Trạng thái không chỉ thể hiện bằng màu. **Chưa cam kết kiểm tra WCAG AA**; các mục ghi "(AA)" là mục tiêu tham khảo, không chặn phát hành.

**Cách kiểm:** dùng bàn phím trên C1, C3, K1, M3 (theo NFR10), cộng kiểm nhanh bằng VoiceOver trên Safari iOS cho C1 và C3.

## 1. Áp dụng cho mọi màn

| # | Mục kiểm | Cách đáp ứng | Kiểm thế nào | Nguồn |
|---|---|---|---|---|
| G1 | Mỗi màn có một h1 và thứ bậc tiêu đề đúng | Theo dòng A11y từng màn ở `wireframes.md` | Xem cây tiêu đề bằng công cụ trình duyệt | NFR10 |
| G2 | Có các vùng `header`, `nav`, `main`, `footer`/`complementary` | Bố cục chung trong `mockups.md` | Kiểm danh sách vùng bằng trình đọc màn hình | NFR10 |
| G3 | Làm được mọi việc bằng bàn phím, thứ tự Tab hợp lý | Component Radix; điểm vào ghi ở từng màn | Đi hết C1, C3, K1, M3 chỉ bằng bàn phím | NFR10 |
| G4 | Focus luôn nhìn thấy được | `ring-2 ring-ring`, không tắt outline | Xem bằng mắt ở cả theme sáng và tối | NFR10 |
| G5 | Trạng thái không chỉ dùng màu | Mọi `Badge` trạng thái có chữ; `● Live` có chữ; lỗi có chữ và biểu tượng | Xem màn ở chế độ xám (grayscale) | NFR10 |
| G6 | Vùng chạm ≥ 44 × 44 px trên màn khách, phục vụ và bếp | Nút dùng `size-11` trở lên | Đo bằng công cụ trình duyệt ở 375 px | NFR9 |
| G7 | Hộp thoại giữ focus bên trong, Esc để đóng, đóng xong focus về nút đã mở | `Dialog`, `Drawer`, `AlertDialog`, `Sheet` của shadcn | Mở và đóng từng hộp thoại bằng bàn phím | NFR10 |
| G8 | Cập nhật realtime được đọc lên mà không giật focus | Vùng `aria-live="polite"`; `role="status"` cho toast và dải kết nối | VoiceOver: đổi trạng thái món khi đang ở C4 | NFR10, FR6.1 |
| G9 | Lỗi gắn với ô nhập | `aria-describedby` và `aria-invalid` qua `Form` của shadcn | Gửi form sai ở S1, M5 | NFR10 |
| G10 | Tôn trọng `prefers-reduced-motion` | Tắt hiệu ứng sáng dòng và viền nhấp | Bật Reduce motion trên máy | — |
| G11 | Đọc được ở cả hai theme | Token mặc định shadcn ở cả `:root` và `.dark` | Xem C1, K1, M3 ở hai theme | Q2 |
| G12 | Độ tương phản chữ 4.5:1, thành phần UI 3:1 (AA, tham khảo) | Token mặc định đạt. Màu chính của quán được kiểm và cảnh báo ở M8 | Công cụ đo tương phản trên C1 và nút `primary` | FR10.1 |
| G13 | Phóng to tới 200% không mất nội dung | Bố cục co giãn, không cố định chiều cao chữ | Zoom 200% trên C1 và M1 | — |
| G14 | Thuộc tính ngôn ngữ của trang | `<html lang="en">` vì giao diện tiếng Anh | Xem mã nguồn trang | — |

## 2. Theo màn

| Màn | Mục kiểm | Cách đáp ứng | Story/AC |
|---|---|---|---|
| C1 | Nút `+` có nhãn "Add <tên món>"; món Sold out có nhãn giải thích | `aria-label` | AC3.1.3, AC3.1.7 |
| C1 | Điểm vào bàn phím đầu tiên là ô Search; có link "Skip to menu" | Skip link ở đầu trang | AC3.1.7 |
| C1w | Carousel dùng được bằng nút `<` `>` và phím mũi tên, không chỉ vuốt | `Carousel` có điều khiển bằng nút | AC3.1.5 |
| C2 | Dialog có nhãn là tên món; ô số lượng có nhãn; bộ đếm ký tự ghi chú được đọc | `aria-labelledby`, `aria-live` cho bộ đếm khi còn ≤ 20 ký tự | AC3.1.2 |
| C3 | Tổng tiền được đọc lại khi đổi; nút xóa có nhãn "Remove <món>" | `aria-live="polite"` | AC3.2.1 |
| C3 | Lỗi "Cart changed, please review" được đọc ngay | `role="alert"` | AC3.3.5 |
| C4 | Trạng thái món có chữ; đổi trạng thái được đọc | `Badge` có chữ + `aria-live` | AC3.4.1, AC3.4.2 |
| C5 | Vùng hội thoại là `log`; tin mới được đọc; nút mic có trạng thái bật/tắt | `role="log"`, `aria-pressed` | AC9.1.3, AC9.2.2 |
| C6 | h1 nhận focus khi màn hiện | `tabIndex=-1` + focus khi mount | AC6.1.2 |
| C7 / M2 | QR có nhãn; đếm ngược chỉ đọc ở mốc 5 phút, 1 phút và lúc hết hạn | `role="img"` + `aria-label`; vùng live riêng | AC2.3.1 |
| S1 | Lỗi đăng nhập không nói ô nào sai, nhưng được đọc ngay | `role="alert"` | AC1.1.2 |
| M1 | Mỗi thẻ bàn là một nhóm có nhãn; phiên là nút có nhãn "Table 1, Session A, 2 orders" | `role="group"`, `aria-label` | AC2.1.1 |
| M3 | Mỗi `RadioGroup` có nhãn là tên món; tổng mới được đọc | `aria-labelledby`, `aria-live` | AC6.2.1 |
| M5 / M8 | Ô bắt buộc có dấu và chữ "required"; lỗi ảnh hiện dưới ô Upload | `Form` của shadcn | AC1.4.2, AC1.2.3 |
| M8 | Cảnh báo tương phản của màu chính có chữ | `Alert` (warning) | FR10.1 |
| W1 | Nút "Mark served" có nhãn kèm bàn và món | `aria-label` | AC5.2.1 |
| K1 | Mỗi cột là `region` có nhãn và số đơn | `aria-label` | AC4.1.1 |
| K1 | Mọi thao tác kéo thả đều có nút tương đương; kéo thả bằng bàn phím (Space, mũi tên, Esc) | Nút trên từng món + "All →"; keyboard sensor của dnd-kit | Q3, FR5.2 |
| K1 | Chữ đọc được từ khoảng 2 m | Tên món `text-xl`, bàn/phiên `text-2xl` | AC4.1.1 |
| A1 | `Select` vai trò có nhãn kèm tên nhân viên; đổi vai trò có xác nhận | `aria-label`, `AlertDialog` | AC1.5.2 |

## 3. Thiết bị và trình duyệt cần thử (NFR11)

| Nhóm | Thiết bị / trình duyệt | Màn thử |
|---|---|---|
| Khách, phục vụ | Safari iOS 17+, Chrome Android 13+ | C1, C2, C3, C4, C6, C7, W1 |
| Quản lý, super admin | Chrome hoặc Edge bản mới trên máy tính | S1, M1–M8, A1 |
| Bếp | Chrome hoặc Edge bản mới, màn ngang ≥ 1280 px | K1 |

## 4. Ngoài phạm vi MVP

- Kiểm tra WCAG AA đầy đủ và kiểm tra tự động bằng axe trong lệnh kiểm tra trước commit. Có thể thêm sau nếu nhóm muốn.
- Giao diện tiếng Việt và hỗ trợ đọc tiếng Việt.

## Assumptions & Open Questions

- [assumption] Kiểm bằng VoiceOver chỉ làm nhanh trên C1 và C3. NFR10 chỉ yêu cầu kiểm bằng bàn phím, nên đây là phần làm thêm và không chặn phát hành.
