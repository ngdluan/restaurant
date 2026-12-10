# Yêu cầu hiệu năng — U6 `u6-checkout-complete`

Nguồn: NFR2, NFR8 trong `requirements.md`; BR38–BR44 trong `functional-design/rules.md`; luồng trong `functional-spec.md`; nền của U1–U8 (NFR2.1–NFR2.43). Mã số nối tiếp mã của U8 (NFR2.44 trở đi).

NFR2.1–NFR2.4 của U1 vẫn áp dụng. U6 mở rộng hai route đã có (`GET .../checkout-preview`, `POST .../checkout`), thêm một hàm ghi của KitchenWorkflow và viết lại một màn (M3). Không route mới, không sự kiện mới.

| ID | Yêu cầu | Đo |
|---|---|---|
| NFR2.44 | `GET /sessions/{id}/checkout-preview` trả về ≤ 150 ms ở 95% lần đo với phiên lớn nhất của quy mô demo: 60 dòng món (NFR8.1), trong đó 20 món chưa phục vụ. | Test integration dữ liệu phóng to; `latency-report` của U1 theo `route` |
| NFR2.45 | `POST /sessions/{id}/checkout` (kể cả áp 20 quyết định, đóng yêu cầu chờ, ghi bản ghi, đóng phiên, vô hiệu mã) trả về ≤ 400 ms ở 95% lần đo với cùng phiên, trên máy người làm. | Test integration; `latency-report` |
| NFR2.46 | Số truy vấn đọc của `preview` không đổi theo số món: đúng các truy vấn của `listSessionItems`, một đọc phiên (không N+1). `confirm` thêm đúng O(số quyết định) lệnh ghi, mỗi món một lệnh `UPDATE` có điều kiện, và một lệnh đóng yêu cầu cho mỗi yêu cầu chờ; không đọc từng món một để lập `OrderItemView`. | Test đếm truy vấn (cùng cách NFR2.10) với 5 và 20 món |
| NFR2.47 | Sau khi checkout commit, thiết bị khách đang mở menu và M1 nhận `session.closed` và đổi màn trong ≤ 2 giây ở 95% lần đo (NFR2); M3 của quản lý khác chuyển "Checked out" trong cùng ngưỡng. | Đo trên 20 lần với 60 thiết bị nghe (NFR8.1); test `kitchen-sse`-kiểu có hẹn giờ giả |
| NFR2.48 | M3 làm mới sau một sự kiện món trong ≤ 1,5 giây ở 95% lần đo (300 ms chậm gộp, BR44.2, cộng NFR2.44); nhiều sự kiện trong 300 ms chỉ sinh một lần tải preview. | Test máy khách với bộ đếm thời gian giả |
| NFR2.49 | U6 không làm xấu đường nóng: `transition`, `board`, route đặt món và route bếp giữ NFR2.1, NFR2.2, NFR2.22–NFR2.28 (U5). Thêm `applyCheckoutDecisions` không đổi `transition` hay `board`. | Chạy lại `bun run verify` và `latency-report` trên `load-demo` có kịch bản checkout |

Không đặt mục tiêu throughput cho checkout: chỉ một quản lý bấm mỗi lần, mỗi phiên checkout đúng một lần.
