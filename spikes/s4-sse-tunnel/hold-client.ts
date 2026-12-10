// Spike S4 (throwaway): hold one SSE connection for N minutes and count pings.
// Usage: bun run spikes/s4-sse-tunnel/hold-client.ts <baseUrl> <minutes>
const baseUrl = process.argv[2] ?? "http://127.0.0.1:3104";
const minutes = Number(process.argv[3] ?? 10);
const deadline = Date.now() + minutes * 60_000;

const res = await fetch(`${baseUrl}/events`, { headers: { Accept: "text/event-stream" } });
if (!res.ok || !res.body) {
  console.error(`[S4-client] FAIL: HTTP ${res.status}`);
  process.exit(1);
}
const reader = res.body.getReader();
const dec = new TextDecoder();
let pings = 0;
let buffer = "";
let closedEarly = false;
while (Date.now() < deadline) {
  const remaining = deadline - Date.now();
  const chunk = await Promise.race([
    reader.read(),
    Bun.sleep(remaining).then(() => ({ done: false, value: undefined, timeout: true }) as const),
  ]);
  if ("timeout" in chunk) break;
  if (chunk.done) {
    closedEarly = true;
    break;
  }
  buffer += dec.decode(chunk.value, { stream: true });
  const frames = buffer.split("\n\n");
  buffer = frames.pop() ?? "";
  pings += frames.filter((f) => f.startsWith("event: ping")).length;
}
await reader.cancel();
const expected = Math.floor((minutes * 60) / 15);
const ok = !closedEarly && pings >= expected - 1;
console.log(
  `[S4-client] ${ok ? "PASS" : "FAIL"}: held ${minutes} min, pings=${pings} (expected ~${expected}), closedEarly=${closedEarly}`,
);
process.exit(ok ? 0 : 1);
