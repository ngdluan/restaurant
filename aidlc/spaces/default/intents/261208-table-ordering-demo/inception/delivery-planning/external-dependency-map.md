# External Dependency Map — Demo đặt món tại bàn

Một **Bolt** là một lượt xây một phần việc, kết thúc bằng thứ chạy được. Bảng dưới liệt kê những thứ nằm ngoài mã có thể chặn một Bolt.

| Phụ thuộc | Ai chuẩn bị | Trạng thái (Q4, Q4.1) | Chặn Bolt | Nếu trễ |
|---|---|---|---|---|
| Khóa API DeepSeek | Bạn | Đã có | 0 (S3), 11 | Chỉ dùng Google AI Studio |
| Khóa API Google AI Studio | Bạn | Đã có | 0 (S3), 11 | Chỉ dùng DeepSeek, không có dự phòng; ghi rõ trong demo |
| Cloudflare tunnel HTTPS tới máy của bạn | Bạn | **Chưa có**, chuẩn bị trong spike S4 | 0 (S4), 4 (xác nhận lát cắt) | Bolt 1–3 thử trong mạng LAN. Lát cắt U1 chỉ được xác nhận khi đã chạy qua tunnel |
| iPhone (iOS 17+) | Bạn | Đã có | 2, 3, 4, 8 | — |
| Điện thoại Android (13+) | Bạn | Đã có | 2, 3, 4, 8 | — |
| Thư viện npm (Elysia, TanStack Start, Drizzle, shadcn/ui, `@dnd-kit`, Google ADK) | Registry công khai | Sẵn sàng | 0, 1 | Khóa phiên bản trong `bun.lock` |

- Không có đội ngoài, không có bước duyệt bên ngoài, và không có dữ liệu thật nào phải chờ. Bản demo chỉ dùng dữ liệu thử.
- Khóa API chỉ nằm trong `.env`. Chỉ commit `.env.example` không có giá trị thật.
