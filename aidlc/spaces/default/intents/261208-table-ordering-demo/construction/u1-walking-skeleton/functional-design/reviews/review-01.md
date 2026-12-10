## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-08
**Iteration:** 1
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261208-table-ordering-demo/construction/u1-walking-skeleton/functional-design/rules.md > BR3.7 (và functional-spec.md > UC4 bước 2-3) | BR3.7 dùng trường `leaveCurrent` trong `POST /join/{code}` và mã lỗi 409 "Leave your current session first". Cả hai đều không có trong contract-summary (body của POST /join không khai báo; bảng mã lỗi không có mã này; `GET /join/{code}` chỉ trả nhãn phiên và tên quán nên không đủ dữ liệu để hiện câu hỏi "Leave session 1-A and join 1-B?"). memory.md chỉ khai báo `leftAt` và `invalidatedAt` là deviation, không khai báo thay đổi contract này. | Ghi vào memory.md > Deviations việc mở rộng contract (body `leaveCurrent`, mã lỗi mới hoặc dùng mã sẵn có, dữ liệu GET trả thêm nhãn phiên hiện tại của thiết bị), và chốt mã lỗi + HTTP status trong rules.md để Code Generation và `packages/contracts` không phải đoán. | New |
| R-02 | Minor | aidlc/spaces/default/intents/261208-table-ordering-demo/construction/u1-walking-skeleton/functional-design/rules.md > BR8.2 violation | Lỗi "Some items are not served yet" chỉ ghi 409 kèm câu chữ, không có `code`. Contract-summary không có mã tương ứng (`CHECKOUT_WAIT` là 422 cho luồng U6), nên BR9.2 (mọi lỗi dạng `{ code, message }`) không áp dụng được. | Chọn một mã lỗi có trong enum contract hoặc khai báo mã mới trong memory.md; ghi rõ cho `POST /checkout` và preview. | New |
| R-03 | Minor | aidlc/spaces/default/intents/261208-table-ordering-demo/construction/u1-walking-skeleton/functional-design/functional-spec.md > Máy trạng thái "Kết nối realtime ở client" | Sơ đồ cho chuyển `live --> reload` khi epoch khác, nhưng epoch chỉ phát hiện được khi nối lại (sau restart máy chủ luồng đã đứt). Đường thật là `connecting --> reload`; sơ đồ để `live --> reload` và không có cạnh từ `connecting`. Bản chữ cũng lặp lại cách mô tả này. | Đổi cạnh thành `connecting --> reload` (khi snapshot/luồng trả epoch khác), và sửa bản chữ cho khớp BR7.3. | New |
| R-04 | Minor | aidlc/spaces/default/intents/261208-table-ordering-demo/construction/u1-walking-skeleton/functional-design/rules.md > BR5.1 violation (DISH_UNAVAILABLE) so với traceability.json > AC3.3.4 | BR5.1 từ chối đơn bằng `DISH_UNAVAILABLE`, nhưng AC3.3.4 (món Sold out/ẩn trong giỏ khi gửi) được giao N/A cho u4-sessions-cart. Ranh giới U1/U4 cho việc kiểm món khi gửi đơn không rõ. | Ghi rõ trong BR5.1 hoặc memory.md: U1 chỉ chặn món archived/hidden khi gửi, còn chỉ ra từng món và giữ giỏ nguyên là việc của U4 (hoặc ngược lại). | New |
| R-05 | Minor | aidlc/spaces/default/intents/261208-table-ordering-demo/construction/u1-walking-skeleton/functional-design/rules.md > BR6.6, BR7.x và memory.md > Deviations | Contract-summary gộp `item.cancelled` vào `item.changed` (status Cancelled), trong khi unit-of-work.md U1 vẫn nêu `item.cancelled`. Rules dùng `item.changed` (đúng contract) nhưng memory.md không ghi nhận chênh lệch này. | Thêm một dòng vào memory.md > Deviations nói U1 theo contract-summary (`item.changed`), không tạo sự kiện `item.cancelled` riêng. | New |
| R-06 | Minor | aidlc/spaces/default/intents/261208-table-ordering-demo/construction/u1-walking-skeleton/functional-design/rules.md > BR8.5, BR3.6 | "Từ chối 100% sau checkout" dựa vào kiểm phiên open, nhưng rules không nói rõ việc kiểm này phải nằm trong cùng transaction ghi với thao tác (đặt đơn, thêm giỏ, hủy món). Nếu kiểm ngoài tx, một đơn đang chạy có thể ghi sau khi checkout commit. | Thêm vào BR3.6/BR8.5: kiểm `status = open` bên trong tx ghi của mọi route ghi khách (và tx checkout tuần tự hóa với chúng). | New |
| R-07 | Minor | aidlc/spaces/default/intents/261208-table-ordering-demo/construction/u1-walking-skeleton/functional-design/rules.md > BR6.4 | "Cột Served chỉ hiện khi statusChangedAt ≥ 00:00 hôm nay" nhưng thẻ là cấp đơn (nhiều món). Không nói rõ dùng statusChangedAt của món nào (lớn nhất, nhỏ nhất). | Chốt công thức: ví dụ thẻ ở Served khi `max(statusChangedAt)` của các món chưa hủy ≥ 00:00 UTC+7. | New |

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| Đối chiếu AC Skeleton với traceability.json | PASS: AC1.1.1-3, AC1.6.x, AC2.1.1, AC2.2.1-3, AC3.2.1, AC3.3.1-2, AC3.4.1, AC3.4.3, AC4.1.1-3, AC4.3.1-2, AC6.1.1-3 đều có BR; AC không Skeleton của Unit khác được N/A đúng Unit theo story map | Phạm vi U1 được bao phủ. |
| Đối chiếu entities với contract-summary/components.md | PASS, trừ F ở BR3.7 (trường `leaveCurrent`) | `leftAt`, `invalidatedAt` đã khai báo. |
| Đọc YAML (rules, entities) và mermaid (4 stateDiagram, 1 erDiagram) | Không thấy lỗi cú pháp | Không chạy công cụ biên dịch; chỉ rà bằng mắt. Lỗi logic duy nhất ở sơ đồ realtime (Minor ở trên). |
| Bí mật trong mã | PASS: mật khẩu seed lấy từ `SEED_STAFF_PASSWORD` trong `.env` (BR2.2), BR2.4 quét thư mục build | Khớp quy tắc dự án. |

### Summary

Thiết kế U1 đầy đủ và triển khai được: mọi AC Skeleton có BR hoặc được giao đúng Unit, các máy trạng thái (món, phiên, JoinCode, realtime) nhất quán với rules, idempotency/hủy món/thu hồi sau checkout/nối lại SSE đều đủ rõ. Chỉ một Major (mở rộng contract join cho Q1 chưa khai báo) và các Minor nên sửa; không có Critical và số Major ≤ 2 nên READY.
