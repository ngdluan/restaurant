# Requirements — Ảnh món ăn: upload có resize responsive và card món kiểu cover

## Sources
- [desc] Initial description: "phần món ăn khi khởi tạo mình muốn improve kiểu cần upload ảnh của món ăn. và card món ăn ở trang đặt món cũng cần hiển thị ảnh này. Ảnh lưu ở local, khi upload dùng Bun Image resize để tạo ảnh responsive; ảnh ở card trang đặt hàng hiển thị cover; card phải đẹp theo kiểu các bên thiết kế chuyên nghiệp."
- [scope] Workflow-selected scope: express
- [Q1] Card dọc, lưới 2 cột trên điện thoại, ảnh cover 4:3 ở trên.
- [Q2] WebP ở 400/800/1200 px, không giữ ảnh gốc.
- [Q3] Ảnh cũ giữ nguyên (không srcset); món chưa có ảnh hiện placeholder cùng tỉ lệ.
- [codekb] Đã có: form M5 chọn ảnh (JPEG/PNG/WebP, tối đa 5 MB), `PUT /admin/dishes/{dishId}/image`, lưu file ở thư mục uploads, `GET /uploads/:file`, cột `dish.image_path`, `Dish.imageUrl`; card C1 hiện thumbnail 64px (`apps/web/src/components/dish-card.tsx`).

## Intent analysis
Người làm muốn ảnh món ăn trở thành một phần thật sự của trải nghiệm đặt món: khi tạo/sửa món, upload một ảnh và server tự tạo các kích thước phù hợp để điện thoại tải nhanh; ở trang đặt món, mỗi món là một card đẹp, ảnh cover là nhân vật chính.

## Functional requirements

- **FR1 Upload và resize ảnh món**
  - **FR1.1** Khi admin upload ảnh cho món (form M5, `PUT /admin/dishes/{dishId}/image`), server dùng `Bun.Image` tạo 3 phiên bản WebP rộng 400, 800 và 1200 px. Ảnh gốc nhỏ hơn một cỡ không bị phóng to: bản đó dùng chiều rộng thật của ảnh gốc, không tạo bản trùng lặp.
  - **FR1.2** Server áp dụng hướng xoay EXIF trước khi resize, để ảnh chụp từ điện thoại không bị lật.
  - **FR1.3** Ảnh gốc không được giữ lại sau khi các phiên bản đã ghi thành công.
  - **FR1.4** Các file nằm trong thư mục uploads cục bộ, tên do server tạo (không dùng tên của client), ghi theo kiểu tạm rồi đổi tên, và bị xoá khi giao dịch thất bại hoặc khi ảnh bị thay/xoá (như cơ chế hiện có).
  - **FR1.5** Vẫn chấp nhận JPEG, PNG, WebP tối đa 5 MB, loại từ nội dung file; một file hỏng hoặc không giải mã được trả lỗi kiểm tra hợp lệ ở trường `image`, không để lại file nào.
  - **FR1.6** Thay ảnh hoặc xoá ảnh xoá toàn bộ các phiên bản của ảnh cũ; dọn dẹp ảnh mồ côi lúc khởi động xoá cả các phiên bản.

- **FR2 Cung cấp ảnh responsive cho client**
  - **FR2.1** Dữ liệu món trả cho trang đặt món và trang quản lý có đủ thông tin để dựng `srcset` (URL và chiều rộng từng bản); `imageUrl` vẫn là ảnh mặc định để các nơi hiện có không hỏng.
  - **FR2.2** Server phục vụ các phiên bản ảnh với tiêu chuẩn an toàn hiện có (tên được kiểm tra, `nosniff`, cache dài hạn bất biến).
  - **FR2.3** Món có ảnh cũ (một file, chưa resize) vẫn hiển thị bằng `imageUrl` mà không có `srcset`; không cần migrate dữ liệu.

