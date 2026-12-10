# Hướng dẫn test tích hợp — table-ordering-demo (Test Strategy: Standard)

Phạm vi: các ranh giới giữa Unit và giữa các tầng (`contracts` ↔ `core` ↔ `db` ↔ `server` ↔ `web`). Test đơn vị của từng Unit nằm trong `construction/u*/code-generation/unit-test-instructions.md`; tài liệu này không lặp lại chúng.

## 1. Bộ chạy và cấu hình

- Bộ chạy: `bun test` (có sẵn trong Bun), cấu hình ở `bunfig.toml` mục `[test]`: timeout 10 giây mỗi test, `preload` = `test/setup.ts` (đặt biến môi trường giả, không đọc `.env`).
- Phương pháp: test-after (team.md). Test viết sau từng lớp.
- Không có sàn mức phủ (team.md, Q5). Không đặt ngưỡng trong cấu hình.

## 2. Lệnh chạy

```bash
# Toàn bộ (cũng là bước test của `bun run verify`)
bun run test

# Chỉ test tích hợp HTTP/SSE/DB phía máy chủ
bun test apps/server/test packages/db/test

# Chỉ e2e (máy chủ thật trên cổng ngẫu nhiên của localhost, Bun.serve)
bun test apps/server/test/e2e

# Một Unit: mọi `describe` của U1 bắt đầu bằng "U1 "; các Unit sau dùng tiền tố tương tự
bun test --test-name-pattern 'U1 '
```

## 3. Ranh giới được kiểm

| Ranh giới | Nội dung | Test chính |
|---|---|---|
| ApiLayer (U1) | Giới hạn body 64 KB, header bảo mật, kiểm `Origin`, cookie, `x-roles`, TypeBox, idempotency | `apps/server/test/{api,body-limit,idempotency,pipeline-routes}.test.ts` |
| `writeTx` + SSE | Sự kiện chỉ phát sau commit, `seq` theo kênh, `epoch`, snapshot, heartbeat 15 giây | `apps/server/test/{realtime,realtime-revoke}.test.ts`, `packages/db/test/connection.test.ts` |
| Client nối lại SSE | Bỏ sự kiện cũ/trùng, `epoch` khác thì tải lại, backoff 1-2-4-8-10 giây, sự kiện `online` nối ngay (EventSource giả chạy trong Node, không phải trình duyệt) | `apps/web/test/{realtime-merge,u5-merge,merge,c1-realtime}.test.ts*` |
| Quản trị (U2, U3) | Tài khoản, bàn, logo, menu, ảnh món, tải lên, `nameKey` | `apps/server/test/{admin-routes,uploads,menu-routes,menu-purge,menu-sse,menu-admin-log}.test.ts`, `packages/db/test/{table-keys,name-keys,migration-0002,migration-0003}.test.ts` |
| Phiên và giỏ (U4) | Mã mời một lần, giỏ chia sẻ, gửi đơn atomic, yêu cầu hủy, giới hạn tốc độ | `apps/server/test/{sessions,join-race,cart-routes,cancel-routes,rate-limit,u4-sse,u4-after-checkout}.test.ts` |
| Bếp, phục vụ (U5) | Chuyển/lùi/Remake, quyết định hủy, kênh `kitchen` và `staff`, giới hạn 240 lượt/phút | `apps/server/test/{kitchen-routes,kitchen-cancel,kitchen-sse,kitchen-rate-limit,u5-perf}.test.ts` |
| Checkout (U6) | Preview, quyết định Take away/Cancel/Wait, `ORDER_CHANGED`, rollback, từ chối 100% thao tác ghi sau checkout | `apps/server/test/{checkout,checkout-routes,checkout-race,after-checkout-matrix}.test.ts`, `packages/core/test/checkout-*.test.ts` |
| Gợi ý (U7) | Most Ordered, "often ordered together", bộ nhớ đệm, số truy vấn | `apps/server/test/{recommendations-routes,u7-perf,u7-config}.test.ts` |
| Trợ lý AI (U8) | Chuỗi DeepSeek → Google, timeout, hạn mức, chống chèn chỉ dẫn, cô lập lỗi khỏi đường đặt món. Dùng `FakeProvider`, không gọi API thật | `apps/server/test/{ai-routes,ai-adapters,ai-failure-isolation,u8-config}.test.ts`, `packages/core/test/ai-*.test.ts` |
| Lát cắt đầu-cuối | Đăng nhập → mở phiên + QR → đặt món → bếp → checkout, 3 lượt trên cơ sở dữ liệu mới; ca đầy đủ (`shift`) | `apps/server/test/e2e/{skeleton,shift,admin,menu,web}.test.ts` |
| Công cụ | `latency-report`, `scan-secrets`, `db-migrate`, `seed-large-menu` | `scripts/test/*.test.ts` |

