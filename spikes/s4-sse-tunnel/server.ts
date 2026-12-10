// Spike S4 (throwaway): Bun SSE server with a 15 s `ping` event and idleTimeout 60 s.
// Run locally:      bun run spikes/s4-sse-tunnel/server.ts
// Through tunnel:   point a Cloudflare NAMED tunnel ingress at http://127.0.0.1:${PORT}
//                   and open https://<hostname>/ on an iPhone and an Android phone.
const port = Number(process.env.PORT ?? 3104);
const pingMs = Number(process.env.PING_MS ?? 15_000);
const startedAt = Date.now();

const page = `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>S4 SSE probe</title></head>
<body><h1>S4 SSE probe</h1><p id="status">connecting...</p><p id="count">pings: 0</p><p id="since"></p>
<script>
let n = 0; const t0 = Date.now();
const es = new EventSource("/events");
es.addEventListener("open", () => { document.getElementById("status").textContent = "open"; });
es.addEventListener("error", () => { document.getElementById("status").textContent = "error/reconnecting"; });
es.addEventListener("ping", () => {
  n += 1;
  document.getElementById("count").textContent = "pings: " + n;
  document.getElementById("since").textContent = "minutes open: " + ((Date.now() - t0) / 60000).toFixed(1);
});
</script></body></html>`;

let nextId = 0;
const server = Bun.serve({
  port,
  hostname: "127.0.0.1",
  idleTimeout: 60,
  fetch(req) {
    const url = new URL(req.url);
    if (url.pathname === "/") return new Response(page, { headers: { "Content-Type": "text/html; charset=utf-8" } });
    if (url.pathname !== "/events") return new Response("Not found", { status: 404 });
    const id = ++nextId;
    let timer: ReturnType<typeof setInterval> | undefined;
    const enc = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        let seq = 0;
        controller.enqueue(enc.encode(`retry: 1000\nevent: hello\ndata: {"conn":${id}}\n\n`));
        timer = setInterval(() => {
          seq += 1;
          controller.enqueue(enc.encode(`event: ping\ndata: {"conn":${id},"seq":${seq}}\n\n`));
        }, pingMs);
        console.log(`[S4] conn ${id} open (uptime ${Math.round((Date.now() - startedAt) / 1000)} s)`);
      },
      cancel() {
        clearInterval(timer);
        console.log(`[S4] conn ${id} closed`);
      },
    });
    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-store, no-transform",
        "X-Accel-Buffering": "no",
      },
    });
  },
});
console.log(`[S4] listening on http://127.0.0.1:${server.port} (ping every ${pingMs} ms, idleTimeout 60 s)`);
