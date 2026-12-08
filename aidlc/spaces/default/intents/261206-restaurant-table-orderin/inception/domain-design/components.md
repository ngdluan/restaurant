# Danh mục thành phần nghiệp vụ

Cơ sở: [yêu cầu](../requirements-analysis/requirements.md), [câu chuyện](../user-stories/stories.md), [cách làm](../practices-discovery/team-practices.md) và [quyết định checkout](./domain-design-questions.md). Các tên sau là ranh giới logic; nơi chạy và đóng gói sẽ được quyết định sau.

```yaml
{
  "components": [
    {
      "name": "Access",
      "summary": "Xác thực và quyền nhân viên",
      "behaviour": "Kiểm tra quyền thao tác, không cấp quyền ngoài vai trò được cấp.",
      "responsibilities": [
        "Quản lý danh tính và quyền nhân viên mẫu"
      ],
      "depends_on": [],
      "entities": [
        {
          "name": "StaffAccount",
          "identifier": "id",
          "attributes": [
            "id",
            "role",
            "permissions"
          ]
        }
      ],
      "dependents": [
        {
          "component": "Venue",
          "interaction": "Kiểm tra quyền sửa nhận diện"
        },
        {
          "component": "Menu",
          "interaction": "Kiểm tra quyền thay đổi món"
        },
        {
          "component": "Sessions",
          "interaction": "Kiểm tra quyền nhân viên"
        },
        {
          "component": "Orders",
          "interaction": "Kiểm tra quyền nhân viên và bếp"
        },
        {
          "component": "Experience",
          "interaction": "Đăng nhập và hiển thị thao tác theo quyền"
        }
      ],
      "external_dependencies": [
        {
          "name": "SQLite",
          "kind": "database",
          "purpose": "Lưu dữ liệu thuộc phạm vi thành phần"
        }
      ]
    },
    {
      "name": "Venue",
      "summary": "Bàn và nhận diện quán",
      "behaviour": "Cung cấp danh tính bàn vật lý và nhận diện đã lưu.",
      "responsibilities": [
        "Quản lý bàn và thông tin quán"
      ],
      "depends_on": [
        {
          "component": "Access",
          "interaction": "Kiểm tra quyền sửa nhận diện",
          "style": "sync"
        }
      ],
      "entities": [
        {
          "name": "Table",
          "identifier": "id",
          "attributes": [
            "id",
            "label"
          ]
        },
        {
          "name": "VenueProfile",
          "identifier": "id",
          "attributes": [
            "id",
            "name",
            "logo",
            "address",
            "phone"
          ]
        }
      ],
      "dependents": [
        {
          "component": "Sessions",
          "interaction": "Kiểm tra bàn vật lý"
        },
        {
          "component": "Experience",
          "interaction": "Hiển thị thông tin quán và bàn"
        }
      ],
      "external_dependencies": [
        {
          "name": "SQLite",
          "kind": "database",
          "purpose": "Lưu dữ liệu thuộc phạm vi thành phần"
        }
      ]
    },
    {
      "name": "Menu",
      "summary": "Danh mục mẫu và khả năng đặt",
      "behaviour": "Cung cấp món và trạng thái có thể đặt; chỉ quản lý có quyền mới thay đổi.",
      "responsibilities": [
        "Quản lý món mẫu và tình trạng nhận đặt"
      ],
      "depends_on": [
        {
          "component": "Access",
          "interaction": "Kiểm tra quyền thay đổi món",
          "style": "sync"
        }
      ],
      "entities": [
        {
          "name": "MenuItem",
          "identifier": "id",
          "attributes": [
            "id",
            "name",
            "description",
            "price",
            "available",
            "category"
          ]
        }
      ],
      "dependents": [
        {
          "component": "Orders",
          "interaction": "Kiểm tra món được đặt và giá"
        },
        {
          "component": "Experience",
          "interaction": "Hiển thị menu"
        }
      ],
      "external_dependencies": [
        {
          "name": "SQLite",
          "kind": "database",
          "purpose": "Lưu dữ liệu thuộc phạm vi thành phần"
        }
      ]
    },
    {
      "name": "Sessions",
      "summary": "Phiên phục vụ và quyền khách",
      "behaviour": "Mở các phiên độc lập trên bàn, cấp QR 30 phút, khóa khi checkout và khôi phục quyền đã cấp nếu hủy checkout.",
      "responsibilities": [
        "Quản lý vòng đời phiên, QR và quyền khách"
      ],
      "depends_on": [
        {
          "component": "Venue",
          "interaction": "Kiểm tra bàn vật lý",
          "style": "sync"
        },
        {
          "component": "Access",
          "interaction": "Kiểm tra quyền nhân viên",
          "style": "sync"
        }
      ],
      "entities": [
        {
          "name": "ServiceSession",
          "identifier": "id",
          "attributes": [
            "id",
            "tableId",
            "label",
            "status"
          ],
          "references": [
            {
              "entity": "Table",
              "owned_by": "Venue",
              "relationship": "Phiên tham chiếu bàn vật lý"
            }
          ]
        },
        {
          "name": "GuestGrant",
          "identifier": "id",
          "attributes": [
            "id",
            "sessionId",
            "status"
          ]
        },
        {
          "name": "QrCredential",
          "identifier": "id",
          "attributes": [
            "id",
            "sessionId",
            "expiresAt"
          ]
        }
      ],
      "dependents": [
        {
          "component": "Orders",
          "interaction": "Kiểm tra quyền và trạng thái phiên; khóa hoặc kết thúc phiên khi checkout"
        },
        {
          "component": "Experience",
          "interaction": "Nhận quyền phiên và trạng thái"
        }
      ],
      "external_dependencies": [
        {
          "name": "SQLite",
          "kind": "database",
          "purpose": "Lưu dữ liệu thuộc phạm vi thành phần"
        }
      ]
    },
    {
      "name": "Orders",
      "summary": "Đơn, từng món và quyết định checkout",
      "behaviour": "Xác nhận đơn một lần theo phiên, quản lý trạng thái từng món và phương án xử lý món khi checkout. Đóng phiên không xóa các món còn chế biến.",
      "responsibilities": [
        "Quản lý đơn, dòng món và kết quả xử lý checkout"
      ],
      "depends_on": [
        {
          "component": "Sessions",
          "interaction": "Kiểm tra quyền và trạng thái phiên; khóa hoặc kết thúc phiên khi checkout",
          "style": "sync"
        },
        {
          "component": "Menu",
          "interaction": "Kiểm tra món được đặt và giá",
          "style": "sync"
        },
        {
          "component": "Access",
          "interaction": "Kiểm tra quyền nhân viên và bếp",
          "style": "sync"
        }
      ],
      "entities": [
        {
          "name": "Order",
          "identifier": "id",
          "attributes": [
            "id",
            "sessionId",
            "createdAt",
            "status"
          ],
          "references": [
            {
              "entity": "ServiceSession",
              "owned_by": "Sessions",
              "relationship": "Đơn thuộc phiên phục vụ"
            }
          ]
        },
        {
          "name": "OrderItem",
          "identifier": "id",
          "attributes": [
            "id",
            "orderId",
            "menuItemId",
            "quantity",
            "priceSnapshot",
            "status",
            "checkoutDisposition"
          ],
          "references": [
            {
              "entity": "MenuItem",
              "owned_by": "Menu",
              "relationship": "Dòng đơn tham chiếu món đã đặt"
            }
          ]
        },
        {
          "name": "Checkout",
          "identifier": "id",
          "attributes": [
            "id",
            "sessionId",
            "status",
            "approvedBy",
            "total"
          ]
        }
      ],
      "dependents": [
        {
          "component": "Experience",
          "interaction": "Tạo và theo dõi đơn, xử lý checkout"
        }
      ],
      "external_dependencies": [
        {
          "name": "SQLite",
          "kind": "database",
          "purpose": "Lưu dữ liệu thuộc phạm vi thành phần"
        }
      ]
    },
    {
      "name": "Experience",
      "summary": "Trải nghiệm khách và nhân viên",
      "behaviour": "Hiển thị dữ liệu đúng quyền, giỏ, hàng đợi bếp và cập nhật. Sau kết nối lại đồng bộ dữ liệu đã lưu.",
      "responsibilities": [
        "Điều phối tương tác giao diện và cập nhật được phân quyền"
      ],
      "depends_on": [
        {
          "component": "Orders",
          "interaction": "Tạo và theo dõi đơn, xử lý checkout",
          "style": "sync"
        },
        {
          "component": "Sessions",
          "interaction": "Nhận quyền phiên và trạng thái",
          "style": "sync"
        },
        {
          "component": "Menu",
          "interaction": "Hiển thị menu",
          "style": "sync"
        },
        {
          "component": "Venue",
          "interaction": "Hiển thị thông tin quán và bàn",
          "style": "sync"
        },
        {
          "component": "Access",
          "interaction": "Đăng nhập và hiển thị thao tác theo quyền",
          "style": "sync"
        }
      ],
      "entities": [],
      "dependents": [],
      "external_dependencies": [
        {
          "name": "SSE",
          "kind": "other",
          "purpose": "Truyền cập nhật và nối lại"
        }
      ]
    }
  ]
}
```

