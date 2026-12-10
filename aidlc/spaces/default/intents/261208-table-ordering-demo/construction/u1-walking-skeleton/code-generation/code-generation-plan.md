# Kế hoạch Code Generation — U1 `u1-walking-skeleton`

## Summary

- Builds: spike S1–S4, rồi lát cắt đầu-cuối U1 theo Bolt 1–4: monorepo, ApiLayer, đăng nhập, phiên + QR, menu khách, giỏ và gửi đơn, bếp K1 qua SSE, hủy món New, checkout
- Touches: `spikes/`, `apps/server/`, `apps/web/`, `packages/{contracts,db,core,ui}/`, `scripts/`, file cấu hình ở gốc repo, `.env.example`, `.gitignore` (thêm dòng)
- Tests: khoảng 95 test `bun test`: unit theo từng khối nghiệp vụ, integration qua HTTP cho ApiLayer, idempotency và SSE, một e2e lát cắt chạy 3 lượt

## Đầu vào

- `functional-spec.md`, `rules.md` (BR1.1–BR9.2), `entities.md` của Functional Design;
- `security-design.md`, `performance-design.md`, `reliability-design.md`, `observability-design.md`, `logical-components.md` của NFR Design;
- `infrastructure-specification.md`, `cicd-pipeline.md`;
- `contract-summary.md`, `components.md`, `unit-of-work.md`, `requirements.md`;
- `bolt-plan.md` (Bolt 0–4).

## Phương pháp kiểm thử

- **Testing Contract:** test-after (team.md). Với mỗi lớp có thể kiểm thử, viết phần cài đặt trước, rồi viết và chạy test của lớp đó trước khi sang lớp tiếp theo.
- **Test Strategy:** Standard, tức 5–8 test cho mỗi khối, cộng test integration ở các ranh giới chính.
- **Mức phủ:** không đặt sàn. team.md chọn có chủ ý bỏ sàn 80% mặc định của phạm vi `mvp` (Q5 của Practices Discovery). Plan này không đặt ngưỡng phủ trong cấu hình test.
- **Cổng kiểm tra:** `bun run verify` xanh trước mỗi commit vào `claude`.
- **Bộ chạy test:** `bun test` được dựng ở Step 2, trước bước test đầu tiên.

## Bolt 0 — Spike S1–S4 (NFR16.1)

`bolt-plan.md` đặt Bolt 0 trước Construction của U1 nhưng chưa có bước nào thực hiện nó, nên plan này làm Bolt 0 trước. Kết quả của từng spike ghi vào `spikes/RESULTS.md`, gồm: đạt hoặc không đạt, bằng chứng, và phương án dự phòng đã chọn nếu không đạt. Mã spike chỉ là mã thử, không được import vào ứng dụng.

- [x] **Step 1 — Spike S1–S4.** (S4 hoãn theo quyết định của người làm ngày 2026-12-09; phải đạt trước khi xác nhận lát cắt ở Bolt 4.)
  - **S1:** dựng app TanStack Start tối thiểu trong `spikes/s1-tanstack-bun/`, build rồi chạy trên Bun. Thử phục vụ bản build từ Elysia trên cùng cổng (Q2 A của Infrastructure Design). Không đạt thì ghi phương án dự phòng, ví dụ SPA tĩnh với TanStack Router.
  - **S2:** `spikes/s2-adk-bun/` chạy một agent Google ADK tối thiểu trên Bun.
  - **S3:** `spikes/s3-adk-fallback/` cho ADK gọi DeepSeek, giả lập lỗi, rồi kiểm agent tự chuyển sang Google AI Studio. Khóa API đọc từ `.env`, không ghi ra log hay vào file.
  - **S4:** `spikes/s4-sse-tunnel/` là một máy chủ Bun phát SSE, có sự kiện `ping` 15 giây và `idleTimeout` 60 giây, chạy qua Cloudflare named tunnel. Mở trên một iPhone và một Android, giữ ≥ 10 phút.
    - S4 **cần người làm chuẩn bị trước**: tài khoản Cloudflare, tên miền trên Cloudflare, `cloudflared` đã đăng nhập.
    - Thiếu thì S4 ghi "chưa chạy" và dừng tại đây để hỏi người làm, không tự đánh đạt.
  - **Ra quyết định:** S1 không đạt thì dừng và hỏi người làm trước khi sang Step 2, vì S1 quyết định cấu trúc `apps/web`. S2 và S3 không chặn U1, vì AI thuộc U8; chỉ ghi kết quả.
  - Truy vết: NFR16, NFR16.1.

