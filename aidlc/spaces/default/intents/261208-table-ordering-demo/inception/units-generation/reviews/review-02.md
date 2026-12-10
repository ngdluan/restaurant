## Review

**Verdict:** READY
**Reviewer:** aidlc-architecture-reviewer-agent
**Date:** 2026-12-08
**Iteration:** 2
**Verdict Dictated:** no

### Findings

| ID | Severity | Location | Finding | Required action | Status |
|---|---|---|---|---|---|
| R-01 | Major | aidlc/spaces/default/intents/261208-table-ordering-demo/inception/units-generation/unit-of-work.md > U1 > Ghi chú và ràng buộc ("Chưa gồm: ... hủy") so với inception/user-stories/stories.md > AC6.1.1 (Skeleton) | AC6.1.1 là tiêu chí Skeleton và yêu cầu checkout tính đúng khi có "một món đã hủy" (tổng 180,000, món hủy không tính). U1 loại hủy khỏi phạm vi, còn trạng thái Cancelled chỉ được U4 (khách hủy món New) và U5 (nhân viên hủy) giao. Vì vậy lát cắt U1 không tự chứng minh được AC này. Cùng lỗi với AC3.4.1 (Skeleton): C4 phải loại món hủy khỏi tổng tạm tính. | Chọn một trong hai: (a) đưa trạng thái Cancelled và một đường hủy món New tối thiểu vào U1 (KitchenWorkflow + loại khỏi tổng ở Ordering/Checkout); hoặc (b) sửa story để AC6.1.1 và AC3.4.1 bỏ phần "món đã hủy" khỏi nhóm Skeleton và chuyển phần đó sang U4/U6. Ghi rõ lựa chọn vào unit-of-work.md. | Resolved (reviewer) |
| R-02 | Major | aidlc/spaces/default/intents/261208-table-ordering-demo/inception/units-generation/unit-of-work.md > U1 > Màn, so với inception/user-stories/stories.md > AC1.1.1 (Skeleton) | AC1.1.1 là Skeleton và yêu cầu đăng nhập đúng màn theo vai trò: Phục vụ vào W1, Super admin vào A1. W1 thuộc U5 và A1 thuộc U2; danh sách màn của U1 không có W1 hay A1. U1 chạy xong thì hai vai trò này đăng nhập vào màn không tồn tại, trong khi US1.1 có Unit chính là U1. | Thêm vào U1 một trang đích tối thiểu (hoặc điều hướng tạm có ghi rõ) cho Phục vụ và Super admin, hoặc tách AC1.1.1 theo vai trò: Bếp và Quản lý ở U1, Phục vụ ở U5, Super admin ở U2, và cập nhật bảng "Phần story giao ở Unit khác". | Resolved (reviewer) |
| R-03 | Major | aidlc/spaces/default/intents/261208-table-ordering-demo/inception/units-generation/unit-of-work.md > Assumptions & Open Questions (assumption U4 và U5) và inception/units-generation/unit-of-work-dependency.md > Rủi ro va chạm, Nhóm làm song song | Cách giảm va chạm U4/U5 dựa vào việc "U1 tạo sẵn giao diện KitchenWorkflow cho thao tác hủy", nhưng trách nhiệm của U1 chỉ liệt kê New→Cooking→Ready→Served. Không có chỗ nào gán bảng/thực thể CancelRequest, cờ cancelRequested, trạng thái Cancelled hay chữ ký hàm hủy cho U1. Đồng thời U4 (khách hủy New) và U5 (nhân viên hủy New, duyệt yêu cầu hủy) cùng cài một máy trạng thái và cùng bảng CancelRequest, và bảng nhóm song song xếp U4 (nhóm 1) chạy cùng lúc với U5 (nhóm 2) khi U3 chưa xong. Hai Unit sẽ tự định nghĩa lược đồ và hàm hủy khác nhau. | Thêm vào trách nhiệm của U1 phần khung hủy của KitchenWorkflow (migration CancelRequest, cancelRequested, Cancelled, hàm cancelItem/requestCancel/decideCancel với `tx`, sự kiện SSE tương ứng), hoặc gán toàn bộ logic hủy cho một Unit duy nhất và để Unit kia chỉ gọi. Nếu không làm vậy thì bỏ U4 và U5 khỏi cùng một nhóm song song. | Resolved (reviewer) |
| R-04 | Minor | aidlc/spaces/default/intents/261208-table-ordering-demo/inception/units-generation/unit-of-work-dependency.md > Đồ thị phụ thuộc (u6-checkout-complete) | U6 xử lý yêu cầu hủy đang chờ ("superseded by checkout") và nhãn "Cancel requested" trên C4. Các yêu cầu này do khách tạo ở U4, nhưng U6 chỉ phụ thuộc U5. Cạnh U6 → U4 không được khai báo, dù U6 kiểm thử với dữ liệu của U4. | Thêm cạnh U6 → U4 (không tạo vòng), hoặc ghi rõ U6 chỉ kiểm thử bằng yêu cầu hủy do nhân viên tạo ở U5. | Resolved (reviewer) |
| R-05 | Minor | aidlc/spaces/default/intents/261208-table-ordering-demo/inception/units-generation/unit-of-work-story-map.md > Unit chính (US3.2, US3.4) | US3.2 (AC3.2.1) và US3.4 (AC3.4.1) là story Skeleton có phần Skeleton nằm ở U1, nhưng Unit chính là U4. Story chỉ hoàn tất khi U4 xong, nên ý "lát cắt đầu-cuối chạy được sau U1" khó kiểm chứng theo story. | Ghi chú thêm trong bảng phụ rằng AC Skeleton của US3.2 và US3.4 do U1 nghiệm thu; hoặc đổi Unit chính cho nhất quán. | Resolved (reviewer) |
| R-06 | Minor | aidlc/spaces/default/intents/261208-table-ordering-demo/inception/units-generation/unit-of-work.md > Danh sách Unit (U1 độ phức tạp XL) | U1 gồm nền tảng monorepo, ApiLayer, 10 trên 13 khối và khoảng 10 màn, độ phức tạp XL. Mô tả gọi là "lát cắt mỏng nhất" nhưng quy mô này làm giảm lợi ích của walking skeleton (phản hồi sớm) và là điểm nghẽn của mọi Unit sau. | Thêm tiêu chí chốt "xong" của U1 hoặc đề nghị Delivery Planning cắt U1 thành các Bolt có thể kiểm chứng riêng (nền tảng, rồi luồng đầu-cuối). | Resolved (reviewer) |
| R-07 | Minor | aidlc/spaces/default/intents/261208-table-ordering-demo/inception/units-generation/unit-of-work.md > U1 > Trách nhiệm > Checkout | Điều kiện checkout ở U1 ghi "khi mọi món đã Served hoặc phiên chưa có đơn". AC6.1.1 (Skeleton) có một món đã hủy trong phiên, nên nếu viết theo đúng chữ thì món Cancelled chặn checkout. | Sửa thành "mọi món chưa hủy đã Served" (món Cancelled không chặn). | New |
| R-08 | Minor | aidlc/spaces/default/intents/261208-table-ordering-demo/inception/units-generation/unit-of-work.md > U1 > Ghi chú (tiêu chí xong), so với stories.md > AC4.3.1, AC4.3.2 | Kịch bản chốt của U1 không nêu mất kết nối và nối lại SSE (AC4.3.1, AC4.3.2, đều Skeleton). Câu "mọi AC Skeleton đều đạt" đã bao phủ, nhưng kịch bản trên điện thoại thật không có bước ngắt mạng rồi nối lại. | Thêm một bước ngắt/nối mạng vào kịch bản chốt, hoặc ghi rõ AC4.3.x được kiểm bằng test tự động. | New |
| R-09 | Minor | aidlc/spaces/default/intents/261208-table-ordering-demo/inception/user-stories/stories.md > bảng tổng hợp cuối (dòng "Cộng": 26 story) | Bảng tổng hợp ghi 26 story, trong khi file có 27 story (US1.1 đến US9.3) và story map, traceability.json đều đủ 27. Lệch số, không ảnh hưởng phân Unit. | Sửa số trong bảng tổng hợp khi chỉnh stories.md theo ADR-003 (đã có trong assumption của unit-of-work.md). | New |

