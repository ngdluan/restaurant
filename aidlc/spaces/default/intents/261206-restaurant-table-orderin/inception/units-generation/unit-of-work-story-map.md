# Ánh xạ câu chuyện vào phần việc

Nguồn: [thành phần](../domain-design/components.md), [quyết định](../domain-design/decisions.md), [yêu cầu](../requirements-analysis/requirements.md), [câu chuyện](../user-stories/stories.md), [màn hình](../refined-mockups/mockups.md) và [tương tác](../refined-mockups/interaction-spec.md).

| Story | Unit ID | Directory | Phần thực hiện |
|---|---|---|---|
| US1.1 | U1; U2 | u1-integrated-slice; u2-session-access | Một phiên trong U1; hai phiên và kiểm tra quyền trong U2. |
| US1.2 | U1; U2 | u1-integrated-slice; u2-session-access | QR cơ bản trong U1; hết hạn và cách ly phiên trong U2. |
| US2.1 | U1; U3 | u1-integrated-slice; u3-service-workflow | Menu/giỏ cơ bản trong U1; tìm kiếm và bật/tắt món trong U3. |
| US2.2 | U1; U4 | u1-integrated-slice; u4-checkout | Gửi một đơn trong U1; nhất quán gửi lại và khóa checkout trong U4. |
| US2.3 | U3 | u3-service-workflow | Màn chọn phiên và đặt hộ. |
| US3.1 | U1; U3 | u1-integrated-slice; u3-service-workflow | Bếp nhận SSE trong U1; trạng thái từng món và phục hồi trong U3. |
| US3.2 | U3 | u3-service-workflow | Phục vụ xác nhận giao từng món và khách theo dõi. |
| US4.1 | U4 | u4-checkout | Khóa/hủy checkout và kiểm tra quyền. |
| US4.2 | U4 | u4-checkout | Tổng kết, xử lý từng món và duyệt checkout. |
| US5.1 | U5 | u5-venue-and-trial | Cài đặt nhận diện quán. |
| US5.2 | U1; U5 | u1-integrated-slice; u5-venue-and-trial | Lệnh local/CI-ready trong U1; HTTPS và kiểm tra trọn ca trong U5. |

Mỗi đơn vị hoàn thành phần được giao cùng kiểm thử. Các câu chuyện trải qua nhiều đơn vị được kiểm thử theo phần trách nhiệm tương ứng và kiểm tra trọn luồng ở U5, trên hai app web và API.
