# Thiết kế quan sát — U1 `u1-walking-skeleton`

Nguồn: `observability-requirements.md` (NFR14.4–NFR14.6, NFR7.3, NFR15.1); `performance-requirements.md` (đo p95); phong bì lỗi trong `contract-summary.md`; luồng trong `functional-spec.md`; câu trả lời Q4 trong `nfr-design-questions.md`.

Không có metrics server, tracing hay cảnh báo. Log JSON và `GET /health` là hai nguồn quan sát.

## Bộ ghi log

- `logger.ts` là module duy nhất ghi ra stdout, mỗi lần một dòng `JSON.stringify` (NFR14.4).
- Mỗi yêu cầu nhận `requestId` (ULID) ở đầu chuỗi ApiLayer:
  - trả lại trong header `X-Request-Id`;
  - đưa vào phong bì lỗi để người dùng báo lỗi có mã.
- Khi yêu cầu xong, middleware ghi một dòng (NFR14.5):

```json
{"time":"2026-12-08T09:00:00.000Z","level":"info","msg":"request","requestId":"01J...","method":"POST","route":"/sessions/:sessionId/orders","status":201,"durationMs":42}
```

- 4xx ghi mức `info` kèm `errorCode`. 5xx ghi mức `error` kèm `errorType` và `stack`.
- Ngoại lệ: `GET /health` ghi mức `debug`, mặc định không in (xem `reliability-design.md`).
- Sự kiện SSE ghi `msg` là `sse.open`, `sse.close` hoặc `sse.snapshot`, kèm `channel` và `connections` (NFR14.6).

## Lọc dữ liệu nhạy cảm (NFR7.3)

- **Route:** ghi mẫu route của Elysia (`/join/:code`), không bao giờ ghi đường dẫn thật. Yêu cầu không khớp route nào ghi `route: "<unmatched>"` và không ghi đường dẫn.
- **Header và cookie:** không ghi.
- **Lọc theo tên khóa:** trước khi ghi, logger duyệt đối tượng và thay giá trị của các khóa sau bằng `"[redacted]"`:
  - `password`, `token`, `cookie`, `code`, `idempotencyKey`, `authorization`;
  - mọi khóa kết thúc bằng `Key`, `Secret` hay `Password`.
- **Lọc theo giá trị:** mọi chuỗi trong dòng log (kể cả `msg` và `stack`) được quét các giá trị bí mật đã nạp từ `.env`, và mỗi giá trị tìm thấy được thay bằng `"[redacted]"`. Dùng cùng danh sách biến với `scan-secrets.ts`.

## Báo cáo

- `scripts/latency-report.ts` đọc file log của một lượt chạy và in p95 `durationMs` theo route. Dùng cho NFR2.2 và NFR2.4.
- `GET /health` cho biết số luồng SSE hiện có.

## Cổng kiểm tra (NFR15.1)

`bun run verify` chạy lần lượt các bước sau và dừng ở bước đầu tiên đỏ:

```
biome check . → tsc --noEmit (mọi gói, qua turbo) → bun test → turbo build (web) → bun scripts/scan-secrets.ts
```

Danh sách test bắt buộc nằm trong `observability-requirements.md` NFR15.1; Code Generation đặt tên test theo id quy tắc (ví dụ `BR8.5 rejects writes after checkout`).