## Bolt 1 — U1-a Nền tảng (US1.1, US1.6)

- [x] **Step 2 — Monorepo và bộ chạy test.** Bun workspaces và Turborepo, gồm các file và thư mục:
  - `package.json` ở gốc, với các script `verify`, `demo`, `db:migrate`, `seed`, `reset-password`;
  - `turbo.json`;
  - `biome.json`: format, lint, cấm `dangerouslySetInnerHTML`, cấm import chéo giữa các khối;
  - `tsconfig.base.json` (strict);
  - `bunfig.toml`;
  - thư mục `apps/server`, `apps/web`, `packages/contracts`, `packages/db`, `packages/core`, `packages/ui`, `scripts`;
  - một test mẫu `packages/core/test/smoke.test.ts`, để chạy được lệnh trong `unit-test-instructions.md`.

  Truy vết: NFR15.1.
- [x] **Step 3 — Cấu hình và bí mật.**
  - `apps/server/src/config.ts`: đọc biến môi trường bằng schema; thiếu biến bắt buộc thì dừng và in tên biến (NFR14.3). Danh sách biến theo bảng ở `infrastructure-specification.md`: `PORT`, `DATABASE_PATH`, `PUBLIC_BASE_URL`, `ALLOWED_ORIGINS`, `TUNNEL_NAME`, `LOG_LEVEL`, `SEED_STAFF_PASSWORD`.
  - `.env.example` chỉ có tên biến và giá trị không bí mật.
  - Thêm vào `.gitignore` của người làm các dòng `.env`, `data/`, `backups/`, `logs/`. Đây là thay đổi bắt buộc, để không commit bí mật hay dữ liệu (project.md, NFR7.1). Chỉ thêm dòng, không sửa dòng có sẵn.

  Truy vết: BR2.4, NFR7.1.
- [x] **Step 4 — `packages/contracts`.**
  - Kiểu và schema theo `contract-summary.md`: `ErrorCode`, phong bì lỗi, Snapshot, ChannelState, KitchenTicket, SessionSummary, OrderItemView, sự kiện SSE.
  - Bảng `x-roles` cho mỗi "METHOD path".
  - Chữ ký `requestCancel(tx, actor, itemId)` và `decideCancel(tx, actor, requestId, decision)`.
  - Các phần bổ sung đã ghi trong `memory.md` của Functional Design và NFR Design:
    - mã lỗi `SESSION_SWITCH_REQUIRED`;
    - trường `leaveCurrent` của `POST /join/{code}`;
    - `currentSessionLabel` trong `GET /join/{code}`;
    - route `GET /health`;
    - sự kiện `ping`;
    - 409 `SESSION_CLOSED` cho route SSE.

  Truy vết: BR9.2; C1, C9–C12.
- [x] **Step 5 — `packages/db`: kết nối và lược đồ Drizzle.**
  - **Kết nối:** một kết nối `bun:sqlite` với `journal_mode=WAL`, `synchronous=FULL`, `foreign_keys=ON`, `busy_timeout=5000`; helper `writeTx(fn)` chạy `db.transaction(fn).immediate()`, với thân đồng bộ (NFR14.1, NFR5.1, NFR8.4).
  - **Lược đồ**, mỗi khối một file và đúng thực thể trong `entities.md`:
    - `staff-access.ts`: `StaffAccount`, `StaffSession` (BR1.x);
    - `shop-profile.ts`: `ShopSettings`;
    - `floor-plan.ts`: `DiningTable`;
    - `menu-catalog.ts`: `Category`, `Dish`, `Ingredient` (BR4.1);
    - `table-sessions.ts`: `TableSession`, `JoinCode` (có `invalidatedAt`), `GuestDevice` (có `leftAt`) (BR3.x);
    - `shared-cart.ts`: `Cart`, `CartLine` (BR4.3);
    - `ordering.ts`: `Order`, `OrderItem` (BR5.x);
    - `kitchen-workflow.ts`: `ItemProgress`, `CancelRequest`, cùng trạng thái Cancelled và cờ `cancelRequested` (BR6.x, khung hủy R-01/R-03);
    - `checkout.ts`: `CheckoutRecord` (BR8.x);
    - `api.ts`: `IdempotencyRecord`, với khóa chính (`actorKind`, `actorId`, `method`, `routeTemplate`, `key`), `requestHash`, `status`, `responseBody`, `guestDeviceId`, `createdAt` (contract, Idempotency).
  - **Chỉ mục** theo `performance-design.md`.
  - **Migration đầu tiên** sinh bằng drizzle-kit.
