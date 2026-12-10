# Thiết kế giám sát — U1 `u1-walking-skeleton`

Nguồn: `observability-design.md`, `performance-design.md`, `reliability-design.md` của NFR Design; `logical-components.md`; các route trong `contract-summary.md` và `functional-spec.md`.

Bản demo có một người vận hành, ngồi cạnh máy. Không có hệ thống cảnh báo; người làm đọc terminal của `bun run demo` và gọi `GET /health`.

## Metrics & KPIs

| Metric | Source | Threshold | Why it matters |
|---|---|---|---|
| p95 `durationMs` của API thường | Log yêu cầu → `scripts/latency-report.ts` | ≤ 300 ms | NFR2.2 |
| p95 `durationMs` của `POST /auth/login` | Như trên | ≤ 1 s | NFR2.4 |
| Thời gian từ thao tác tới màn khác đổi | Test đầu-cuối | ≤ 2 s ở 95% lần đo | NFR2.1 |
| Thời gian đồng bộ sau khi luồng mở lại | Test đầu-cuối ngắt mạng | ≤ 5 s | NFR3.1 |
| Số luồng SSE đang mở | `GET /health` → `sseConnections`; log `sse.open` / `sse.close` | 60 luồng giữ 10 phút không rớt | NFR8.2 |
| Số dòng log mức `error` | stdout | 0 trong một lượt kịch bản NFR1.1 | NFR1.1 |
| Kết quả `bun run verify` | Terminal | Xanh trước mỗi commit | NFR15.1 |

## Alerts

| Alert | Condition | Severity | Routes to |
|---|---|---|---|
| Máy chủ không khởi động | Thiếu biến bắt buộc hoặc migration lỗi; `bun run demo` thoát với mã khác 0 | high | Terminal của người làm |
| Cơ sở dữ liệu lỗi | `GET /health` trả 503 `db: "error"`; `bun run demo` gọi `/health` mỗi 30 giây và in cảnh báo đỏ | high | Terminal của người làm |
| Tunnel rớt | Tiến trình `cloudflared` thoát; `bun run demo` in cảnh báo. URL của named tunnel vẫn giữ nguyên, nên chạy lại `cloudflared` là điện thoại vào lại được, không cần QR mới | high | Terminal của người làm |
| Lỗi 5xx | Dòng log mức `error` | medium | Terminal (stdout) |

## SLIs / SLOs

| SLI | SLO target | Measurement window |
|---|---|---|
| Tỉ lệ lượt kịch bản lát cắt chạy không lỗi | 3/3 lượt liên tiếp | Mỗi lần xác nhận (Bolt 4) |
| p95 thời gian xử lý API thường | ≤ 300 ms | Một lượt chạy kịch bản NFR1.1 |
| Thao tác ghi bị từ chối sau checkout | 100% | Bộ test NFR5.1 |
| Đơn mất hoặc trùng sau khi nối lại | 0 | Bộ test NFR3.2 |

## Logs & Tracing

- Log JSON từng dòng ra stdout (NFR14.4). `bun run demo` ghi stdout của máy chủ ra terminal, đồng thời ghi vào `logs/demo-<thời điểm>.log` để chạy `latency-report`. Thư mục `logs/` nằm trong `.gitignore` và chỉ giữ 10 file mới nhất; `bun run demo` xóa file cũ hơn khi khởi động.
- Mỗi yêu cầu có `requestId`, trả trong header `X-Request-Id` và trong phong bì lỗi; đây là cách nối lỗi người dùng thấy với dòng log.
- Không có distributed tracing: chỉ có một tiến trình.
- Không có dashboard. `bun run demo` in một dòng trạng thái mỗi 30 giây từ `/health`: `db`, `uptimeSeconds`, `sseConnections`.
