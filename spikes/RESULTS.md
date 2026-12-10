# Kết quả spike Bolt 0 (S1–S4) — NFR16, NFR16.1

Ngày chạy: 2026-12-08 / 2026-12-09. Máy: macOS, Bun 1.4.4. Mã trong `spikes/` là mã thử, ứng dụng không import.

| Spike | Kết quả | Phương án dự phòng |
|---|---|---|
| S1 — TanStack Start trên Bun, Elysia phục vụ cùng cổng | **Đạt** | Không cần |
| S2 — Google ADK trên Bun | **Chưa chạy** (import đạt) | Chưa cần chọn; không chặn U1 (AI thuộc U8) |
| S3 — ADK gọi DeepSeek, tự chuyển sang Google AI Studio | **Chưa chạy** | Chưa cần chọn; không chặn U1 |
| S4 — SSE qua Cloudflare named tunnel trên điện thoại | **Chưa chạy (hoãn theo quyết định của người làm ngày 2026-12-09)**; phần localhost đạt | Người làm tự chạy sau; S4 phải đạt trước khi xác nhận lát cắt ở Bolt 4 |

## S1 — Đạt

Phiên bản: `@tanstack/react-start` 1.170.1, `@tanstack/react-router` 1.171.0, `vite` 8.4.2, `@vitejs/plugin-react` 6.3.1, `react` 19.3.1, `elysia` 1.4.32.

Cách chạy:

```bash
cd spikes/s1-tanstack-bun
bun install
bun --bun run build          # Vite chạy dưới runtime Bun
bun run serve-elysia.ts      # Elysia trên 127.0.0.1:3101
```

Bằng chứng (curl tới `127.0.0.1:3101`):
- `GET /` → 200 `text/html`, HTML do SSR render (`<h1 data-testid="s1-title">Spike S1 OK</h1>`) kèm `modulepreload` tới `/assets/*`.
- `GET /about` → SSR đúng route con ("About page (SSR on Bun)").
- `GET /api/ping` → `{"ok":true,"runtime":"bun 1.4.4"}` từ route Elysia cùng cổng.
- `GET /assets/index-*.js` → 200 `text/javascript`, 344 896 byte; `GET /assets/..%2Fpackage.json` → 404 (chặn path traversal).
- `GET /api/events` → luồng SSE (`hello`, rồi `ping` mỗi giây) qua Elysia, `Bun.serve({ idleTimeout: 60 })`.
- Chế độ dev `bun --bun x vite dev` cũng render được trang.

Cách ghép đã kiểm: bản build xuất `dist/server/server.js` với export mặc định `{ fetch(request) }`; Elysia đặt các route API/SSE trước, phục vụ `dist/client/assets/*` bằng `Bun.file`, và chuyển mọi đường dẫn còn lại bằng `.all("*", ({ request }) => startServer.fetch(request))`. Step 10 dùng cách này (Q2 A của Infrastructure Design giữ nguyên).

Chưa kiểm: hydration trong trình duyệt thật (chỉ kiểm asset được phục vụ đúng). Sẽ thấy ngay ở Step 14 khi mở màn S1.

## S2 — Chưa chạy (import đạt)

`spikes/s2-adk-bun/agent.ts` với `@google/adk` 2.5.0 (cài `--omit=peer`). Trên Bun, ADK nạp được và dựng được `LlmAgent` + `Gemini` + `InMemoryRunner`. Không gọi model vì repo chưa có `.env` chứa `GOOGLE_AI_STUDIO_API_KEY`.

Chạy khi có khóa (từ gốc repo, khóa không bị in ra):

```bash
cd spikes/s2-adk-bun && bun install --omit=peer && bun --env-file=../../.env run agent.ts
```

## S3 — Chưa chạy

`spikes/s3-adk-fallback/fallback.ts`: `RoutedLlm` của ADK với hai model, `deepseek` (lớp con `BaseLlm` gọi `https://api.deepseek.com/chat/completions`) và `google` (`Gemini`); router chuyển sang `google` khi `errorContext.failedKeys` có `deepseek`. Thiếu `DEEPSEEK_API_KEY` và `GOOGLE_AI_STUDIO_API_KEY` nên chưa chạy. Script dừng ở bước kiểm khóa, tức là mọi import (kể cả `RoutedLlm`) đã nạp được trên Bun.

```bash
cd spikes/s3-adk-fallback && bun install --omit=peer
bun --env-file=../../.env run fallback.ts                            # mong đợi: answered by deepseek
bun --env-file=../../.env run fallback.ts --simulate-deepseek-error  # mong đợi: answered by google
```

## S4 — Chưa chạy (phần localhost đạt)

Phần đã chạy được trên máy: `spikes/s4-sse-tunnel/server.ts` (`Bun.serve`, `idleTimeout: 60`, sự kiện `ping` mỗi 15 giây) và `hold-client.ts` giữ một kết nối SSE qua `http://127.0.0.1:3104`:

```
[S4-client] PASS: held 10.5 min, pings=41 (expected ~42), closedEarly=false
```

Kết nối không bị `idleTimeout` 60 giây cắt nhờ `ping` 15 giây.

Phần chưa chạy: qua Cloudflare named tunnel và trên iPhone + Android ≥ 10 phút. Lý do:
- Máy đã có `cloudflared`, thư mục `~/.cloudflared/` có chứng chỉ đăng nhập và một named tunnel, nhưng ingress của tunnel đó đang trỏ tới một dự án khác (cổng 8788). Đổi ingress hay thêm DNS route là thay đổi trên tài khoản Cloudflare của người làm, cần người làm quyết định.
- Trợ lý không được chạy `cloudflared` trong phiên này (bị allowlist shell chặn).
- Thử trên điện thoại cần thiết bị thật của người làm.

Việc người làm cần làm để đóng S4:
1. Chọn hostname cho demo (ví dụ `demo.<tên miền>`), rồi chọn: thêm một rule ingress vào tunnel hiện có, hoặc tạo tunnel riêng (`cloudflared tunnel create <TUNNEL_NAME>`), và chạy `cloudflared tunnel route dns <TUNNEL_NAME> <hostname>`.
2. Trỏ ingress của hostname đó tới `http://127.0.0.1:3104` (cho spike; khi chạy ứng dụng là `http://127.0.0.1:${PORT}`).
3. Chạy `bun run spikes/s4-sse-tunnel/server.ts` và `cloudflared tunnel run <TUNNEL_NAME>`.
4. Mở `https://<hostname>/` trên một iPhone (Safari iOS 17+) và một Android (Chrome 13+), để yên ≥ 10 phút: trang phải giữ "open" và số `pings` tăng đều khoảng 4 lần mỗi phút. Có thể chạy thêm `bun run spikes/s4-sse-tunnel/hold-client.ts https://<hostname> 10.5` từ máy tính.
5. Ghi kết quả đạt hoặc không đạt vào bảng trên. Không đạt thì phương án dự phòng là B của Q1.1 trong Infrastructure Design (dịch vụ tunnel khác có hỗ trợ SSE).
