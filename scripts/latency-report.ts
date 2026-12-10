// bun scripts/latency-report.ts logs/demo-<time>.log — p95 of request durations against the NFR thresholds.
import { readFileSync } from "node:fs";

export interface RequestLine {
  method: string;
  route: string;
  durationMs: number;
}

export function parseLog(text: string): RequestLine[] {
  const out: RequestLine[] = [];
  for (const line of text.split("\n")) {
    if (!line.startsWith("{")) continue;
    try {
      const e = JSON.parse(line) as Record<string, unknown>;
      if (e.msg === "request" && typeof e.route === "string" && typeof e.durationMs === "number") {
        out.push({ method: String(e.method ?? ""), route: e.route, durationMs: e.durationMs });
      }
    } catch {
      // not a JSON log line
    }
  }
  return out;
}

/** Nearest-rank percentile (p in 0..100); NaN for an empty list. */
export function percentile(values: number[], p: number): number {
  if (values.length === 0) return Number.NaN;
  const sorted = [...values].sort((a, b) => a - b);
  const rank = Math.max(1, Math.ceil((p / 100) * sorted.length));
  return sorted[rank - 1] as number;
}

export interface Row {
  name: string;
  count: number;
  p95: number;
  limitMs: number;
  pass: boolean;
}

/** Route templates as logged (Elysia style), with the method that makes them a special case. */
const isLogin = (l: RequestLine) => l.method === "POST" && l.route === "/auth/login";
const isDishImagePut = (l: RequestLine) => l.method === "PUT" && l.route === "/admin/dishes/:dishId/image";
const isUpload = (l: RequestLine) => l.method === "GET" && l.route === "/uploads/:file";
const isMenu = (l: RequestLine) => l.method === "GET" && l.route === "/menu";

/**
 * NFR2.2: ordinary API p95 <= 300 ms (SSE streams, health, login, dish-image upload and file downloads excluded,
 * they have their own limits); NFR2.4: login p95 <= 1 s; U3: dish image PUT <= 3 s (NFR2.12), GET /uploads <= 200 ms
 * (NFR2.13), and GET /menu <= 300 ms on its own line (NFR2.10).
 */
export function report(lines: RequestLine[]): Row[] {
  const ms = (pick: (l: RequestLine) => boolean) => lines.filter(pick).map((l) => l.durationMs);
  const ordinary = ms(
    (l) =>
      !isLogin(l) &&
      !isDishImagePut(l) &&
      !isUpload(l) &&
      l.route !== "/realtime/stream" &&
      l.route !== "/health",
  );
  const row = (name: string, values: number[], limitMs: number): Row => {
    const p95 = percentile(values, 95);
    return { name, count: values.length, p95, limitMs, pass: values.length === 0 || p95 <= limitMs };
  };
  return [
    row("API (p95)", ordinary, 300),
    row("POST /auth/login (p95)", ms(isLogin), 1000),
    row("GET /menu (p95)", ms(isMenu), 300),
    row("PUT /admin/dishes/{id}/image (p95)", ms(isDishImagePut), 3000),
    row("GET /uploads/{file} (p95)", ms(isUpload), 200),
  ];
}

if (import.meta.main) {
  const file = process.argv[2];
  if (!file) {
    console.error("usage: bun scripts/latency-report.ts logs/demo-<time>.log");
    process.exit(1);
  }
  const rows = report(parseLog(readFileSync(file, "utf8")));
  for (const r of rows) {
    console.log(
      `${r.pass ? "PASS" : "FAIL"} ${r.name}: ${Number.isNaN(r.p95) ? "no data" : `${r.p95} ms`} (limit ${r.limitMs} ms, ${r.count} requests)`,
    );
  }
  if (rows.some((r) => !r.pass)) process.exit(1);
}
