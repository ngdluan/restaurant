# Phụ thuộc giữa các Unit

```yaml
units:
  - name: u1-walking-skeleton
    kind: service
    depends_on: []
  - name: u2-staff-shop-floor
    kind: service
    depends_on: [u1-walking-skeleton]
  - name: u3-menu-catalog
    kind: service
    depends_on: [u1-walking-skeleton]
  - name: u4-sessions-cart
    kind: service
    depends_on: [u1-walking-skeleton]
  - name: u5-kitchen-waiter
    kind: service
    depends_on: [u1-walking-skeleton, u3-menu-catalog, u4-sessions-cart]
  - name: u6-checkout-complete
    kind: service
    depends_on: [u4-sessions-cart, u5-kitchen-waiter]
  - name: u7-recommendations
    kind: service
    depends_on: [u3-menu-catalog]
  - name: u8-ai-assistant
    kind: service
    depends_on: [u3-menu-catalog]
```

Đồ thị không có vòng. U1 là lát cắt đầu-cuối tích hợp (walking skeleton): mọi Unit khác phụ thuộc vào nó, trực tiếp hoặc qua U3, U4, U5.

```mermaid
graph TD
  U1[u1-walking-skeleton] --> U2[u2-staff-shop-floor]
  U1 --> U3[u3-menu-catalog]
  U1 --> U4[u4-sessions-cart]
  U1 --> U5[u5-kitchen-waiter]
  U3 --> U5
  U4 --> U5
  U4 --> U6[u6-checkout-complete]
  U5 --> U6
  U3 --> U7[u7-recommendations]
  U3 --> U8[u8-ai-assistant]
```

Bản chữ (khi không hiện được sơ đồ):
- U1 không phụ thuộc Unit nào.
- U2, U3, U4 phụ thuộc U1.
- U5 phụ thuộc U1, U3 và U4.
- U6 phụ thuộc U4 và U5.
- U7 và U8 phụ thuộc U3.

## Lý do từng cạnh

| Cạnh | Lý do |
|---|---|
| U1 → U2, U3, U4, U5 | U1 tạo monorepo, schema gốc (gồm lược đồ hủy), ApiLayer, Realtime, các khối ở mức tối thiểu; Unit sau mở rộng các khối đó |
| U3 → U5 | W1 bật Sold out qua API MenuCatalog của U3; đặt hộ cần thẻ món đầy đủ |
| U4 → U5 | U5 gọi `requestCancel` do U4 viết khi nhân viên gửi yêu cầu hủy (R-03) |
| U4 → U6 | Checkout đóng các yêu cầu hủy do khách tạo ở U4 thành "superseded by checkout" (R-04) |
| U5 → U6 | Take away, Cancel trong checkout dựa vào quy tắc lùi, Remake, duyệt hủy của U5 |
| U3 → U7 | Gợi ý dựa trên Best Pick, Hidden, Sold out của U3 |
| U3 → U8 | Tool AI đọc menu và nguyên liệu đủ trường (M6) của U3; "Fill with AI" nằm trong form M5 |

## Điểm tích hợp

| Điểm | Unit cung cấp | Unit dùng | Hình thức |
|---|---|---|---|
| Hợp đồng HTTP, sự kiện SSE | U1 (`packages/contracts`) | Tất cả | Schema TypeBox, client Eden Treaty |
| Xác thực, kiểm quyền (ApiLayer) | U1 | Tất cả | Middleware Elysia, `actor.role` |
| Bus sự kiện, kênh SSE | U1 (Realtime) | U4, U5, U6, U7 | Phát sau commit, epoch + số thứ tự |
| Transaction `tx` xuyên khối | U1 | U4, U5, U6 | Truyền `tx` (ADR-011) |
| Hàm hủy của KitchenWorkflow | U1 (lược đồ, `cancelItem`, chữ ký), U4 (`requestCancel`), U5 (`decideCancel`) | U5, U6 | Hàm của khối, không đọc bảng trực tiếp |
| API Sold out | U3 | U5 (W1) | Lệnh MenuCatalog |
| Theme, logo quán | U2 (ShopProfile) | Mọi màn | Token theme trong `packages/ui` |
| Thẻ món đầy đủ | U3 | U4 (C1w), U5 (đặt hộ), U7 | Component trong `apps/web` |

## Nhóm làm song song (Q4)

| Nhóm | Unit | Điều kiện |
|---|---|---|
| 0 | U1 | Đi riêng, người làm xác nhận lát cắt chạy được |
| 1 | U2, U3, U4 | Sau khi U1 được xác nhận |
| 2 | U5, U7, U8 | U7, U8 sau khi U3 xong; U5 sau khi cả U3 và U4 xong |
| 3 | U6 | Sau khi U4 và U5 xong |

Nhóm chỉ cho biết Unit nào có thể chạy song song. Thứ tự giao và Bolt do Delivery Planning quyết định.

## Rủi ro va chạm

- U4 và U5 cùng sửa KitchenWorkflow. Cách giảm: mỗi hàm hủy có đúng một Unit viết thân (U1 `cancelItem`, U4 `requestCancel`, U5 `decideCancel`), lược đồ đã có từ U1, và U5 chạy sau U4 nên hai Unit không sửa song song.
- U2, U3, U4 cùng chạm `apps/web` (header, routes). Cách giảm: route tách theo thư mục màn, header nhận props từ ShopProfile.
