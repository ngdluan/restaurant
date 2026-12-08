# Phụ thuộc giữa các phần việc

Nguồn: [thành phần](../domain-design/components.md), [quyết định](../domain-design/decisions.md), [yêu cầu](../requirements-analysis/requirements.md), [câu chuyện](../user-stories/stories.md), [màn hình](../refined-mockups/mockups.md) và [tương tác](../refined-mockups/interaction-spec.md).

```yaml
units:
  - name: u1-integrated-slice
    kind: service
    depends_on: []
  - name: u2-session-access
    kind: service
    depends_on: [u1-integrated-slice]
  - name: u3-service-workflow
    kind: service
    depends_on: [u1-integrated-slice, u2-session-access]
  - name: u4-checkout
    kind: service
    depends_on: [u1-integrated-slice, u2-session-access, u3-service-workflow]
  - name: u5-venue-and-trial
    kind: service
    depends_on: [u1-integrated-slice, u2-session-access, u3-service-workflow, u4-checkout]
```

U1 là lát cắt tích hợp có thể chạy trước các phần khác bằng dữ liệu mẫu. Những phần sau phát triển trên hai app chung trong Turborepo và sử dụng giao diện hoặc hợp đồng của các phần phụ thuộc. Không có cặp phần việc độc lập trong DAG này; việc chuẩn bị lệnh và làm rõ nghiệp vụ có thể tiến hành song song mà không coi là một phần mã độc lập.

| Ranh giới | Trao đổi |
|---|---|
| U1 → U2 | Quyền phiên và route tablet mở rộng từ lát cắt một phiên. |
| U2 → U3 | Quyền nhân viên, quyền khách và danh tính phiên cho đặt hộ và bếp. |
| U3 → U4 | Trạng thái từng suất và quyền thao tác cho xử lý checkout. |
| U4 → U5 | Luồng hoàn chỉnh để nghiệm thu cùng nhận diện quán. |

Mũi tên trong bảng mô tả dữ liệu hoặc khả năng được cung cấp, không quy định thứ tự kinh tế ngoài các phụ thuộc đã liệt kê.
