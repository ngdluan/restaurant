# Chạy lát cắt U1 tại máy local

Yêu cầu Bun 1.4.4. Từ thư mục dự án, chạy `bun install --frozen-lockfile` để cài theo lockfile. Bản này dùng dữ liệu mẫu và HTTP trong mạng thử local.

Đặt các biến môi trường `SESSION_SECRET` (ít nhất 32 ký tự ngẫu nhiên), `PUBLIC_ORIGIN` (ví dụ địa chỉ HTTP của máy trên mạng LAN với cổng 3000), `DEMO_MANAGER_PASSWORD`, `DEMO_KITCHEN_PASSWORD` và tùy chọn `DATABASE_PATH`. Không đưa mật khẩu hoặc bí mật vào git. Máy tính và điện thoại phải cùng truy cập được `PUBLIC_ORIGIN`; `localhost` trên điện thoại chỉ chính điện thoại đó.

Chạy lần lượt `bun run migrate`, `bun run seed`, rồi `bun run dev`. Mở `/manage` với tài khoản `manager` để mở phiên và lấy QR, `/kitchen` với tài khoản `kitchen` để xem đơn. Mật khẩu là giá trị đã cấu hình khi seed.

Kiểm tra bằng `bun run format`, `bun run lint`, `bun run typecheck`, `bun run build`, `bun run test:u1` và `bun run coverage`. `test:u1` cần Chrome và quyền chạy trình duyệt; coverage đo mã nguồn API và web. Dữ liệu mẫu có thể tạo lại; chưa có sao lưu hay HTTPS cho dữ liệu thật.
