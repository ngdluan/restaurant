# Story theo Unit

Mỗi story có một Unit chính, là Unit giao phần lớn tiêu chí chấp nhận. Các phần của story nằm ở Unit khác được ghi ở bảng thứ hai.

## Unit chính

| Story | Unit | Directory |
|---|---|---|
| US1.1 | U1 | u1-walking-skeleton |
| US1.2 | U2 | u2-staff-shop-floor |
| US1.3 | U2 | u2-staff-shop-floor |
| US1.4 | U3 | u3-menu-catalog |
| US1.5 | U2 | u2-staff-shop-floor |
| US1.6 | U1 | u1-walking-skeleton |
| US2.1 | U1 | u1-walking-skeleton |
| US2.2 | U1 | u1-walking-skeleton |
| US2.3 | U4 | u4-sessions-cart |
| US3.1 | U1 | u1-walking-skeleton |
| US3.2 | U4 | u4-sessions-cart |
| US3.3 | U1 | u1-walking-skeleton |
| US3.4 | U4 | u4-sessions-cart |
| US4.1 | U1 | u1-walking-skeleton |
| US4.2 | U5 | u5-kitchen-waiter |
| US4.3 | U1 | u1-walking-skeleton |
| US5.1 | U5 | u5-kitchen-waiter |
| US5.2 | U5 | u5-kitchen-waiter |
| US5.3 | U5 | u5-kitchen-waiter |
| US6.1 | U1 | u1-walking-skeleton |
| US6.2 | U6 | u6-checkout-complete |
| US7.1 | U3 | u3-menu-catalog |
| US7.2 | U7 | u7-recommendations |
| US8.1 | U3 | u3-menu-catalog |
| US9.1 | U8 | u8-ai-assistant |
| US9.2 | U8 | u8-ai-assistant |
| US9.3 | U8 | u8-ai-assistant |

Đủ 27 story, mỗi story đúng một Unit chính.

## Phần story giao ở Unit khác

| Story | Unit phụ | Phần giao |
|---|---|---|
| US1.1 | U2 | Hộp thoại "Session expired" giữ form, đổi vai trò có hiệu lực ngay; A1 đầy đủ (U1 chỉ có trang đích khung) |
| US1.1 | U5 | W1 đầy đủ (U1 chỉ có trang đích khung) |
| US2.2 | U4 | Tranh chấp mã, nhận lại thiết bị, trình xem trước liên kết |
| US3.1 | U3 | Nhãn giảm giá, kcal, Best Pick, Sold out trên thẻ món |
| US3.1 | U4 | C1w màn rộng, tìm món |
| US3.2 | U1 | AC Skeleton AC3.2.1 nghiệm thu ở U1 (giỏ chung cơ bản, đồng bộ ≤ 2 giây) |
| US3.3 | U4 | Từ chối giỏ đã đổi, món vừa Sold out |
| US3.4 | U1 | AC Skeleton AC3.4.1 và AC3.4.3 (khách hủy món New) nghiệm thu ở U1 |
| US3.4 | U4 | Khách gửi yêu cầu hủy món Cooking/Ready (ADR-003), nhãn "Cancel requested" |
| US4.1 | U5 | Kéo thả, "All →", duyệt yêu cầu hủy |
| US6.1 | U6 | Fingerprint, rollback toàn bộ khi lỗi |

Các AC có nhãn Skeleton của mọi story đều được nghiệm thu ở U1, kể cả khi Unit chính của story là Unit khác (R-05).
