# Yêu cầu hiệu năng — U2 `u2-staff-shop-floor`

Nguồn: NFR2, NFR8 trong `requirements.md`; BR11–BR14 trong `rules.md`; luồng và route trong `functional-spec.md`; mục tiêu nền của U1 trong `construction/u1-walking-skeleton/nfr-requirements/performance-requirements.md`.

U2 là các thao tác quản trị ít dùng (một Quản lý, vài chục tài khoản và bàn), nên không đặt thêm mục tiêu thông lượng. Các mục tiêu của U1 (NFR2.1–NFR2.4, NFR3.x) vẫn áp dụng cho mọi route U2 thêm vào và không lặp lại ở đây. Mã số dưới đây nối tiếp mã của U1.

| ID | Yêu cầu | Đo |
|---|---|---|
| NFR2.5 | Các route quản trị chỉ chứa dữ liệu nhỏ (danh sách tài khoản, tạo và sửa tài khoản, `PUT /admin/shop`, tạo, sửa, xóa bàn, `DELETE /admin/shop/logo`) trả về trong ≤ 300 ms ở 95% lần đo, cùng cách đo với NFR2.2. Riêng đặt lại mật khẩu và tạo tài khoản có băm argon2id nên theo NFR2.4 (≤ 1 giây). | Thời gian xử lý ghi trong nhật ký (NFR14.5), tính bằng script `latency-report` có sẵn của U1 |
| NFR2.6 | `PUT /admin/shop/logo` với file 2 MB xử lý xong (kiểm định, ghi file, cập nhật cơ sở dữ liệu) trong ≤ 2 giây ở 95% lần đo, trên máy chủ local, chưa tính thời gian mạng của người tải lên. | Test integration với file 2 MB có thời gian ghi nhận |
| NFR2.7 | `GET /uploads/{file}` trả về trong ≤ 100 ms ở 95% lần đo với file logo 2 MB đã nằm trong đĩa, và cho phép trình duyệt lưu đệm lâu để logo không tải lại ở mỗi trang (BR12.3). | Test integration kiểm header lưu đệm; thời gian trong nhật ký |
| NFR2.8 | Dựng theme từ `ShopSettings` (tên, logo, màu chính) không làm thêm một vòng gọi mạng nào trước khi hiện trang: dữ liệu quán đi cùng lần tải trang đầu. | Đọc code và test render: một yêu cầu `GET /shop` mỗi lần tải trang, không có yêu cầu nối tiếp |
| NFR2.9 | Sau khi `staffState` của U1 đổi sang dùng tên bàn chụp (BR13.2), NFR2.1 và NFR2.2 vẫn đạt: các test hiệu năng và kịch bản của U1 chạy lại và không xấu đi. | Chạy lại `bun run verify` và `latency-report` của U1 sau thay đổi |

Không đặt mục tiêu hiệu năng cho A1, M7 và M8 ngoài các mục trên.