- [x] **Step 6 — Test lớp dữ liệu.** `packages/db/test/connection.test.ts` kiểm:
  - PRAGMA đã bật;
  - `writeTx` rollback khi lỗi;
  - savepoint lồng nhau;
  - ràng buộc khóa ngoại;
  - khóa chính của `IdempotencyRecord`.
- [x] **Step 7 — Script vận hành.**
  - `scripts/db-migrate.ts`: kiểm máy chủ đã dừng; chỉ khi có migration chưa áp dụng mới chạy `VACUUM INTO backups/app-<thời điểm>-before-<migration>.db`; giữ 10 bản; rồi migrate (NFR14.2).
  - `scripts/seed.ts` (DemoSetup): upsert idempotent dữ liệu thử gồm 4 tài khoản theo 4 vai trò, cài đặt quán, bàn, nhóm món và món có dấu kèm tên tiếng Anh. Mật khẩu từ `SEED_STAFF_PASSWORD`; thiếu thì dừng trước khi ghi (BR2.1, BR2.2, Q2 và Q3 của Functional Design). Không dùng dữ liệu khách thật (project.md).
  - `scripts/reset-password.ts`: nhập ẩn, băm, thu hồi mọi StaffSession của tài khoản (BR2.3).
- [x] **Step 8 — StaffAccess** (`packages/core/src/staff-access/`).
  - Đăng nhập dùng `Bun.password` (argon2id). Mọi trường hợp sai đều trả cùng lỗi `WRONG_CREDENTIALS` (BR1.1).
  - Phiên 12 giờ, token 32 byte, chỉ lưu băm SHA-256 (BR1.2, NFR6.7).
  - Log out đặt `revokedAt`.
  - Trang chủ theo vai trò (BR1.3); chính sách quyền đọc từ bảng `x-roles` (BR1.4); đọc lại vai trò ở mỗi yêu cầu (BR1.5).
  - Giới hạn đăng nhập: bộ nhớ có giới hạn, 5 lần sai mỗi phút thì khóa 1 phút (NFR6.5).

  Truy vết: US1.1, US1.6.
- [x] **Step 9 — Test StaffAccess.** `packages/core/test/staff-access.test.ts`, 8 test:
  - đăng nhập đúng;
  - sai mật khẩu;
  - tên không tồn tại cho cùng lỗi;
  - tài khoản bị khóa;
  - phiên hết hạn ở mốc 12 giờ;
  - Log out;
  - giới hạn sau 5 lần sai;
  - mở khóa sau 1 phút (đồng hồ giả).
- [x] **Step 10 — ApiLayer** (`apps/server/src/api/`). Chuỗi xử lý 7 bước theo `security-design.md`:
  1. giới hạn thân 64 KB;
  2. header bảo mật;
  3. kiểm `Origin` / `Sec-Fetch-Site`;
  4. xác thực nhân viên và khách;
  5. kiểm `x-roles`;
  6. kiểm schema;
  7. idempotency với savepoint, theo `reliability-design.md`.

  Cùng bước này:
  - `requestId` và header `X-Request-Id`;
  - phong bì lỗi chung (BR9.2);
  - `logger.ts`: JSON ra stdout, lọc theo tên khóa và theo giá trị bí mật, route ghi dạng mẫu (NFR14.4, NFR14.5, NFR7.3);
  - `GET /health`;
  - `Bun.serve` với `idleTimeout` 60 giây.

  Phục vụ bản build web trên cùng cổng theo kết quả S1.