> R-01 Reviewer note: U1 nay có trạng thái Cancelled, cờ `cancelRequested`, bảng CancelRequest, `cancelItem(tx, actor, itemId)` cho món New (khách hủy trên C4, AC3.4.3), và Ordering/Checkout loại món Cancelled khỏi tổng (AC3.4.1, AC6.1.1). Phần Skeleton của AC6.1.1, AC3.4.1, AC4.3.2 và AC6.1.3 (hủy bị từ chối sau checkout) đều có đường chạy trong U1. Còn sót một chỗ diễn đạt, xem phát hiện mới số 1.

> R-02 Reviewer note: U1 có W1 và A1 dạng khung (header, Log out, danh sách chỉ đọc), nên AC1.1.1 đăng nhập đúng màn cho cả bốn vai trò. Bảng "Phần story giao ở Unit khác" ghi rõ U2 và U5 làm đầy đủ.

> R-03 Reviewer note: Mỗi hàm hủy có đúng một chủ: U1 giữ lược đồ, `cancelItem` và chữ ký trong `packages/contracts`; U4 viết thân `requestCancel`; U5 viết thân `decideCancel`. U5 gọi hai hàm của U1 và U4 mà không viết lại. U5 phụ thuộc U4 (cạnh có trong YAML và bảng lý do), nhóm song song đã xếp U5 sau U3 và U4. Va chạm U4/U5 được khóa.

