# Kiểm tra ranh giới Construction sang Operation

## Verdict

Đạt có điều kiện. Người làm đã chấp nhận các mục chưa kiểm chứng tại cổng Build and Test.

## Kiểm tra

| Điều kiện | Kết quả |
|---|---|
| Tất cả Unit (U1 đến U8) đã xây và được duyệt | Đạt |
| `bun run verify` xanh | Đạt: 969 pass, 0 fail |
| Bảng mã code-generation không còn finding chưa xử lý | Đạt: các hạn chế ghi trong từng `code-summary.md` |
| Cổng truy vết chéo FR/NFR/AC | Chưa đạt hoàn toàn: sensor `pass:false`, 216 trên 226 ID được phủ. FR 81/81 và AC 129/129 đều phủ; còn 10 nhóm NFR cấp cao (NFR2 đến 8, 11, 12, 14) có mục con Deferred |
| Cổng CI khớp lệnh của Build and Test | Đạt: cổng là `bun run verify`, cùng lệnh đã chạy |

## Mục còn mở (đã được người làm chấp nhận ở cổng Build and Test)

- 26 hàng Unverified trong ma trận: độ trễ p95 và tải 60 SSE, spike S2/S3/S4, trình duyệt thật (kéo thả, 768 px), vài mục thiếu test riêng. Các bước kiểm tay nằm trong `docs/RUNNING-AND-MANUAL-TESTING.md`.
- Chưa có stage nào sở hữu các mục trên vì `performance-validation` bị bỏ qua trong kế hoạch.
- Chưa chạy với dịch vụ AI thật hay máy chủ thật.

## Kết luận

Ứng dụng đủ để đưa vào POC và thu phản hồi. Các mục chưa kiểm chứng cần làm kiểm tay trước khi demo.
