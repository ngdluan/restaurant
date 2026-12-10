# Yêu cầu hiệu năng — U8 `u8-ai-assistant`

Nguồn: NFR2, NFR8, NFR12 trong `requirements.md`; BR30–BR37 trong `functional-design/rules.md`; `functional-spec.md`, mục "Bàn giao cho NFR Requirements"; nền của U1–U7 (NFR2.1–NFR2.34). Mã số nối tiếp mã của U7 (NFR2.35 trở đi).

NFR2.1–NFR2.4 của U1 vẫn áp dụng cho mọi route. Điểm khác của U8: thời gian chờ chủ yếu thuộc về dịch vụ ngoài (DeepSeek, Google AI Studio) và không thể hứa; yêu cầu dưới đây giới hạn **phần ta kiểm soát** (thời gian xử lý nội bộ, trần chờ, không làm chậm đặt món).

| ID | Yêu cầu | Đo |
|---|---|---|
| NFR2.35 | Thời gian xử lý nội bộ của `POST /sessions/{id}/assistant`, tức là toàn bộ trừ thời gian chờ nhà cung cấp (xác thực, đọc menu hai lần, dựng ngữ cảnh, phân tích và kiểm kết quả), ≤ 200 ms ở 95% lần đo với menu 200 món (mô tả đầy 200 ký tự, 30 nguyên liệu mỗi món). | Test với `FakeProvider` trả ngay; đo bằng `Clock` thật quanh lõi |
| NFR2.36 | Thời gian chờ tối đa: mỗi nhà cung cấp 15 giây, tổng 30 giây, route trả lời trong ≤ 35 giây trong mọi trường hợp (kể cả cả hai nhà cung cấp treo). Không có đường nào làm một câu hỏi chờ quá 35 giây. | Test với `FakeProvider` treo tới khi bị hủy, đồng hồ giả (thời gian ảo) |
| NFR2.37 | Chuyển từ DeepSeek sang Google thêm không quá 50 ms nội bộ sau thời điểm DeepSeek báo lỗi hoặc hết hạn. | Test: DeepSeek giả lỗi ngay, đo thời điểm Google giả được gọi |
| NFR2.38 | Câu hỏi bị từ chối trước khi gọi nhà cung cấp (400, 403, 409, 429, công tắc tắt) trả về trong ≤ 50 ms ở 95% lần đo và không gọi nhà cung cấp. | Test đếm lần gọi của `FakeProvider` bằng 0; đo thời gian |
| NFR2.39 | AI không làm chậm đặt món: trong lúc 4 câu hỏi AI đang chờ (nhà cung cấp giả treo 15 giây), p95 của `POST /sessions/*/cart/lines`, `POST /sessions/*/orders` và `GET /menu` không xấu đi quá 10% so với không có AI (NFR2.1, NFR2.2). Không có khóa ghi hay transaction nào giữ trong lúc chờ. | Test tải nhỏ với `FakeProvider` treo; chạy lại `latency-report` |
| NFR2.40 | Số truy vấn không phụ thuộc số món: mỗi câu hỏi dùng đúng hai lần `listOnSale` (ba truy vấn mỗi lần theo NFR2.10), không có N+1; "Fill with AI" dùng một lần đọc nhóm và nguyên liệu. | Test đếm truy vấn (cùng cách NFR2.10) |
| NFR2.41 | Ngữ cảnh menu tối đa 120,000 ký tự (BR31.2); dựng ngữ cảnh một lần cho mỗi câu hỏi. Trên ngưỡng thì lỗi rõ ràng, không cắt lặng lẽ. | Test với menu 200 món và với menu vượt ngưỡng |
| NFR2.42 | C5 phản hồi tức thời: "Thinking..." hiện trong ≤ 100 ms sau khi bấm Send; bảng mở trong ≤ 200 ms sau khi bấm nút nổi. Mã của bảng (`AssistantPanel`) tải theo yêu cầu (tách chunk) để gói ban đầu của C1 tăng không quá 3 KB gzip và thời gian hiện danh sách món ở C1 không tăng quá 100 ms (NFR2.32). | Test render với thời gian giả; so kích thước gói trước và sau |
| NFR2.43 | NFR2.1 và NFR2.2 vẫn đạt khi bật U8: chạy lại `bun run verify` và `latency-report` trên `load-demo`, không xấu đi. | Chạy lại `bun run verify` |

Không đặt mục tiêu cho thời gian trả lời của chính nhà cung cấp (ngoài tầm kiểm soát); chỉ đặt trần chờ (NFR2.36). Không đặt mục tiêu throughput: tối đa 4 câu hỏi đồng thời (NFR8.21).
