import { describe, expect, test } from "bun:test";
import { parseLog, percentile, report } from "../latency-report.ts";

const line = (method: string, route: string, durationMs: number) =>
  JSON.stringify({ time: "t", level: "info", msg: "request", method, route, status: 200, durationMs });

describe("latency-report", () => {
  test("percentile uses nearest rank and parseLog skips non-request lines", () => {
    expect(percentile([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 95)).toBe(10);
    expect(percentile([5], 95)).toBe(5);
    expect(percentile([], 95)).toBeNaN();
    const lines = parseLog(
      [line("GET", "/menu", 12), "not json", JSON.stringify({ msg: "sse.open" })].join("\n"),
    );
    expect(lines).toEqual([{ method: "GET", route: "/menu", durationMs: 12 }]);
  });

  test("API p95 <= 300 ms and login p95 <= 1 s; streams and health are excluded", () => {
    const ok = parseLog(
      [
        line("GET", "/menu", 20),
        line("POST", "/auth/login", 400),
        line("GET", "/realtime/stream", 90000),
      ].join("\n"),
    );
    expect(report(ok).every((r) => r.pass)).toBe(true);
    const slow = parseLog(Array.from({ length: 20 }, () => line("GET", "/menu", 500)).join("\n"));
    expect(report(slow)[0]?.pass).toBe(false);
  });
});

describe("latency-report U3 lines", () => {
  const upload = (ms: number) => line("GET", "/uploads/:file", ms);
  const put = (ms: number) => line("PUT", "/admin/dishes/:dishId/image", ms);

  test("NFR2.12 NFR2.13 image upload and file download are kept out of the 300 ms group and have their own limits", () => {
    const text = [...Array.from({ length: 20 }, () => line("GET", "/menu", 20)), put(2500), upload(150)].join(
      "\n",
    );
    const rows = report(parseLog(text));
    const byName = Object.fromEntries(rows.map((r) => [r.name, r]));
    expect(byName["API (p95)"]?.count).toBe(20); // the 2.5 s upload is not in it
    expect(byName["API (p95)"]?.pass).toBe(true);
    expect(byName["PUT /admin/dishes/{id}/image (p95)"]).toMatchObject({
      count: 1,
      limitMs: 3000,
      pass: true,
    });
    expect(byName["GET /uploads/{file} (p95)"]).toMatchObject({ count: 1, limitMs: 200, pass: true });
    expect(byName["GET /menu (p95)"]).toMatchObject({ count: 20, limitMs: 300, pass: true });
  });

  test("a slow upload (3.1 s) or a slow file download (250 ms) fails its own line and only that line", () => {
    const rows = report(parseLog([put(3100), upload(250), line("GET", "/tables", 10)].join("\n")));
    const failed = rows.filter((r) => !r.pass).map((r) => r.name);
    expect(failed).toEqual(["PUT /admin/dishes/{id}/image (p95)", "GET /uploads/{file} (p95)"]);
  });

  test("GET /menu has its own p95: a slow menu fails the menu line and the general line", () => {
    const rows = report(parseLog(Array.from({ length: 20 }, () => line("GET", "/menu", 400)).join("\n")));
    expect(rows.filter((r) => !r.pass).map((r) => r.name)).toEqual(["API (p95)", "GET /menu (p95)"]);
  });

  test("a line with no requests passes (nothing to judge) and a different method on the same route is not counted", () => {
    const rows = report(parseLog([line("DELETE", "/admin/dishes/:dishId/image", 5000)].join("\n")));
    expect(rows.find((r) => r.name.startsWith("PUT"))?.count).toBe(0);
    expect(rows.find((r) => r.name.startsWith("PUT"))?.pass).toBe(true);
  });
});
