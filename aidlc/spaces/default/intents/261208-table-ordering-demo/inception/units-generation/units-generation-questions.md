# Kế hoạch chia Unit và câu hỏi — Units Generation

Đầu vào:
- `components.md`: 13 khối, ApiLayer, ràng buộc một tiến trình;
- `decisions.md`: ADR-001 tới ADR-011;
- `requirements.md`, `stories.md` (27 story);
- `mockups.md`, `interaction-spec.md`;
- `team-practices.md`: walking skeleton bật; lát cắt đầu-cuối làm trước.

## Những điều đã cố định, không hỏi lại

- Mọi khối nghiệp vụ và Realtime chạy trong **một tiến trình máy chủ** và dùng **một file SQLite** (ADR-011).
- **Unit đầu tiên** là lát cắt đầu-cuối tối thiểu: đăng nhập → mở phiên + QR → khách đặt món → bếp cập nhật qua SSE → checkout. Unit này gồm ApiLayer.
- Bước này chỉ vẽ **ai phụ thuộc ai**. Thứ tự làm và đường găng thuộc về Delivery Planning.

## Q1. [Kiến trúc] Chia Unit theo cách nào?

A. **Theo lát cắt tính năng**, mỗi Unit chạy được từ đầu tới cuối. Mỗi Unit gồm phần máy chủ (các khối liên quan) và các màn của nó, khoảng 8 Unit:
   1. U1 lát cắt đầu-cuối (bản mỏng của các khối cốt lõi, kèm màn S1, M1, M2, C1, C3, C4, K1, M3);
   2. U2 tài khoản, cài đặt quán, bàn;
   3. U3 quản lý menu và nguyên liệu;
   4. U4 phiên và giỏ đầy đủ (QR mời, tranh chấp giỏ, hủy món của khách);
   5. U5 bếp và phục vụ đầy đủ (lùi, Remake, yêu cầu hủy, W1, đặt hộ);
   6. U6 checkout đầy đủ;
   7. U7 gợi ý (Should);
   8. U8 AI (Should/Could).
B. **Theo lớp:** các Unit máy chủ (khối) tách khỏi các Unit giao diện (màn)
C. **Mỗi khối một Unit:** 13 Unit máy chủ, cộng các Unit giao diện
X. Other (please specify)

[Answer]: A. Theo lát cắt tính năng

## Q2. [Kiến trúc] Ứng dụng web và máy chủ API chạy thế nào?

A. **Hai app trong monorepo, chạy chung một tiến trình khi chạy thật:**
   - `apps/server`: Elysia, gồm ApiLayer, mọi khối và SSE;
   - `apps/web`: TanStack Start, gồm mọi màn;
   - khi chạy thật, server Elysia phục vụ luôn bản build của web, nên chỉ một tiến trình và một cổng đi qua Cloudflare tunnel;
   - khi phát triển, chạy hai dev server.
B. **Hai tiến trình riêng khi chạy thật:** web (TanStack Start SSR) và API (Elysia), có reverse proxy hoặc hai đường tunnel
C. **Elysia gắn vào trong server của TanStack Start**, một app duy nhất
X. Other (please specify)

[Answer]: A dùng turborepo để tạo

## Q3. [Kiến trúc] Hợp đồng giữa phần web và phần máy chủ dùng chung thế nào?

A. **Package `packages/contracts`:** chứa schema (TypeBox/zod) của request, response và sự kiện SSE, dùng chung cho cả hai bên. Web gọi API bằng client có kiểu (Eden Treaty của Elysia), nên sai kiểu bị bắt lúc type-check
B. **Sinh OpenAPI** từ Elysia rồi sinh client cho web
C. Mỗi bên tự khai báo kiểu, kiểm bằng test
X. Other (please specify)

[Answer]: A. packages/contracts + Eden

## Q4. [Giao hàng] Các Unit không phụ thuộc nhau có được làm song song không?

A. **Có.** Sau U1, các Unit độc lập (ví dụ U2, U3, U4) được làm song song, mỗi Unit trong một bản sao dự án riêng, rồi gộp lại. Phải giữ ranh giới khối để ít xung đột
B. **Không.** Làm tuần tự từng Unit; DAG chỉ để tham khảo
X. Other (please specify)

[Answer]: A. Có

## Consolidated Summary Confirmation

Does this all look correct before I generate the artifact?

**Cách chạy (Q2, Q3):**
- Monorepo dùng Bun workspaces và **Turborepo** để chạy các tác vụ: build, lint, type-check, test.
- Cấu trúc:
  - `apps/server`: Elysia, gồm ApiLayer, 13 khối và SSE;
  - `apps/web`: TanStack Start, gồm mọi màn;
  - `packages/contracts`: schema request, response và sự kiện SSE;
  - `packages/ui`: component shadcn.
- Khi chạy thật, Elysia phục vụ luôn bản build của web: một tiến trình, một cổng, đi qua Cloudflare tunnel.
- Web gọi API bằng Eden Treaty có kiểu.

**8 Unit theo lát cắt tính năng (Q1).** Mỗi Unit gồm phần máy chủ và các màn của nó, kind là `service`.

| Unit | Nội dung | Phụ thuộc |
|---|---|---|
| U1 `u1-walking-skeleton` | Lát cắt đầu-cuối: dựng monorepo, SQLite/Drizzle, ApiLayer, đăng nhập, dữ liệu mẫu, mở phiên + QR, menu điện thoại, giỏ chung cơ bản, gửi đơn, History, bảng bếp cơ bản, SSE kèm nối lại, checkout cơ bản | — |
| U2 `u2-staff-shop-floor` | Tài khoản và vai trò (A1), phiên đăng nhập hết hạn, cài đặt quán (M8), thiết lập bàn (M7) | U1 |
| U3 `u3-menu-catalog` | Quản lý menu, nhóm món, ảnh, Hidden/Sold out (M4, M5), giảm giá/kcal/Best Pick, nguyên liệu (M6) | U1 |
| U4 `u4-sessions-cart` | QR mời (C7), các góc của QR, giỏ có version và tranh chấp, xóa dòng, khách hủy món New và gửi yêu cầu hủy, bố cục màn rộng (C1w), tìm món | U1 |
| U5 `u5-kitchen-waiter` | Lùi trạng thái, Remake, duyệt yêu cầu hủy, kéo thả trên K1; W1, đặt hộ, Mark served, bật Sold out; W2 (Could) | U1, U3 |
| U6 `u6-checkout-complete` | Checkout khi còn món chưa phục vụ (Take away/Cancel/Wait), kiểm danh sách đã đổi | U5 |
| U7 `u7-recommendations` | Most Ordered, Often ordered together (Should) | U3 |
| U8 `u8-ai-assistant` | Trợ lý AI dùng ADK (C5), giọng nói (Could), AI điền form món (Could) | U3 |

**Làm song song (Q4):**
- Sau U1, các Unit không phụ thuộc nhau được làm song song: U2, U3, U4; sau U3 thì U5, U7, U8.
- Thứ tự làm thật do Delivery Planning quyết định.

- Looks correct
- Request changes

[Answer]: Looks correct