- [x] **Step 11 — Route xác thực:** `POST /auth/login`, `POST /auth/logout`, `GET /me`, `GET /shop`. Truy vết: US1.1, C1.
- [x] **Step 12 — Test integration ApiLayer.** `apps/server/test/api.test.ts`, 8 test, gọi `app.handle(Request)`:
  - 401 khi thiếu cookie;
  - 403 khi sai vai trò, chạy trên cả bảng `x-roles` × 4 vai trò và khách;
  - 403 khi `Origin` lạ hoặc thiếu;
  - 413 khi thân quá 64 KB;
  - 400 `VALIDATION_FAILED`;
  - header bảo mật có mặt;
  - log không chứa mật khẩu, cookie hay mã;
  - `/health` trả 200.
- [x] **Step 13 — Test idempotency.** `apps/server/test/idempotency.test.ts`, 7 test:
  - gửi lại cùng khóa trả kết quả cũ;
  - cùng khóa khác thân trả 422 `IDEMPOTENCY_KEY_REUSED`;
  - lỗi 4xx: phần ghi dở bị bỏ và lỗi được lưu;
  - lỗi 5xx không lưu bản ghi khóa;
  - khóa thuộc hai người thao tác khác nhau là hai khóa độc lập;
  - dọn bản ghi cũ hơn 24 giờ;
  - hai yêu cầu cùng khóa chạy đồng thời.

  Truy vết: BR9.1, NFR4.2.
- [x] **Step 14 — Màn S1, trang khung W1 và A1** (`apps/web`).
  - Theme và `formatMoney()` trong `packages/ui`.
  - Màn S1: đăng nhập, điều hướng theo vai trò.
  - W1: header, Log out, danh sách phiên mở, chỉ đọc.
  - A1: danh sách tài khoản, chỉ đọc.
  - `data-testid` trên mọi phần tử tương tác; vùng chạm ≥ 44 px (NFR9.1, NFR10.1).

  Truy vết: US1.1 (AC1.1.1).

## Bolt 2 — U1-b Phiên, QR và menu khách (US2.1, US2.2, US3.1)

- [x] **Step 15 — FloorPlan, TableSessions, MenuCatalog (đọc).**
  - **FloorPlan:** đọc danh sách bàn.
  - **TableSessions:**
    - mở phiên, chỉ Manager hoặc SuperAdmin; tên phiên là chữ nhỏ nhất chưa có trong các phiên đang mở của bàn (BR3.1, BR3.2);
    - JoinCode 128 bit, chỉ lưu băm, hết hạn 15 phút, dùng một lần, bị vô hiệu khi phiên đóng (BR3.3, BR3.4);
    - GuestDevice có cookie 24 giờ (BR3.5, BR3.6);
    - đổi phiên có hỏi khách: `leaveCurrent`, `SESSION_SWITCH_REQUIRED` (BR3.7).
  - **MenuCatalog:** đọc món đang bán, kèm giá (BR4.1).
  - Đọc lại GuestDevice và trạng thái phiên **trong** transaction ghi (NFR5.1).
- [x] **Step 16 — Test TableSessions và MenuCatalog.** `packages/core/test/table-sessions.test.ts`, 8 test:
  - đặt tên A, B rồi tái dùng chữ khi phiên đóng;
  - mã hết hạn đúng mốc 15:00;
  - mã đã dùng;
  - hai thiết bị cùng dùng một mã: đúng một thiết bị thắng;
  - GET không làm mất mã;
  - đổi phiên đặt `leftAt`;
  - từ chối đổi phiên thì mã chưa bị dùng;
  - phiên cũ đã đóng thì vào thẳng.

  Thêm `menu-catalog.test.ts`, 5 test: chỉ món đang bán, giá, nhóm, món ẩn, sắp xếp.
- [x] **Step 17 — Route.**
  - `POST /tables/{tableId}/sessions`;
  - `POST /sessions/{id}/join-codes`;
  - `GET /join/{code}` và `POST /join/{code}`: `actorKind = joinCode`, cấp lại cookie khi gửi lại; phiên đã đóng thì trả `SESSION_CLOSED` trước;
  - `GET /menu`;
  - `GET /tables`.

  Link QR dựng từ `PUBLIC_BASE_URL`. Truy vết: C10, C11; US2.1, US2.2.