- **FR3 Card món ở trang đặt món**
  - **FR3.1** Card là dạng dọc: ảnh cover tỉ lệ 4:3 phủ kín phần trên (`object-fit: cover`), bên dưới là tên món, mô tả tối đa 2 dòng, giá (kèm giá gốc gạch và nhãn giảm giá nếu có), kcal nếu có, và nút Add.
  - **FR3.2** Danh sách món là lưới 2 cột trên điện thoại; số cột tăng ở màn rộng hơn.
  - **FR3.3** Ảnh dùng `srcset` và `sizes` đúng với lưới, tải lười (`loading="lazy"`), có chiều rộng/cao hoặc tỉ lệ cố định để không giật bố cục khi tải.
  - **FR3.4** Nhãn Best Pick và Most Ordered nằm đè lên góc ảnh dưới dạng chữ (không chỉ dùng màu); món hết hàng làm mờ ảnh kèm nhãn chữ "Sold out" và nút Add vô hiệu như hiện nay.
  - **FR3.5** Món chưa có ảnh, ảnh lỗi tải, hoặc ảnh cũ hiện khối placeholder cùng tỉ lệ 4:3 với chữ cái đầu của tên.
  - **FR3.6** Card có bo góc, bóng nhẹ, khoảng cách và chữ rõ ràng theo ngôn ngữ thiết kế hiện có của `packages/ui`; tên món vẫn là liên kết tới trang chi tiết; các `data-testid` hiện có của card được giữ.

- **FR4 Trang chi tiết và form quản lý**
  - **FR4.1** Trang chi tiết món (C2) hiển thị ảnh cover lớn dùng bản 800/1200 px; form M5 xem trước ảnh đã chọn và ảnh hiện có như hiện nay.

## Non-functional requirements
- **NFR1 Hiệu năng ảnh**: Mỗi phiên bản ảnh WebP của ảnh mẫu 3000×2000 px đo được nhỏ hơn 150 KB cho bản 400 px; điện thoại tải bản 400 px cho card trong lưới 2 cột.
- **NFR2 Thời gian upload**: Upload một ảnh 5 MB, gồm resize 3 bản, hoàn tất dưới 3 giây trên máy chạy demo.
- **NFR3 An toàn**: Không dùng tên file của client; mọi đường dẫn nằm trong thư mục uploads; chỉ phục vụ tên do server tạo; không có SVG cho ảnh món (như hiện nay).
- **NFR4 Độ tin cậy**: Một upload lỗi giữa chừng không để lại file mồ côi và không đổi ảnh hiện có của món.
- **NFR5 Khả năng truy cập**: Mọi thông tin trên card có chữ (không chỉ màu); ảnh trang trí có `alt` rỗng vì tên món đã có chữ; mục tiêu bấm của nút Add tối thiểu 44×44 px.
- **NFR6 Tương thích**: Không cần đổi lược đồ cơ sở dữ liệu; ảnh cũ và các test hiện có tiếp tục chạy.

## Constraints
- Chỉ lưu ảnh ở local (thư mục uploads); không dùng dịch vụ lưu trữ ngoài.
- Dùng `Bun.Image` của Bun 1.4.x; không thêm thư viện xử lý ảnh khác.
- Tuân thủ `Forbidden`/`Mandated` của dự án (không bí mật trong mã, không dữ liệu khách thật) và lệnh kiểm tra local (Biome, `tsc --noEmit`, `bun test`) phải xanh trước khi commit vào `claude`.

## Assumptions
- [assumption] Cache dài hạn bất biến là an toàn vì mỗi lần upload tạo tên file ngẫu nhiên mới.
- [assumption] Bản 1200 px là đủ cho trang chi tiết trên điện thoại; không cần bản lớn hơn.
- [assumption] Chất lượng WebP khoảng 80 là cân bằng tốt giữa dung lượng và độ nét; chỉnh được khi viết mã.

## Out of scope
- Cắt ảnh (crop) thủ công hoặc chọn tiêu điểm khi upload.
- Resize lại hàng loạt ảnh cũ (Q3 chọn giữ nguyên).
- Ảnh cho logo quán, nhiều ảnh cho một món, định dạng AVIF.
- Thay đổi các màn hình khác của khách (giỏ hàng, đơn) ngoài card món và trang chi tiết.

## Open questions
None.

## Assumptions & Open Questions
- Assumptions: xem mục Assumptions ở trên; chưa có câu hỏi mở nào.
