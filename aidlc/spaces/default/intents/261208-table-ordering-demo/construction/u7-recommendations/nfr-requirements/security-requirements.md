# Yêu cầu bảo mật — U7 `u7-recommendations`

Nguồn: NFR5, NFR6, NFR7, NFR12 trong `requirements.md`; BR27–BR29 trong `rules.md`; bảng quyền trong `functional-spec.md`; nền của U1–U5 (NFR6.1–NFR6.35, NFR7.1–NFR7.7). Mã số nối tiếp mã của U5.

## Mô hình đe dọa của U7

- **Đọc dữ liệu phiên khác:** thiết bị khách gọi `together` với `sessionId` của bàn khác để xem giỏ hay lịch sử bàn đó.
- **Rò rỉ dữ liệu qua gợi ý:** phản hồi lộ giỏ, tên khách, ghi chú món, hoặc số liệu theo bàn.
- **Từ chối dịch vụ từ route đọc:** vòng lặp tải gợi ý ở máy khách tạo truy vấn nặng 30 ngày.
- **Dùng sai vai trò:** Kitchen hoặc người chưa đăng nhập gọi hai route.
- **Rủi ro AI và bí mật:** thêm gợi ý bằng mô hình ngôn ngữ kéo theo khóa API và dữ liệu rời máy.

Ngoài phạm vi, như U1: kẻ tấn công trên máy chủ.

## Yêu cầu

| ID | Yêu cầu | Đo |
|---|---|---|
| NFR6.36 | Hai route chỉ chấp nhận actor đã xác thực (cookie nhân viên hoặc token thiết bị) với vai trò theo hợp đồng `[SA, M, W, G]`: Kitchen nhận 403, chưa đăng nhập nhận 401. | Ma trận vai trò ở test (cùng cách NFR6.29) |
| NFR6.37 | `GET /sessions/{id}/recommendations/together` từ thiết bị có `sessionId` khác phiên của nó trả 403 trước khi đọc giỏ hay đơn (cùng bước kiểm của ApiLayer cho `/cart`, `/history`). Nhân viên đọc phiên bất kỳ; phiên không có trả 404. | Test thiết bị phiên A gọi phiên B |
| NFR6.38 | Phản hồi chỉ chứa id món và `source`. Không chứa tên khách, nhãn thiết bị, id đơn, id phiên khác, ghi chú, số lượng hay số liệu theo bàn; số đếm co-occurrence và tổng số lượng không rời máy chủ. | Test so sánh khóa của phản hồi với danh sách cho phép |
| NFR6.39 | Hai route nằm trong trần tốc độ đọc sẵn có của ApiLayer; U7 không thêm khóa. Truy vấn ≤ NFR2.29 nên một thiết bị không gây tải đáng kể; vòng lặp ở máy khách bị chặn bởi hủy yêu cầu cũ và chậm 300 ms (NFR2.33). | Test tải: 50 yêu cầu `together` liên tiếp không vượt NFR2.29 |
| NFR6.40 | Tham số đường dẫn `sessionId` được kiểm kiểu như các route khác; truy vấn dùng tham số ràng buộc của Drizzle, không nối chuỗi SQL; `dishIds` đưa vào `coOccurrence` đến từ giỏ của phiên, không từ yêu cầu. | Xem lại mã; test với `sessionId` có ký tự đặc biệt |
| NFR7.8 | U7 không dùng AI, không gọi dịch vụ ngoài, không thêm khóa API hay bí mật, không thêm biến môi trường bí mật. Biến mới `RECOMMENDATIONS_ENABLED` là công khai và được liệt kê trong `scripts/public-env.txt` và `.env.example`. `scan-secrets` không đổi. | `bun run scan-secrets`; xem lại `.env.example` |
| NFR12.1 | Lỗi của Recommendations (ngoại lệ, công tắc tắt, thời gian chờ) không ảnh hưởng đặt món, thêm giỏ hay checkout: hai route không nằm trên đường các thao tác đó và máy khách coi lỗi như rỗng (BR29.3). Với U7 không có nhà cung cấp AI nên không có thời gian chờ 15 giây; điều kiện NFR12 "AI lỗi không ảnh hưởng đặt món" được thỏa bằng cấu trúc. | Test: route trả 500 thì gửi đơn vẫn thành công |

## Quyết định chủ động bỏ qua

- Không thêm kiểm tra nội dung văn bản: gợi ý không nhận văn bản từ người dùng.
- Không thêm audit log riêng: đọc thuần, chỉ có dòng nhật ký thao tác (NFR14.26).
- Không dùng dữ liệu cá nhân hay hồ sơ khách để cá nhân hóa; gợi ý là thống kê toàn quán (BR29.4).