## Component Diagram

```mermaid
graph TD
  Access["Access"]
  Venue["Venue"]
  Menu["Menu"]
  Sessions["Sessions"]
  Orders["Orders"]
  Experience["Experience"]
  Venue -->|sync| Access
  Menu -->|sync| Access
  Sessions -->|sync| Venue
  Sessions -->|sync| Access
  Orders -->|sync| Sessions
  Orders -->|sync| Menu
  Orders -->|sync| Access
  Experience -->|sync| Orders
  Experience -->|sync| Sessions
  Experience -->|sync| Menu
  Experience -->|sync| Venue
  Experience -->|sync| Access
```

<!-- Text fallback: Experience gọi Orders, Sessions, Menu, Venue và Access. Orders gọi Sessions, Menu và Access. Sessions gọi Venue và Access. Venue và Menu gọi Access. -->

## Component Summary

| Component | Purpose | Depends On | Dependents | Entities Owned |
|---|---|---|---|---|
| Access | Xác thực và quyền nhân viên | — | Venue, Menu, Sessions, Orders, Experience | StaffAccount |
| Venue | Bàn và nhận diện quán | Access | Sessions, Experience | Table, VenueProfile |
| Menu | Danh mục mẫu và khả năng đặt | Access | Orders, Experience | MenuItem |
| Sessions | Phiên phục vụ và quyền khách | Venue, Access | Orders, Experience | ServiceSession, GuestGrant, QrCredential |
| Orders | Đơn, từng món và quyết định checkout | Sessions, Menu, Access | Experience | Order, OrderItem, Checkout |
| Experience | Trải nghiệm khách và nhân viên | Orders, Sessions, Menu, Venue, Access | — | — |

