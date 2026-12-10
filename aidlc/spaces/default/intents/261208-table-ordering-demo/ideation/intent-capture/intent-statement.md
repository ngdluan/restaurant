# Tuyên bố mục tiêu (Intent Statement) — Demo đặt món tại bàn

## Problem Statement

- Quán cần giảm thời gian khách chờ gọi món và giảm tải cho nhân viên phục vụ bằng cách để khách tự gọi món tại bàn. [Q1]
- Bản demo đầu tiên tập trung vào màn hình đặt món tại bàn và một ca phục vụ hoàn chỉnh: quản lý mở hai phiên 1-A và 1-B trên cùng một bàn vật lý, khách quét QR có hạn để xem menu và xác nhận đơn, phục vụ có quyền đặt hộ, bếp nhận đơn và cập nhật trạng thái, checkout thu hồi quyền đặt món của từng phiên. [desc]

## Target Customer

- Một quán chưa xác định; vì vậy tên, logo và thông tin của quán phải cấu hình được trong màn hình cài đặt của giao diện quản lý. [Q2] [desc]
- Bản demo chỉ phục vụ một quán; thiết kế không được cản trở việc mở rộng ra nhiều quán sau này. [Q12]
- Người hưởng lợi trực tiếp trong ca phục vụ: khách tại bàn (tự xem menu và đặt món qua QR), nhân viên phục vụ (đặt hộ khi khách cần), bếp (nhận đơn và cập nhật trạng thái), quản lý (mở phiên và checkout). [desc]

## Success Metrics

Hiệu năng không phải yếu tố quyết định; yếu tố quyết định là sự ổn định, tiện lợi, dễ dùng và chính xác. [Q4]

| Chỉ số | Tiêu chí đạt | Source |
|---|---|---|
| Chính xác và ổn định | Kịch bản một ca phục vụ (mở 1-A và 1-B → khách đặt món qua QR → phục vụ đặt hộ → bếp cập nhật trạng thái → checkout từng phiên) chạy 3 lần liên tiếp không lỗi; mọi món đúng phiên, đúng số lượng, đúng tổng tiền | [Q11] |
| Dễ dùng | Khách lần đầu quét QR đặt được món đầu tiên mà không cần nhân viên hướng dẫn | [Q11] |
| Realtime ổn định | Khi mất kết nối rồi kết nối lại, màn hình bếp và màn hình khách tự cập nhật đúng trạng thái, không mất và không nhân đôi đơn | [Q11] |
| Thu hồi quyền | Sau checkout, phiên đó không còn quyền đặt món | [desc] |

- Phần realtime dùng Server-Sent Events (SSE). [Q4] [desc]

## Initiative Trigger

- Mục tiêu là hỗ trợ quán kinh doanh, giảm công việc của nhân viên, hỗ trợ đặt bàn và gọi món, và sau này có thể mở rộng ra cho nhiều quán khác nhau. [Q3]

## Initial Scope Signal

- Phạm vi workflow (workflow-selected): `mvp`. [scope]

- Ranh giới sản phẩm do người yêu cầu xác nhận cho bản đầu tiên được liệt kê trong bảng dưới. [Q5] [Q6] [Q7] [Q10] [Q13]

| Hạng mục | Bản đầu tiên | Source |
|---|---|---|
| Ca phục vụ hoàn chỉnh trên màn hình đặt món tại bàn (hai phiên 1-A/1-B, QR có hạn, đặt hộ, bếp cập nhật trạng thái, checkout) | Trong phạm vi | [desc] |
| Cài đặt quán cơ bản: tên, logo, thông tin liên hệ | Trong phạm vi | [Q5] |
| Checkout: đóng phiên, hiển thị tổng tiền của phiên, thu hồi quyền đặt món | Trong phạm vi | [Q6] |
| Giao diện chỉ tiếng Anh | Trong phạm vi | [Q13] |
| Nền repo, môi trường local và kiểm tra CI, chuẩn bị song song với làm rõ nghiệp vụ | Trong phạm vi | [desc] |
| Kho và nguyên liệu, đặt chỗ trước, SSO, thiết bị tại quán, cấu hình quán nâng cao (ngôn ngữ hiển thị, quảng cáo khi không hoạt động, phân quyền người dùng), AI tư vấn | Ngoài bản đầu — giữ trong backlog có thứ tự | [desc] [Q5] [Q10] |
| Thanh toán trực tuyến (cổng thanh toán, ví điện tử) | Ngoài bản đầu | [Q7] [Q10] |

## Assumptions & Open Questions

None.