Lưu ý phạm vi bằng chứng: test web dùng `renderToStaticMarkup` hoặc EventSource giả trong Node, không có DOM, không có hook runner. Đây là bằng chứng tích hợp, không phải bằng chứng trình duyệt thật.

## 4. Dữ liệu và môi trường test

- Cơ sở dữ liệu: SQLite `:memory:` hoặc file tạm, chạy migration thật; không giả lập. `verify-isolation.test.ts` chứng minh `data/` thật không bị đụng.
- Đồng hồ: `FakeClock` (QR 15 phút, phiên 12 giờ, ping 15 giây, 00:00 UTC+7). AI: `FakeProvider` (treo, lỗi, rỗng, chèn chỉ dẫn).
- Dữ liệu: `packages/core/test/fixtures.ts`, `fixtures/assistant-attacks.ts`. Chỉ dữ liệu thử, không có dữ liệu khách thật (project.md, Forbidden).
- Mỗi test tự dựng dữ liệu của mình, không phụ thuộc thứ tự.

## 5. Mức phủ kỳ vọng

- Không có sàn (team.md). Mức phủ chỉ để tham khảo: `bun test --coverage packages/contracts/test packages/core/test packages/db/test packages/ui/test apps/server/test apps/web/test scripts/test`. Stage này không chạy lệnh đó.
- Ưu tiên (team.md): từ chối 100% thao tác ghi sau checkout; SSE nối lại không mất và không nhân đôi đơn; gửi trùng không tạo bản ghi mới; tổng tiền; mã QR một lần và hết hạn; xung đột trạng thái món; bảng phân quyền.

## 6. Kiểm tay còn lại (không thuộc `bun run verify`)

Các mục sau cần máy chủ đang chạy, trình duyệt thật hoặc khoá thật. Chúng nằm trong Target Verification Matrix với verdict `Unverified`.

1. **Tải và độ trễ.** `cp .env.example .env`, `bun run seed -- --sample-orders`, `bun run demo` (log vào `logs/`). Ở cửa sổ khác: `bun scripts/load-demo.ts --minutes 10 --base-url <PUBLIC_BASE_URL>` (thêm `--ai` cho kịch bản trợ lý). Sau đó `bun scripts/latency-report.ts logs/demo-<time>.log`: API p95 ≤ 300 ms, đăng nhập p95 ≤ 1 giây, các dòng riêng của menu, ảnh, AI phải đạt. Không chạy trên `data/` thật có dữ liệu khách.
2. **60 kết nối SSE trong 10 phút** (NFR8.2): `load-demo` ở trên; không rớt kết nối.
3. **Spike S4** (SSE qua Cloudflare named tunnel, hai điện thoại, ≥ 10 phút): làm theo `spikes/RESULTS.md`; ghi kết quả đạt/không đạt vào bảng ở đó.
4. **Spike S2, S3** (Google ADK trên Bun; ADK gọi DeepSeek/Google AI Studio) với khoá thật đặt trong `.env`: chạy các lệnh trong `spikes/RESULTS.md`; không in khoá.
5. **Trình duyệt thật.** Kéo thả K1 (chuột, cảm ứng, bàn phím) và hiệu ứng glow, tìm món C1w, `useTogether` (chờ 300 ms, bỏ kết quả cũ), mở bảng "Ask AI", điều hướng `/c6?reason=closed`, hiển thị Chrome/Edge máy tính và 768 px (NFR11.8), ảnh `loading="lazy"`.
6. **Tài liệu vận hành.** Sao lưu SQLite không kèm `data/uploads/`; dung lượng tối đa 1 GB ảnh món (NFR14.12, NFR8.9).
7. **Lệnh `grep`/`jq` trên log** của `load-demo` (NFR14.24, 14.28, 14.33, 14.39).

## 6b. Không có

Không có test hiệu năng hay bảo mật tách riêng ở mức Standard: `performance-test-instructions.md` và `security-test-instructions.md` chỉ sinh ở Comprehensive. Các kiểm tra tương ứng đã có trong test tích hợp ở trên (ma trận quyền, rate limit, chống chèn chỉ dẫn, `scan-secrets`) và trong mục kiểm tay 1.