- [x] **Step 18 — Test integration phiên.** `apps/server/test/sessions.test.ts`, 6 test:
  - Waiter mở phiên bị 403;
  - mở phiên 1-A rồi 1-B;
  - join tạo cookie `HttpOnly; Secure; SameSite=Lax`;
  - gửi lại join cùng khóa cấp lại cookie;
  - join sau khi phiên đóng trả `SESSION_CLOSED`;
  - thiết bị 1-A gọi route của 1-B bị 403.
- [x] **Step 19 — Màn M1, M2, trang chào, C1, C2.**
  - M1: lưới bàn, chi tiết phiên, nút mở phiên.
  - M2: QR, đồng hồ đếm 15:00 → 0:00, "Expired" và nút "New QR" (Q4 của Functional Design).
  - Trang "Start ordering", kèm hộp thoại đổi phiên.
  - C1: menu trên điện thoại. C2: chi tiết món.

  Truy vết: US2.1, US2.2, US3.1.

## Bolt 3 — U1-c Đặt món, bếp và realtime (US3.2, US3.3, US4.1, US4.3)

- [x] **Step 20 — SharedCart, Ordering, KitchenWorkflow.**
  - **SharedCart:** thêm và sửa dòng; số lượng 1–20, ghi chú ≤ 200 ký tự; phát `cart.changed` (BR4.2, BR4.3).
  - **Ordering:** gửi giỏ tạo đúng một đơn rồi làm trống giỏ trong cùng transaction; chốt giá; lịch sử và tạm tính; từ chối khi phiên đóng (BR5.1–BR5.4).
  - **KitchenWorkflow:**
    - New → Cooking → Ready → Served, kiểm vai trò, `expectedStatus` và `version` (BR6.1, BR6.2);
    - thẻ ở cột theo trạng thái thấp nhất (BR6.3);
    - cột Served theo ngày giờ Việt Nam, qua `clock.ts` (BR6.4, NFR13.1);
    - K1 chỉ đọc với Manager (BR6.5).
  - Tiền là số nguyên trong `money.ts` (NFR13.1).
- [x] **Step 21 — Test các khối đặt món.** Gồm 3 file:
  - `shared-cart.test.ts`, 6 test: biên số lượng và ghi chú, gộp dòng, sửa, xóa, phiên đóng;
  - `ordering.test.ts`, 7 test:
    - một đơn mỗi lần gửi;
    - giỏ trống sau khi gửi;
    - giá chốt không đổi khi giá món đổi;
    - tạm tính bỏ món Cancelled;
    - gửi giỏ trống;
    - món ngừng bán trả `DISH_UNAVAILABLE`;
    - phiên đóng;
  - `kitchen-workflow.test.ts`, 8 test:
    - đủ 3 bước chuyển;
    - sai vai trò;
    - `STATUS_CONFLICT` khi `expectedStatus` cũ;
    - thẻ theo trạng thái thấp nhất;
    - cột Served lọc theo mốc 00:00 UTC+7;
    - Manager chỉ đọc;
    - không lùi trạng thái được ở U1;
    - `version` tăng.
- [x] **Step 22 — Realtime** (`apps/server/src/realtime/`).
  - Bus phát sau commit ngoài cùng; sự kiện bị bỏ khi rollback (BR7.1).
  - `seq` theo kênh; `epoch` mới mỗi lần khởi động.
  - Kênh `kitchen`, `staff`, `session:<id>`, mở sau khi ApiLayer kiểm quyền (BR7.2).
  - Sự kiện `ping` mỗi 15 giây; Snapshot đọc dữ liệu cùng `seq` trong một transaction đọc (BR7.3).
  - Đóng luồng của khách khi có `session.closed`; kiểm StaffSession ở mỗi heartbeat (NFR6.9).
  - Route `GET /events` và `GET /snapshot`.
- [x] **Step 23 — Client realtime** (`apps/web/src/realtime/`).
  - `EventSource` với hẹn giờ 30 giây.
  - Tự quản việc nối lại: `close()` khi lỗi; nối ngay khi có `online` hoặc `visibilitychange`; nếu không thì backoff 1, 2, 4, 8, 10 giây.
  - Sau khi luồng mở: đệm sự kiện → snapshot → bỏ sự kiện có `seq` cũ; `epoch` khác thì tải lại toàn bộ.
  - Dừng nối lại khi nhận 409, 401 hoặc 403.
  - Banner "Reconnecting..." (BR7.4).

  Phần hợp nhất viết thành hàm thuần để test được.
