# Requirements: Nâng cấp màn sửa món (Dish edit redesign)

## Intent Analysis

Màn thêm/sửa món (`dish-form-screen.tsx`, `dish-form-view.tsx`) hiện là form một cột, chỉ một ảnh, nguyên liệu là checkbox. Người dùng muốn một trang chi tiết/sửa món hiện đại: ảnh nhiều tấm dạng carousel kèm upload, thông tin cơ bản bên cạnh, lưới nguyên liệu có ảnh và lượng dùng bên dưới; danh mục và nguyên liệu giàu thông tin hơn; mọi upload ảnh dùng chung một drawer (tải nhiều ảnh hoặc tìm trên Pixabay). Nguồn: mô tả ban đầu `[desc]`, các câu trả lời Q1-Q4 `[Q1]`-`[Q4]`, và tin nhắn bổ sung của người dùng (tabs, cột Actions) `[desc]`.

## Functional Requirements

### FR1. Bố cục trang sửa món
- FR1.1 Nửa trên chia hai phần: một phần là carousel ảnh món (Embla), phần còn lại là thông tin cơ bản (tên, danh mục, mô tả, giá, kcal, Best Pick). Trên màn hẹp hai phần xếp dọc.
- FR1.2 Nửa dưới full-width hiển thị lưới thẻ nguyên liệu (FR4).
- FR1.3 Giữ hành vi lưu hiện có (tạo/sửa món, kiểm tra hợp lệ, thông báo lỗi) và nút AI fill cho món hiện có.

### FR2. Carousel ảnh món kết hợp upload
- FR2.1 Carousel dùng `embla-carousel-react`, hiển thị toàn bộ ảnh của món kèm chỉ báo vị trí.
- FR2.2 Ô đầu tiên (hoặc ô cuối khi đã đủ) là tile "Upload image" có ảnh placeholder; bấm vào mở drawer ảnh (FR3). Khi món chưa có ảnh, tile placeholder là thứ duy nhất hiển thị.
- FR2.3 Mỗi món tối đa 8 ảnh `[Q1]`; ảnh đầu tiên là ảnh bìa. Việc đặt ảnh bìa, sắp xếp và xoá ảnh được thực hiện trong drawer (FR3.6), không ở carousel. Tile upload ẩn khi đủ 8 ảnh.
- FR2.4 Ảnh bìa tiếp tục được dùng ở nơi hiện đang hiển thị ảnh món (menu khách, bếp, danh sách quản trị).

### FR3. Drawer ảnh dùng chung
- FR3.1 Drawer (shadcn/ui Drawer) có hai tab: "Upload" (chọn nhiều tệp một lần, kéo thả) và "Pixabay" (tìm kiếm, hiển thị lưới kết quả, chọn nhiều ảnh).
- FR3.2 Ô tìm Pixabay được gợi ý sẵn theo tên món/nguyên liệu/danh mục `[Q4]`.
- FR3.3 Sau khi xác nhận, ảnh được đưa về lưu trữ hiện tại và resize bằng `Bun.Image` như pipeline hiện có (WebP 400/800/1200); ảnh Pixabay được server tải về, không hotlink.
- FR3.4 Drawer dùng cho mọi nơi tải ảnh: món, nguyên liệu, danh mục `[desc]`; logo hiện có giữ nguyên luồng riêng trừ khi nằm ngoài phạm vi (xem Out of scope).
- FR3.6 Drawer có phần "Current images" liệt kê ảnh đã có của đối tượng: chọn một ảnh để đặt làm ảnh bìa ("Set as cover", ảnh bìa có nhãn), sắp xếp lại thứ tự và xoá ảnh; thay đổi áp dụng khi lưu form `[desc]`. Với nguyên liệu và danh mục (một ảnh), phần này chỉ thay/xoá ảnh.
- FR3.5 Server cung cấp endpoint tìm Pixabay (proxy, khoá chỉ ở server) và endpoint nhận nhiều ảnh; giới hạn kích thước/số lượng/định dạng được kiểm tra theo nội dung tệp.

### FR4. Lưới nguyên liệu trong trang sửa món
- FR4.1 Mỗi nguyên liệu hiển thị dạng thẻ nhỏ trong lưới, ảnh nguyên liệu phủ đầy thẻ (placeholder khi chưa có ảnh), kèm tên.
- FR4.2 Người dùng chọn/bỏ chọn nguyên liệu cho món và nhập lượng dùng (số) theo đơn vị riêng của nguyên liệu `[Q2]`; lượng phải > 0 khi nguyên liệu được chọn.
- FR4.3 Lưu quan hệ món-nguyên liệu kèm lượng; dữ liệu hiện có (mảng `ingredientIds`) được chuyển đổi bằng migration, lượng cũ mặc định theo giá trị nêu trong Assumptions.

