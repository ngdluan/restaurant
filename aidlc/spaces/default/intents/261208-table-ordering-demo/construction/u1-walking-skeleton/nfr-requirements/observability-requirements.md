# Yêu cầu quan sát — U1 `u1-walking-skeleton`

Nguồn: NFR7, NFR14, NFR15 trong `requirements.md`; phong bì lỗi BR9.2 trong `rules.md` và `contract-summary.md`; các luồng trong `functional-spec.md`; câu trả lời Q3 trong `nfr-requirements-questions.md`.

Bản demo chạy một tiến trình trên máy người làm. Không có hệ thống giám sát, cảnh báo hay bảng điều khiển; log là nguồn quan sát duy nhất.

| ID | Yêu cầu | Đo |
|---|---|---|
| NFR14.4 | Máy chủ ghi log JSON từng dòng ra stdout. Mỗi dòng có: `time` (ISO UTC), `level` (`info`, `warn`, `error`), `msg`, `requestId`, `method`, `route` (mẫu route, không phải đường dẫn thật), `status`, `durationMs`; dòng lỗi thêm `errorCode` và `errorType` (Q3 A). | Test kiểm dạng dòng log |
| NFR14.5 | Mỗi yêu cầu có một dòng log khi xong. Lỗi 5xx ghi mức `error` kèm stack; lỗi 4xx ghi mức `info` kèm `errorCode`. | Test một yêu cầu thành công, một 4xx, một 5xx |
| NFR14.6 | Sự kiện SSE ghi log khi kết nối mở, đóng và khi gửi lại ảnh chụp, kèm kênh và số kết nối hiện có. | Xem log khi chạy kịch bản NFR3 |
| NFR7.3 | Log không bao giờ chứa mật khẩu, giá trị bí mật, cookie (kể cả `staff_session`, `guest_device`), mã QR thô (route ghi dạng mẫu `/join/:code`), `Idempotency-Key`, hay giá trị biến môi trường trong stack. Bộ ghi log lọc các khóa nhạy cảm trước khi ghi. | Test ghi log một đối tượng chứa các khóa này |
| NFR15.1 | `bun run verify` (Biome, `tsc --noEmit`, `bun test`, rồi build giao diện và quét bí mật của NFR7.2) xanh trước mỗi commit vào `claude`. Có test cho: thu hồi quyền sau checkout, nối lại SSE, gửi trùng, tính tổng tiền, mã QR một lần và hết hạn, xung đột trạng thái món, bảng phân quyền. Không đặt mức phủ tối thiểu (team.md). | Chạy lệnh trước commit |

Chỉ số hiệu năng NFR2.2 tính từ trường `durationMs` của log.