- [x] **Step 24 — Test realtime.** Gồm 2 file:
  - `apps/server/test/realtime.test.ts`, 7 test:
    - sự kiện chỉ phát sau commit;
    - rollback thì không có sự kiện;
    - `seq` tăng theo kênh;
    - khách không mở được kênh của phiên khác;
    - Snapshot khớp với `seq`;
    - `ping` mỗi 15 giây (đồng hồ giả);
    - luồng của khách bị đóng sau checkout;
  - `apps/web/test/realtime-merge.test.ts`, 6 test:
    - bỏ sự kiện trùng;
    - áp dụng sự kiện mới;
    - `epoch` khác thì tải lại;
    - dừng khi gặp 409;
    - lịch backoff;
    - nối lại ngay khi có `online`.

  Truy vết: NFR3.1, NFR3.2.
- [x] **Step 25 — Màn C3, C4, K1.**
  - C3: giỏ chung và "Send order".
  - C4: lịch sử đơn và tạm tính.
  - K1: cột theo trạng thái, nút chuyển trạng thái trên từng món.
  - Trạng thái món có nhãn chữ (NFR10.1).

  Truy vết: US3.3, US4.1, US4.3.

## Bolt 4 — U1-d Hủy món New và checkout (US3.4, US6.1) · người làm xác nhận

- [x] **Step 26 — Khung hủy và Checkout.**
  - **`cancelItem(tx, actor, itemId)`:** khách hủy món New của phiên mình; món biến khỏi K1 và phát `item.changed` với `status = Cancelled` (BR6.6).
  - **`requestCancel` và `decideCancel`:** thân ném `NotImplemented` kèm ghi chú U4 và U5.
  - **Checkout:**
    - chỉ Manager hoặc SuperAdmin (BR8.1);
    - chặn bằng `CHECKOUT_WAIT` khi còn món chưa hủy chưa Served (BR8.2);
    - tổng bỏ món Cancelled, kèm dấu vân tay (BR8.3);
    - một transaction: ghi CheckoutRecord, đóng phiên, vô hiệu JoinCode, phát `session.closed` (BR8.4);
    - sau checkout từ chối 100% thao tác ghi (BR8.5).
  - Route: `POST /items/{id}/cancel`, `GET /sessions/{id}/checkout-preview`, `POST /sessions/{id}/checkout`.
- [x] **Step 27 — Test hủy và checkout.** Gồm 2 file:
  - `kitchen-cancel.test.ts`, 5 test:
    - khách hủy món New;
    - không hủy được món Cooking;
    - không hủy được món của phiên khác;
    - món bị hủy biến khỏi K1;
    - `requestCancel` chưa được cài đặt;
  - `checkout.test.ts`, 8 test:
    - tổng tiền khớp tính tay;
    - bỏ món Cancelled khỏi tổng;
    - chặn `CHECKOUT_WAIT`;
    - phiên chưa có đơn vẫn checkout được;
    - sai vai trò;
    - rollback khi lỗi giữa chừng;
    - mọi route ghi sau checkout trả `SESSION_CLOSED`, kể cả khi gọi đồng thời với checkout;
    - phiên 1-B cùng bàn không bị ảnh hưởng.

  Truy vết: NFR5.1, NFR4.1.
- [x] **Step 28 — Màn C6, M3 bước 1.**
  - C6: phiên đã đóng.
  - M3: xem trước tổng tiền và Confirm. Confirm bị tắt kèm thông báo "Some items are not served yet" khi còn món chưa phục vụ.

  Truy vết: US6.1.
- [x] **Step 29 — E2E lát cắt.** `apps/server/test/e2e/skeleton.test.ts` chạy 3 lượt liên tiếp trên cơ sở dữ liệu mới, qua HTTP và SSE thật trên `localhost`:
  1. đăng nhập;
  2. mở 1-A và 1-B;
  3. hai thiết bị join;
  4. đặt món;
  5. hủy một món New;
  6. bếp chuyển món đến Served;
  7. checkout 1-A;
  8. thiết bị 1-A bị từ chối, còn 1-B vẫn đặt được;
  9. tổng tiền khớp tính tay.

  Truy vết: NFR1.1, US6.1.