## Entity Ownership

| Entity | Owning Component | Identifier | Attributes | References |
|---|---|---|---|---|
| StaffAccount | Access | id | id, role, permissions | — |
| Table | Venue | id | id, label | — |
| VenueProfile | Venue | id | id, name, logo, address, phone | — |
| MenuItem | Menu | id | id, name, description, price, available, category | — |
| ServiceSession | Sessions | id | id, tableId, label, status | Table |
| GuestGrant | Sessions | id | id, sessionId, status | — |
| QrCredential | Sessions | id | id, sessionId, expiresAt | — |
| Order | Orders | id | id, sessionId, createdAt, status | ServiceSession |
| OrderItem | Orders | id | id, orderId, menuItemId, quantity, priceSnapshot, status, checkoutDisposition | MenuItem |
| Checkout | Orders | id | id, sessionId, status, approvedBy, total | — |

## External Dependencies

| Component | Dependency | Kind | Purpose |
|---|---|---|---|
| Access | SQLite | database | Lưu dữ liệu thuộc phạm vi thành phần |
| Venue | SQLite | database | Lưu dữ liệu thuộc phạm vi thành phần |
| Menu | SQLite | database | Lưu dữ liệu thuộc phạm vi thành phần |
| Sessions | SQLite | database | Lưu dữ liệu thuộc phạm vi thành phần |
| Orders | SQLite | database | Lưu dữ liệu thuộc phạm vi thành phần |
| Experience | SSE | other | Truyền cập nhật và nối lại |

## Rationale

| Thành phần | Lý do tách biệt |
|---|---|
| Access | Danh tính và quyền thay đổi độc lập với đơn. |
| Venue | Bàn vật lý và nhận diện tồn tại ngoài từng ca. |
| Menu | Tình trạng và danh mục món thay đổi độc lập với các đơn đã ghi. |
| Sessions | QR, quyền khách và vòng đời phiên có cùng ranh giới thu hồi. |
| Orders | Trạng thái từng món và quyết định checkout cần đối chiếu với đơn đã gửi. |
| Experience | Trình bày và đồng bộ cho nhiều vai trò, không sở hữu dữ liệu nghiệp vụ. |

### Lựa chọn ranh giới

- Phương án A: quyền khách thuộc Sessions, đơn và quyết định checkout thuộc Orders. Ưu điểm: phiên quản lý độc lập với bàn, đơn tiếp tục được bếp xử lý sau checkout. Đổi lại cần phối hợp khóa phiên và ghi đơn nhất quán.
- Phương án B: gộp phiên và đơn thành một thành phần. Ưu điểm: một ranh giới giao dịch dễ hình dung. Đổi lại quyền QR, vòng đời đơn và thay đổi menu kém độc lập.
- Đề xuất A vì quyền phiên và đơn có vòng đời khác nhau. Có thể gộp về sau mà giữ nguyên khái niệm dữ liệu.

### Điểm cần chốt tiếp

Đối với món mang về, cách báo bếp và điều kiện nhân viên đánh dấu bàn giao chưa được xác định. Đối với lựa chọn chờ, bếp tiếp tục xử lý sau checkout; khách không có quyền đặt thêm. Chi tiết quyết định từng món, số lượng một phần, tính tiền và xử lý lỗi sẽ được đặc tả và duyệt trong Functional Design.

Một giao dịch hoặc cơ chế tương đương phải giữ nhất quán giữa khóa phiên, xác nhận đơn và checkout, kể cả yêu cầu đến đồng thời. SSE chỉ thông báo thay đổi; dữ liệu đã lưu là nguồn đồng bộ khi kết nối lại.
