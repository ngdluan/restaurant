# Yêu cầu độ tin cậy — U5 `u5-kitchen-waiter`

Nguồn: NFR3, NFR4, NFR5, NFR14 trong `requirements.md`; BR23–BR26 trong `rules.md`; nền của U1–U4 (NFR3.1–NFR3.4, NFR4.1–NFR4.11, NFR5.1–NFR5.4, NFR14.1–NFR14.20). Mã số nối tiếp mã của U4.

| ID | Yêu cầu | Đo |
|---|---|---|
| NFR3.5 | Mất kết nối rồi nối lại: K1 và W1 lấy lại ảnh chụp trong ≤ 5 giây và khớp máy chủ sau 3 thay đổi trong 30 giây (một lùi, một Remake, một quyết định hủy); không thiếu, không nhân đôi thẻ hay món (AC4.3.2, NFR3.4). | Test ngắt SSE, đổi dữ liệu, nối lại; so với máy chủ |
| NFR3.6 | Thao tác dở lúc mất kết nối không để lại trạng thái treo: kéo thả đang dở bị hủy; "All →" dở dang không tự chạy lại sau khi nối lại; nút trở lại bấm được; sự kiện đến muộn hay lặp không làm lùi món vì `mergeItem` so cặp (version, cancelRevision) (BR26.10). | Test mô phỏng mất mạng giữa "All →" |
| NFR4.12 | `revert`, `remake`, `decideCancel` là một `writeTx` nguyên tử với cập nhật có điều kiện (status, version) hoặc `decision IS NULL`; hai lệnh đồng thời trên một món hay một yêu cầu chỉ một thắng, bên kia nhận `STATUS_CONFLICT` hoặc `CANCEL_REQUEST_CLOSED` kèm `details.item`; gửi lặp cùng Idempotency-Key trả kết quả đã lưu (NFR4.2). | Test đồng thời từng cặp lệnh; test gửi trùng |
| NFR4.13 | Approve là một giao dịch: món thành Cancelled, version + 1, yêu cầu `approved`, cờ tắt. Lỗi giữa chừng rollback tất cả và không phát sự kiện nào (cơ chế `emit` sau commit của U1); không bao giờ có món Cancelled mà yêu cầu còn chờ, hay yêu cầu `approved` mà món chưa Cancelled. | Test rollback; test bất biến cờ sau mỗi đường (Approve, Reject, expired, lùi, Remake) |
| NFR4.14 | "All →" không cần hoàn tác: mỗi món là một giao dịch độc lập với Idempotency-Key riêng; lỗi giữa chừng để các món đã chuyển giữ nguyên và K1 hiện đúng "N of M items updated"; không món nào bị chuyển hai bước. | Test "All →" với một món bị đổi giữa chừng |
| NFR4.15 | Hook expired khi `to = New` (BR23.6) chạy cùng giao dịch với lùi; không có thẻ K1 nào còn nút Approve cho yêu cầu đã expired sau khi nhận sự kiện `cancel.decided`. | Test lùi Cooking -> New với yêu cầu chờ |
| NFR5.5 | Quyền thu hồi sau checkout theo NFR6.34: yêu cầu hủy đã đóng ở checkout, Approve và Reject nhận `CANCEL_REQUEST_CLOSED`, đặt hộ nhận `SESSION_CLOSED`; món Take away vẫn chuyển, lùi, Remake. | Test sau checkout |
| NFR14.21 | U5 không có migration. `bun run db:migrate` chạy hai lần liên tiếp không đổi gì và vẫn sao lưu `VACUUM INTO` trước (NFR14.2); khôi phục bản sao cũ không ảnh hưởng dữ liệu U5. | Chạy `db:migrate` hai lần; so lược đồ |

Không đặt SLA khả dụng riêng cho U5: chạy chung tiến trình với U1.