- [x] **Step 30 — Script vận hành còn lại.**
  - `scripts/demo.ts`: theo `cicd-pipeline.md`, gồm kiểm `.env`, migrate, build, `cloudflared`, máy chủ, `/health` mỗi 30 giây, log ra `logs/` (giữ 10 file).
  - `scripts/scan-secrets.ts` và `scripts/public-env.txt`.
  - `scripts/latency-report.ts`.
  - `scripts/load-demo.ts` với `--minutes` và `--base-url`.
- [x] **Step 31 — Test script.** `scripts/test/scan-secrets.test.ts`, 5 test:
  - tìm thấy giá trị bí mật trong build giả;
  - bỏ qua biến public;
  - bỏ qua giá trị ngắn;
  - báo lỗi khi `.env` đã stage;
  - không in giá trị bí mật.

  Thêm `latency-report.test.ts`, 2 test.
- [x] **Step 32 — Chạy `bun run verify` và ghi tài liệu chạy.**
  - `verify` phải xanh: Biome → `tsc --noEmit` → `bun test` → build → `scan-secrets`.
  - Ghi cách chạy, kết quả spike và các phần bổ sung contract vào `code-summary.md`.

## Ánh xạ story → bước

| Story | Bước |
|---|---|
| US1.1 Đăng nhập theo vai trò | 8, 9, 10, 11, 12, 14 |
| US1.6 Dữ liệu mẫu và mật khẩu | 3, 7 |
| US2.1 Mở phiên | 15, 16, 17, 18, 19 |
| US2.2 QR và vào phiên | 15, 16, 17, 18, 19 |
| US3.1 Xem menu (phần U1) | 15, 16, 19 |
| US3.2 Giỏ chung (phần Skeleton) | 20, 21, 25 |
| US3.3 Gửi đơn | 13, 20, 21, 25 |
| US3.4 Lịch sử và hủy món New (phần Skeleton) | 20, 25, 26, 27 |
| US4.1 Bảng bếp K1 | 20, 21, 25 |
| US4.3 Realtime và nối lại | 22, 23, 24 |
| US6.1 Checkout (phần U1) | 26, 27, 28, 29 |
| NFR16 Spike | 1 |

## Assumptions

- Step 1 có Bolt 0 (spike S1–S4) vì chưa bước nào khác thực hiện nó. Mã spike nằm trong `spikes/` và không được ứng dụng dùng.
- Step 3 thêm 4 dòng vào `.gitignore` của người làm. Không thêm thì `.env` có thể bị commit, vi phạm project.md.
- Step 4 thêm vào `packages/contracts` các mục chưa có trong `contract-summary.md` nhưng đã được duyệt ở Functional Design và NFR Design (xem `memory.md` của hai stage đó). `contract-summary.md` trong hồ sơ không bị sửa ở stage này; `code-summary.md` liệt kê các mục bổ sung.
- Tổ chức `packages/core/src/<khối>/` (một package, mỗi khối một thư mục) thay vì một package cho mỗi khối, để giảm cấu hình. Ranh giới khối được giữ bằng quy tắc import của Biome.
- Không tra được tài liệu thư viện qua Context7 (khóa API không hợp lệ). Khi viết mã, API của Elysia, Drizzle, TanStack Start, `bun:sqlite` và `Bun.serve` (`idleTimeout`, `maxRequestBodySize`) được kiểm bằng tài liệu chính thức hoặc mã nguồn của gói đã cài.

## Testing Contract

