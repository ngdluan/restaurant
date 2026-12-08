# Kế hoạch thực hiện

Căn cứ: [yêu cầu](../requirements-analysis/requirements.md), [câu chuyện](../user-stories/stories.md), [giao diện](../refined-mockups/mockups.md), [thành phần](../domain-design/components.md), [phần việc](../units-generation/unit-of-work.md), [phụ thuộc](../units-generation/unit-of-work-dependency.md), [ánh xạ](../units-generation/unit-of-work-story-map.md), [hợp đồng](../contract-design/contract-summary.md) và [cách làm](../practices-discovery/team-practices.md).

Một **Bolt** là một đợt xây dựng một phần công việc có kết quả chạy được và tiêu chí hoàn thành. Mỗi đợt dưới đây tương ứng một Unit. Đường đi này theo phụ thuộc đã duyệt và ưu tiên trải nghiệm khách sau lát cắt đầu tiên; các kiểm tra quyền và tính nhất quán vẫn thuộc tiêu chí hoàn thành của phần liên quan.

## Bolt 1 — U1, lát cắt chạy xuyên suốt

- Kết quả: Turborepo có hai app web/API chạy Bun, dữ liệu mẫu, mở một phiên, QR, khách xác nhận một đơn, lưu SQLite và bếp nhận qua SSE.
- Hoàn thành khi: cài và chạy local được, lệnh kiểm tra nền chạy được, luồng thật xuyên qua web/API/cơ sở dữ liệu đến màn bếp; người dùng duyệt kết quả kiểm chứng.
- Giả thuyết kiểm chứng: các phần tích hợp chạy cùng nhau và SSE đưa đơn đúng phiên đến bếp.
- Điều kiện trước: làm rõ hợp đồng tối thiểu cho U1, phương án nhất quán và kiểm chứng cần chạy. Lệnh kiểm chứng chính thức chưa có vì repo ứng dụng chưa được tạo.
- Demo: mở một phiên, quét QR trên web, gửi món và quan sát đơn ở bếp.

## Bolt 2 — U2, phiên và quyền

- Kết quả: hai phiên 1-A/1-B, QR 30 phút, route tablet tại bàn, phân quyền và cách ly.
- Hoàn thành khi: hai phiên cùng mở, mã hết hạn không cấp quyền mới, người không có quyền không xem hoặc đặt sai phiên.
- Giả thuyết: hai nhóm chung bàn được xử lý độc lập.
- Demo: mở 1-A/1-B, quét QR riêng và kiểm tra từ chối sai phiên.

## Bolt 3 — U3, trải nghiệm gọi món và bếp

- Kết quả: đặt hộ, bật/tắt món, menu và giỏ, hàng đợi bếp, trạng thái từng suất và xác nhận phục vụ.
- Hoàn thành khi: khách theo dõi đúng đơn, người có quyền đặt hộ, bếp cập nhật và phục vụ xác nhận từng món. Sau ngắt và nối lại, bếp có đủ đơn không trùng.
- Giả thuyết: khách và nhân viên hoàn thành được luồng gọi món trên điện thoại và tablet.
- Demo: khách và phục vụ tạo đơn, bếp chế biến, phục vụ giao một phần.

## Bolt 4 — U4, checkout

- Kết quả: khóa, hủy hoặc duyệt checkout theo phiên và xử lý từng suất chưa phục vụ.
- Hoàn thành khi: quyết định chờ, mang về, dừng chế biến được đặc tả và duyệt trước triển khai; gửi đơn đồng thời với checkout và gửi lại không tạo sai lệch; quyền 1-A bị khóa hoặc thu hồi đúng lúc, 1-B độc lập.
- Giả thuyết: các quyết định checkout không làm mất món đang xử lý và không cho đặt sau khóa.
- Demo: hai suất cùng món được xử lý khác nhau, checkout 1-A và đặt thêm ở 1-B.

## Bolt 5 — U5, nhận diện và ca thử local

- Kết quả: quản lý chỉnh tên, logo, địa chỉ, điện thoại; hoàn thiện màn hình và kiểm tra toàn ca local.
- Hoàn thành khi: chạy trọn ca theo tiêu chí MVP trên điện thoại và tablet, dữ liệu mẫu được dùng, kiểm tra định dạng/lint/type/build/test và độ phủ theo kế hoạch đạt yêu cầu.
- Giả thuyết: demo có thể tái lập và thể hiện đủ ca hai phiên.
- Demo: hai nhóm từ QR đến bếp và checkout độc lập trên môi trường local.

Mỗi đợt thực hiện các bước thiết kế và kiểm thử áp dụng; thời gian chưa ước lượng. Triển khai HTTPS và tên miền nằm trong backlog. Khi chọn chạy thử tại quán qua HTTPS sau này, cần địa chỉ truy cập được, kiểm tra thiết bị và xác nhận thời điểm.