> R-04 Reviewer note: Cạnh `u6-checkout-complete -> u4-sessions-cart` đã có trong YAML, mermaid, bản chữ và bảng lý do. Đồ thị vẫn không có vòng.

> R-05 Reviewer note: Bảng phụ ghi AC3.2.1 và AC3.4.1, AC3.4.3 nghiệm thu ở U1, kèm câu chốt rằng mọi AC Skeleton đều nghiệm thu ở U1.

> R-06 Reviewer note: U1 có tiêu chí "xong" cụ thể (kịch bản hai điện thoại 1-A và 1-B qua tunnel, hủy món New, checkout, lệnh kiểm tra local xanh) và đề nghị cắt thành 4 Bolt kiểm chứng riêng.

### Validation Tool Results

| Tool | Result | Interpretation |
|---|---|---|
| Kiểm tay: 27 story trong story map và traceability.json, mỗi story một Unit chính | PASS | Không mồ côi, không trùng; hai bảng khớp. |
| Kiểm tay: 13 khối của components.md đều có Unit sở hữu | PASS | Mọi khối có chủ; ApiLayer ở U1. |
| Kiểm tay: đồ thị phụ thuộc (U1; U2,U3,U4 sau U1; U5 sau U1,U3,U4; U6 sau U4,U5; U7,U8 sau U3) | PASS | Không có vòng; cạnh U4 và U6 khớp với trách nhiệm. |
| Kiểm tay: AC Skeleton của từng story có chỗ nghiệm thu trong U1 | PASS | AC1.1.1, 3.2.1, 3.4.1, 6.1.1 và 6.1.3 đều đi được trong U1 sau sửa đổi. |
| Kiểm tay: màn của mockups.md có Unit xây | PASS | C1–C7, M1–M8, K1, W1, A1, S1 đều có Unit. |

### Summary

Cả sáu phát hiện của vòng trước đã được xử lý: U1 nay chạy được trọn các AC Skeleton (có hủy món New, trang đích W1/A1, tiêu chí xong), ranh giới hàm hủy U1/U4/U5 được khóa, và cạnh U6 → U4 đã có. Chỉ còn ba điểm Minor về diễn đạt, không chặn nên verdict là READY.