```json
{
  "version": 1,
  "methodology": "test-after",
  "source": "team",
  "ordering": "Với mỗi lớp có thể kiểm thử, chúng tôi viết phần cài đặt trước, sau đó viết và chạy test của lớp đó trước khi chuyển sang lớp tiếp theo.",
  "scope": "mvp",
  "test_strategy": "standard",
  "project_type": "greenfield",
  "applicable_notes": [
    {
      "layer": "org",
      "text": "We treat tests as a first-class deliverable in every Bolt. The specific\nmethodology (TDD, BDD, ATDD, or classic test-after) is affirmed at\npractices-discovery and recorded in `team.md` under this heading with explicit\n`Methodology` and `Ordering` fields; Code Generation resolves those fields\nindependently from coverage, tooling, and scope notes.\n\nWhen no posture has been affirmed, our default per scope is:\n- **Methodology**: test-after\n- **Ordering**: implement each applicable testable layer, then write and run\n  that layer's tests.\n- `mvp`, `enterprise`, `feature`, `infra` add an 80% line-coverage\n  floor and CI execution before merge.\n- `bugfix`, `security-patch` add a targeted regression for the specific\n  bug/vulnerability and require the existing suite to remain green.\n- `express` uses the Minimal strategy: requirement-driven unit tests (one per\n  requirement, with a happy-path floor per component); existing tests remain\n  green.\n- `poc`, `refactor`, `workshop`, `classic` add no extra new-test floor and require the\n  existing suite to remain green.\n\nThe active `Test Strategy` still applies in every scope and determines test\nvolume/types. Scope floors are additive; they never reduce or replace the\nselected strategy.\n\nBuild and Test verifies defined coverage floors and affirmed quality targets;\nthey may not be weakened to make a step pass.\n\nAffirm a stricter posture in `team.md` if the team commits to one."
    },
    {
      "layer": "team",
      "text": "- **Methodology**: test-after\n- **Methodology evidence**: Người làm chọn viết test sau từng lớp (Q4). Phù hợp với bối cảnh một người, dưới 2 tuần, làm theo thứ tự rủi ro trước.\n- **Ordering**: Với mỗi lớp có thể kiểm thử, chúng tôi viết phần cài đặt trước, sau đó viết và chạy test của lớp đó trước khi chuyển sang lớp tiếp theo.\n- Công cụ: `bun test` cho unit và integration test.\n- Mức phủ: chúng tôi **không đặt mức phủ tối thiểu**. Đây là lựa chọn có chủ ý của nhóm, bỏ sàn 80% line coverage mặc định của phạm vi `mvp` (Q5), vì không có CI, chỉ một người làm và thời hạn dưới 2 tuần.\n- Cổng kiểm tra: một lệnh kiểm tra local (lint + type-check + test) phải xanh trước mỗi commit vào `claude`. Lệnh này thay cho \"chạy trên CI trước khi merge\".\n- Ưu tiên test cho quy tắc nghiệp vụ và các tiêu chí thành công: sau checkout, mọi lần đặt món của phiên bị từ chối 100%; SSE mất kết nối rồi nối lại không mất và không nhân đôi đơn.\n- Test Strategy của workflow vẫn áp dụng cho số lượng và loại test."
    }
  ],
  "obligations": {
    "strategy": "standard",
    "strategy_volume": [
      "Five to eight tests per component.",
      "Unit tests plus integration tests for key boundaries.",
      "Add E2E, performance, or security tests when requirements demand them."
    ],
    "scope_floor": [
      "Meet an 80% line-coverage floor.",
      "Run the selected tests in CI before merge."
    ],
    "combination_rule": "Apply every selected-strategy obligation and every scope-floor obligation; neither replaces the other, and a targeted scope regression may add the narrowest necessary test type beyond the strategy default."
  },
  "plan_profile": {
    "methodology": "test-after",
    "runner_step": "Bootstrap the minimal test runner/configuration and record the exact unit-scoped command.",
    "runner_ready_before_first_test": true,
    "testable_layers": [
      "Data model / database behavior",
      "Repository / data access",
      "Business logic",
      "API / endpoint",
      "Frontend behavior"
    ],
    "steps": [
      "Project structure and production configuration skeleton.",
      "Bootstrap the minimal test runner/configuration and record the exact unit-scoped command.",
      "Data model / database behavior - implement.",
      "Data model / database behavior - write and run its tests after implementation.",
      "Repository / data access - implement.",
      "Repository / data access - write and run its tests after implementation.",
      "Business logic - implement.",
      "Business logic - write and run its tests after implementation.",
      "API / endpoint - implement.",
      "API / endpoint - write and run its tests after implementation.",
      "Frontend behavior - implement.",
      "Frontend behavior - write and run its tests after implementation.",
      "Environment/build configuration.",
      "Documentation and traceability."
    ]
  },
  "input_sha256": "sha256:ea460ab977b8a1c8f41054ce5355b0cda7d554e70eed656960b92168b8d41300",
  "contract_sha256": "sha256:50214350b70f8eefeffe5e0b96ade37a5e13afc3555f4648ee7ac223a5b7f6ad"
}
```
