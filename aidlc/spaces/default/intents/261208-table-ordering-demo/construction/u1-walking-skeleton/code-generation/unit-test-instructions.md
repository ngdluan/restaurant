# Hướng dẫn chạy test — U1 `u1-walking-skeleton`

## Bộ chạy và cấu hình

- **Bộ chạy:** `bun test` có sẵn trong Bun, không cần thêm thư viện. Cấu hình chung đặt trong `bunfig.toml` ở gốc repo, mục `[test]`: thời gian chờ mỗi test 10 giây, `preload` tới `test/setup.ts`.
- **Sẵn sàng:** Step 2 của plan tạo `packages/core/test/smoke.test.ts`, để lệnh bên dưới chạy được trước test thật đầu tiên.
- **Phương pháp:** test-after. Với mỗi lớp, viết phần cài đặt trước, rồi viết và chạy test của lớp đó.
- **Strategy Standard:** 5–8 test cho mỗi khối, cộng test integration ở ranh giới ApiLayer, idempotency và SSE, và một e2e lát cắt.

## Lệnh chạy test của Unit này

Chạy từ gốc repo:

```bash
bun test packages/core/test packages/db/test apps/server/test apps/web/test scripts/test
```

Chỉ chạy e2e lát cắt (3 lượt):

```bash
bun test apps/server/test/e2e/skeleton.test.ts
```

Các đường dẫn trên chỉ chứa test của U1. Các Unit sau thêm test vào thư mục con riêng của chúng, nên lệnh này không chạy lại test của Unit khác. Unit sau cần lọc thêm thì dùng `--test-name-pattern 'U1 '`: mọi `describe` của U1 bắt đầu bằng `U1 `.

## Mục tiêu mức phủ

- **Không có sàn mức phủ.** team.md bỏ sàn 80% mặc định của phạm vi `mvp` (Q5 của Practices Discovery), nên cấu hình test không đặt ngưỡng phủ.
- Muốn xem mức phủ thì chạy riêng: `bun test --coverage packages/core/test packages/db/test apps/server/test apps/web/test scripts/test`. Kết quả chỉ để tham khảo.
- Ưu tiên kiểm các quy tắc nghiệp vụ và tiêu chí thành công (team.md):
  - từ chối 100% thao tác ghi sau checkout;
  - nối lại SSE không mất và không trùng đơn;
  - gửi trùng không tạo bản ghi mới;
  - tính tổng tiền;
  - mã QR một lần và hết hạn;
  - xung đột trạng thái món;
  - bảng phân quyền.

## Giả lập và thay thế

- **Đồng hồ:** `packages/core/src/clock.ts` nhận một `Clock` truyền vào. Test dùng `FakeClock` để kiểm các mốc 15 phút (QR), 12 giờ (phiên đăng nhập), 1 phút (giới hạn đăng nhập), 15 giây (`ping`), và 00:00 UTC+7.
- **Ngẫu nhiên:** sinh token qua một hàm truyền vào được; test dùng giá trị cố định khi cần so khớp.
- **Cơ sở dữ liệu:** không giả lập. Mỗi file test mở SQLite trong bộ nhớ (`:memory:`) hoặc file tạm trong thư mục tạm của hệ điều hành, rồi chạy migration thật. Test WAL và `synchronous=FULL` cần file thật nên dùng file tạm.
- **HTTP:** test integration gọi `app.handle(new Request(...))` của Elysia, không mở cổng. Test e2e và SSE mở máy chủ trên cổng ngẫu nhiên của `localhost`.
- **Header:** mọi yêu cầu ghi trong test đặt `Origin` khớp `ALLOWED_ORIGINS` của cấu hình test.
- **AI:** không có ở U1. Spike S2 và S3 không nằm trong bộ test.

## Dữ liệu test

- `packages/core/test/fixtures.ts` dựng dữ liệu thử: 4 tài khoản (Kitchen, Manager, Waiter, SuperAdmin), 2 bàn, 6 món có dấu kèm tên tiếng Anh, ví dụ "Phở Bò (Beef Pho)".
- Đây là dữ liệu giả, không dùng dữ liệu khách thật (project.md).
- Mật khẩu test được đặt trong `test/setup.ts` bằng biến môi trường giả `SEED_STAFF_PASSWORD=test-only-password`. Giá trị này không phải bí mật thật và không được dùng ngoài test.
- Mỗi test tự tạo dữ liệu của mình; không test nào phụ thuộc thứ tự chạy.
