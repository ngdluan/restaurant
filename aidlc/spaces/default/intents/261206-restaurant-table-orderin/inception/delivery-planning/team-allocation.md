# Phân công thực hiện

Căn cứ: [yêu cầu](../requirements-analysis/requirements.md), [câu chuyện](../user-stories/stories.md), [giao diện](../refined-mockups/mockups.md), [thành phần](../domain-design/components.md), [phần việc](../units-generation/unit-of-work.md), [phụ thuộc](../units-generation/unit-of-work-dependency.md), [ánh xạ](../units-generation/unit-of-work-story-map.md), [hợp đồng](../contract-design/contract-summary.md) và [cách làm](../practices-discovery/team-practices.md).

Một **Bolt** là một đợt xây dựng có kết quả chạy được. Mỗi Bolt dự kiến do kỹ sư phát triển AI thực hiện, với người dùng duyệt các điểm đã thống nhất.

| Bolt | Phần | Người thực hiện dự kiến | Người duyệt |
|---|---|---|---|
| 1 | U1 | aidlc-developer-agent | Người dùng duyệt lát cắt chạy thật |
| 2 | U2 | aidlc-developer-agent | Người dùng theo điểm review |
| 3 | U3 | aidlc-developer-agent | Người dùng theo điểm review |
| 4 | U4 | aidlc-developer-agent | Người dùng theo điểm review |
| 5 | U5 | aidlc-developer-agent | Người dùng duyệt ca thử local |

Không giả định có nhóm hay tài khoản hạ tầng đã được chỉ định. Trách nhiệm cấp môi trường HTTPS và nền tảng CI sẽ được xác định nếu các phần backlog đó được đưa vào thực hiện.
