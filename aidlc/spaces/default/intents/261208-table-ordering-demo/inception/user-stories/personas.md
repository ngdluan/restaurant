# Personas — Demo đặt món tại bàn

Đầu vào: `requirements.md` (bảng phân quyền, FR1–FR15), `intent-statement.md`, `stakeholder-map.md`, `wireframes.md`.

Quán chưa được xác định, nên các persona dưới đây là hình mẫu cho một quán ăn Việt cỡ vừa, khoảng 6–20 bàn. Mỗi bản cài phục vụ một quán.

---

## P1 — Khách tại bàn ("Linh")

| Mục | Nội dung |
|---|---|
| Vai trò | Khách ngồi tại bàn, đi một mình hoặc theo nhóm. Không có tài khoản. Vào phiên bằng QR dùng một lần. |
| Thiết bị | Điện thoại của mình (Safari trên iOS, Chrome trên Android). Đôi khi dùng tablet hoặc laptop. |
| Mục tiêu | Xem menu có ảnh và giá rõ ràng. Gọi món nhanh mà không phải chờ nhân viên. Biết món nào đang làm, món nào sắp ra. Cả nhóm cùng chọn món mà không gọi trùng. |
| Khó khăn hiện tại | Phải gọi nhân viên nhiều lần. Không biết món đã được báo bếp chưa. Gọi trùng hoặc thiếu khi đi nhóm. Không chắc món còn hay hết. |
| Bối cảnh | Lần đầu dùng ứng dụng, không được hướng dẫn (NFR9). Mạng có thể chập chờn. Có thể nhờ trợ lý AI gợi ý món (Should). |
| Thành công là | Quét QR và gửi được món đầu tiên mà không cần ai hướng dẫn. Thấy trạng thái món cập nhật trực tiếp. |

## P2 — Phục vụ ("Minh")

| Mục | Nội dung |
|---|---|
| Vai trò | Nhân viên phục vụ, tài khoản vai trò Phục vụ. |
| Thiết bị | Điện thoại, dùng một tay khi đang bưng bê. |
| Mục tiêu | Đặt món hộ khách không dùng được điện thoại. Biết ngay món nào đã Ready để mang ra. Bật Sold out khi bếp báo hết món. Mời khách mới vào phiên bằng QR. |
| Khó khăn hiện tại | Ghi giấy rồi chạy vào bếp. Nhầm bàn hoặc nhầm phiên khi một bàn có hai nhóm khách. Không biết món nào đã xong. |
| Bối cảnh | Bận rộn, thao tác cần ít bước và vùng chạm lớn (44 px). |
| Thành công là | Đặt hộ một đơn đúng phiên trong vài lần chạm. Không bỏ sót món Ready. |

## P3 — Bếp ("Hoa")

| Mục | Nội dung |
|---|---|
| Vai trò | Đầu bếp hoặc phụ bếp, tài khoản vai trò Bếp. |
| Thiết bị | Màn hình lớn xoay ngang đặt trong bếp. Nhìn từ xa, chạm bằng tay có thể ướt. |
| Mục tiêu | Thấy đơn mới ngay khi khách gửi. Chuyển trạng thái từng món. Sửa nhanh khi bấm nhầm. Làm lại món bị hỏng. |
| Khó khăn hiện tại | Phiếu giấy lẫn lộn. Không biết đơn nào trước. Bỏ sót ghi chú của khách hoặc món mang về. |
| Bối cảnh | Nhiều đơn cùng lúc. Chữ phải to, trạng thái không chỉ thể hiện bằng màu. |
| Thành công là | Không mất đơn, không có đơn hiện hai lần, kể cả khi mạng chập chờn (NFR3). |

## P4 — Quản lý ("Lan")

| Mục | Nội dung |
|---|---|
| Vai trò | Quản lý quán, tài khoản vai trò Quản lý. Phụ trách vận hành ca. |
| Thiết bị | Máy tính tại quầy. |
| Mục tiêu | Chuẩn bị quán trước ca: cài đặt quán, bàn, menu, nguyên liệu, tài khoản Phục vụ và Bếp. Mở phiên và đưa QR cho khách. Checkout đúng tổng tiền. Xử lý món chưa phục vụ khi khách về. |
| Khó khăn hiện tại | Tính tiền sai khi một bàn có hai nhóm. Khách đã về vẫn còn gọi được món. Đổi menu hay giá phải in lại. |
| Bối cảnh | Là người dùng chính của các màn quản trị và checkout. Chịu trách nhiệm về tiền. |
| Thành công là | Checkout từng phiên đúng tổng tiền. Sau checkout, phiên đó không gọi thêm được món nào (NFR5). |

## P5 — Super admin ("Chủ quán / người cài đặt")

| Mục | Nội dung |
|---|---|
| Vai trò | Tài khoản khởi tạo, được nạp sẵn. Không đổi vai trò, không xóa được. Có mọi quyền của Quản lý, cộng thêm quản lý tài khoản. |
| Thiết bị | Máy tính. Có quyền chạy lệnh trên máy chủ local (dữ liệu mẫu, đặt lại mật khẩu, FR15). |
| Mục tiêu | Dựng hệ thống lần đầu. Tạo tài khoản Quản lý. Khôi phục khi ai đó quên mật khẩu. |
| Khó khăn hiện tại | Không có quy trình cấp quyền rõ ràng. Một tài khoản dùng chung cho mọi người. |
| Bối cảnh | Ít dùng hằng ngày. Được khuyến nghị chỉ dùng để tạo tài khoản Quản lý (RQ7). |
| Thành công là | Dựng được hệ thống từ repo sạch. Phân quyền đúng cho từng người. |

---

## Quan hệ và mức ưu tiên

1. **P1 Khách** là ưu tiên cao nhất. Giá trị cốt lõi của bản demo là khách tự gọi món.
2. **P3 Bếp** và **P2 Phục vụ** khép vòng đơn hàng. Tiêu chí realtime đo ở hai persona này.
3. **P4 Quản lý** mở và đóng ca, chịu trách nhiệm về tiền.
4. **P5 Super admin** chủ yếu dùng khi cài đặt.

Quan hệ trong ca phục vụ:
- P4 mở phiên và đưa QR cho P1.
- P1 hoặc P2 gửi đơn; P3 làm món; P2 hoặc P3 chuyển món sang Served.
- P4 checkout và thu hồi quyền của P1.
- P5 tạo tài khoản cho P4; P4 tạo tài khoản cho P2 và P3.
