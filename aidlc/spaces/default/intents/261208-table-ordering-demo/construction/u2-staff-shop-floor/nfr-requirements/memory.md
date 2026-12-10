# Memory — nfr-requirements (u2-staff-shop-floor)

## Interpretations

- 2026-12-09: Không có câu hỏi NFR cho U2. Mọi mục tiêu đo được đã chốt ở U1 (Q1 đến Q4 của U1: giới hạn đăng nhập, API ≤ 300 ms, JSON ra stdout, WAL + FULL) và áp dụng nguyên cho U2; phần mới chỉ là hệ quả của các quy tắc BR11–BR14.
- 2026-12-09: Mã NFR của U2 nối tiếp mã của U1 (NFR2.5 trở đi, NFR6.10 trở đi, NFR14.7 trở đi) để không nhầm giữa hai Unit khi cùng nhắc "NFR6.x".

## Deviations

- 2026-12-09: Ngưỡng 2 giây cho tải logo 2 MB (NFR2.6) và 100 ms cho `GET /uploads` (NFR2.7) là con số của thiết kế, không có trong yêu cầu gốc; chỉ đo trên máy local.
- 2026-12-09: NFR6.16 yêu cầu ApiLayer của U1 đổi từ giới hạn thân toàn máy chủ sang theo route; NFR Design phải chốt cách làm với `maxRequestBodySize` của Bun.

## Tradeoffs

- 2026-12-09: Không đặt thông lượng hay ngưỡng riêng cho quản trị vì chỉ một Quản lý dùng; đổi lại không có số đo nào cho A1, M7, M8 ngoài NFR2.5.
- 2026-12-09: Logo lưu file trên đĩa (Q1 A của Functional Design) nên cần NFR8.6 về file mồ côi, và sao lưu SQLite không kèm logo.