### FR5. Nguyên liệu
- FR5.1 Thêm ảnh nguyên liệu (qua drawer FR3) và số lượng tồn kho (số ≥ 0, đơn vị của nguyên liệu); chưa có logic trừ/cảnh báo tồn `[Q3]`.
- FR5.2 Màn quản lý nguyên liệu (`ingredients-view.tsx`) cho nhập/sửa các trường mới.

### FR6. Danh mục
- FR6.1 Danh mục có thêm mô tả và ảnh (qua drawer FR3), bên cạnh tên.
- FR6.2 Nút AI fill điền mô tả danh mục từ tên, dùng cùng nhà cung cấp AI hiện có (DeepSeek, dự phòng Google) `[Q4]`.
- FR6.3 Màn quản lý danh mục cho tạo/sửa đầy đủ các trường; giữ đổi tên, thứ tự, xoá hiện có.

### FR7. Danh sách quản trị menu dùng tabs
- FR7.1 Trang quản trị menu tách "Categories" và "Dishes" bằng tabs.
- FR7.2 Cột Actions của bảng Dishes đủ rộng để các nút không xuống dòng; khi không đủ chỗ, các hành động gom vào menu nút "..." (overflow).

## Non-Functional Requirements

- NFR1 Bảo mật: `PIXABAY_API_KEY` chỉ đọc từ `.env` phía server và chỉ thêm vào `.env.example` không có giá trị thật; server chỉ tải ảnh từ host Pixabay (chống SSRF); mọi ảnh vào hệ thống đều qua kiểm tra nội dung (`sniffImage`) và giới hạn 5 MB mỗi ảnh. Không hardcode khoá.
- NFR2 Toàn vẹn dữ liệu: prefix tệp upload mới được đăng ký ở contracts, `parseUploadName` và `purgeOrphans` để ảnh mới không bị xoá nhầm khi khởi động; xoá ảnh dọn tệp sau commit; migration Drizzle bảo toàn dữ liệu cũ và có đường quay lui theo quy trình sao lưu SQLite của team.
- NFR3 Khả dụng: bố cục dùng được ở rộng 360 px (điện thoại) tới desktop; drawer và carousel dùng được bằng bàn phím và có nhãn truy cập.
- NFR4 Hiệu năng: tải 8 ảnh một lần hiển thị tiến trình và không chặn giao diện; ảnh hiển thị dùng biến thể resize phù hợp.
- NFR5 Độ tin cậy: lỗi Pixabay/AI/tải ảnh hiện thông báo rõ và không làm mất dữ liệu form đang nhập.
- NFR6 Chất lượng: `bun test`, Biome và `tsc --noEmit` xanh trước commit; chuỗi giao diện bằng tiếng Anh `[memory:team]`.

## Constraints

- Công nghệ hiện có: Bun, React 19, Tailwind 4, Drizzle/SQLite, `Bun.Image`; thêm `embla-carousel-react` và thành phần Drawer kiểu shadcn/ui (cần thêm phụ thuộc vì dự án chưa có shadcn/Drawer).
- Làm trực tiếp trên nhánh `claude`, không pull request; dữ liệu demo là dữ liệu thử.
- Các thay đổi chưa commit trong working tree (data-table, `IconButton`, `ACTION_ICONS`) thuộc việc khác, không được làm hỏng.

## Assumptions

- A1 Lượng dùng mặc định khi chuyển đổi dữ liệu cũ là 1 (đơn vị của nguyên liệu); người dùng chỉnh sau.
- A2 Mô hình dữ liệu: bảng ảnh món (thứ tự) và bảng món-nguyên liệu có lượng; `imagePath` cũ được chuyển thành ảnh đầu tiên.
- A3 Pixabay giới hạn tìm kiếm theo khoá của tài khoản người dùng; không có caching phức tạp.
- A4 Chỉ vai trò quản trị hiện có được dùng các màn này.

## Out of scope

- Logic tính tồn kho, trừ kho theo đơn hàng, cảnh báo sắp hết (phiên sau).
- Đổi luồng upload logo của quán (không phải ảnh món/nguyên liệu/danh mục).
- Thay đổi màn khách/bếp ngoài việc lấy ảnh bìa từ ảnh đầu tiên.

## Open questions

None.
