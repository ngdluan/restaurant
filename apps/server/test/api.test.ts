import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { MAX_BODY_BYTES, type OperationId, ROLE_CODE, type Role, X_ROLES } from "@app/contracts";
import { buildRoutes } from "../src/api/routes.ts";
import { loadConfig } from "../src/config.ts";
import { startServer } from "../src/server.ts";
import { createHarness, type Harness, ORIGIN } from "./helpers.ts";

let h: Harness;
beforeEach(async () => {
  h = await createHarness();
});
afterEach(() => h.close());

const ROLES: Role[] = ["SuperAdmin", "Manager", "Waiter", "Kitchen"];
const USERNAME: Record<Role, "owner" | "manager" | "waiter" | "kitchen"> = {
  SuperAdmin: "owner",
  Manager: "manager",
  Waiter: "waiter",
  Kitchen: "kitchen",
};

describe("U1 ApiLayer", () => {
  test("NFR6.1 401 UNAUTHENTICATED when the cookie is missing, with the error envelope and requestId", async () => {
    const res = await h.call("GET", "/api/auth/me");
    expect(res.status).toBe(401);
    const body = (await res.json()) as { code: string; message: string; requestId: string };
    expect(body.code).toBe("UNAUTHENTICATED");
    expect(body.message).toBe("Please sign in");
    expect(body.requestId).toBe(res.headers.get("X-Request-Id") ?? "");
    const bad = await h.call("GET", "/api/auth/me", { cookie: "staff_session=not-a-real-token" });
    expect(bad.status).toBe(401);
  });

  test("NFR6.1 BR1.4 x-roles: a role not listed gets 403 on every implemented route (4 roles x guest)", async () => {
    // A guest device in an open session, to cover the 5th principal.
    const { code } = await h.openSession();
    const guest = (await h.join(code)).cookie;
    const staffCookies = new Map<Role, string>();
    for (const role of ROLES) staffCookies.set(role, await h.login(USERNAME[role]));

    const routes = buildRoutes(h.services).filter((r) => r.auth !== "public");
    expect(routes.length).toBeGreaterThan(15);
    let checked = 0;
    for (const route of routes) {
      const op = route.op as OperationId;
      const allowed = X_ROLES[op] as readonly string[];
      const path = `/api${route.path.replace(/\{(\w+)\}/g, "unknown-id")}`;
      const principals: [string, string, string][] = [
        ...ROLES.map((r) => [r, staffCookies.get(r) ?? "", ROLE_CODE[r]] as [string, string, string]),
        ["Guest", guest, "G"],
      ];
      for (const [name, cookie, roleCode] of principals) {
        // An allowed logout would end this test's own session; only the denied cases matter for it.
        if (route.op === "POST /auth/logout" && allowed.includes(roleCode)) continue;
        const res = await h.call(route.method, path, {
          cookie,
          body: route.method === "GET" ? undefined : {},
        });
        if (!allowed.includes(roleCode)) {
          expect(res.status, `${name} ${route.method} ${route.path}`).toBe(403);
          expect(((await res.json()) as { code: string }).code).toBe("FORBIDDEN");
          checked++;
        } else {
          expect(res.status, `${name} ${route.method} ${route.path}`).not.toBe(401);
          expect(res.status, `${name} ${route.method} ${route.path}`).toBeLessThan(500);
        }
      }
    }
    expect(checked).toBeGreaterThan(25);
  });

  test("NFR6.8 403 when Origin is foreign or missing on a write; Sec-Fetch-Site same-origin is accepted", async () => {
    const body = { username: "manager", password: "x" };
    const foreign = await h.call("POST", "/api/auth/login", {
      body,
      origin: "https://evil.example",
      key: null,
    });
    expect(foreign.status).toBe(403);
    const missing = await h.call("POST", "/api/auth/login", { body, origin: null, key: null });
    expect(missing.status).toBe(403);
    expect(((await missing.json()) as { code: string }).code).toBe("FORBIDDEN");
    const sameSite = await h.call("POST", "/api/auth/login", {
      body,
      origin: null,
      key: null,
      headers: { "Sec-Fetch-Site": "same-origin" },
    });
    expect(sameSite.status).toBe(401); // got past the origin check, then wrong credentials
    const crossSite = await h.call("POST", "/api/auth/login", {
      body,
      origin: null,
      key: null,
      headers: { "Sec-Fetch-Site": "cross-site" },
    });
    expect(crossSite.status).toBe(403);
    // Reads need no Origin.
    expect((await h.call("GET", "/api/shop", { origin: null })).status).toBe(200);
  });

  test("NFR6.7 413 when the body is over 64 KB (declared length and actual size)", async () => {
    const big = "x".repeat(MAX_BODY_BYTES + 10);
    const declared = await h.call("POST", "/api/auth/login", {
      rawBody: big,
      key: null,
      headers: { "Content-Length": String(big.length) },
    });
    expect(declared.status).toBe(413);
    expect(((await declared.json()) as { code: string }).code).toBe("PAYLOAD_TOO_LARGE");
    // No Content-Length (chunked): the size is checked while reading.
    const actual = await h.call("POST", "/api/auth/login", { rawBody: big, key: null });
    expect(actual.status).toBe(413);
  });

  test("NFR6.7 the real Bun.serve rejects an oversized body before the app and keeps the 64 KB limit", async () => {
    const config = loadConfig({ ALLOWED_ORIGINS: ORIGIN, LOG_LEVEL: "error" });
    const running = await startServer({
      config,
      database: h.fx.database,
      webDist: null,
      port: 0,
      services: { clock: h.fx.clock },
    });
    try {
      const url = `http://127.0.0.1:${running.server.port}/api/auth/login`;
      const headers = { "Content-Type": "application/json", Origin: ORIGIN };
      const huge = await fetch(url, { method: "POST", headers, body: "x".repeat(MAX_BODY_BYTES * 4) });
      expect(huge.status).toBe(413);
      const ok = await fetch(url, {
        method: "POST",
        headers,
        body: JSON.stringify({ username: "a", password: "b" }),
      });
      expect(ok.status).toBe(401);
      expect(ok.headers.get("x-content-type-options")).toBe("nosniff");
    } finally {
      // The harness owns the database; only stop the listener.
      running.services.realtime.stop();
      await running.server.stop(true);
    }
  });

  test("NFR6.6 400 VALIDATION_FAILED lists the bad fields", async () => {
    const res = await h.call("POST", "/api/auth/login", { body: { username: "", password: 5 }, key: null });
    expect(res.status).toBe(400);
    const body = (await res.json()) as { code: string; details: { fields: Record<string, string> } };
    expect(body.code).toBe("VALIDATION_FAILED");
    expect(Object.keys(body.details.fields).sort()).toEqual(["password", "username"]);
    const notJson = await h.call("POST", "/api/auth/login", { rawBody: "{oops", key: null });
    expect(notJson.status).toBe(400);
    const cookie = await h.login("manager");
    const noKey = await h.call("POST", "/api/sessions", { cookie, body: { tableId: "t" }, key: null });
    expect(noKey.status).toBe(400); // Idempotency-Key is required on writes
  });

  test("NFR6.8 security headers and X-Request-Id are on every response (success, error, 404)", async () => {
    const responses = [
      await h.call("GET", "/api/shop"),
      await h.call("GET", "/api/auth/me"),
      await h.call("GET", "/api/does-not-exist"),
      await h.call("GET", "/somewhere"),
    ];
    for (const res of responses) {
      expect(res.headers.get("X-Content-Type-Options")).toBe("nosniff");
      expect(res.headers.get("Referrer-Policy")).toBe("same-origin");
      expect(res.headers.get("X-Frame-Options")).toBe("DENY");
      expect(res.headers.get("X-Request-Id")?.length).toBeGreaterThan(10);
    }
    expect(responses[2]?.status).toBe(404);
    const notFound = (await (responses[2] as Response).json()) as { code: string };
    expect(notFound.code).toBe("NOT_FOUND");
  });

  test("NFR7.3 NFR14.4 logs hold the route template only and never the password, cookie or QR code", async () => {
    const cookie = await h.login("manager"); // password in the body
    const { code } = await h.openSession(0, cookie);
    await h.call("GET", `/api/join/${code}`, { cookie });
    await h.call("GET", "/api/some/secret-path-123");
    const text = h.logs.join("\n");
    expect(text).not.toContain("test-only-password");
    expect(text).not.toContain(cookie.split("=")[1] ?? "?");
    expect(text).not.toContain(code);
    expect(text).not.toContain("secret-path-123");
    const lines = h.logs
      .map((l) => JSON.parse(l) as Record<string, unknown>)
      .filter((l) => l.msg === "request");
    expect(lines.some((l) => l.route === "/join/:code" && l.method === "GET")).toBe(true);
    expect(lines.some((l) => l.route === "<unmatched>" && l.status === 404)).toBe(true);
    const login = lines.find((l) => l.route === "/auth/login");
    expect(login).toMatchObject({ level: "info", status: 200 });
    expect(typeof login?.durationMs).toBe("number");
    // 4xx carries errorCode.
    await h.call("GET", "/api/auth/me");
    const last = JSON.parse(h.logs.at(-1) ?? "{}") as { errorCode?: string };
    expect(last.errorCode).toBe("UNAUTHENTICATED");
  });

  test("NFR14.6 GET /health is 200 with the counters, logs at debug only, and is 503 when the database fails", async () => {
    const res = await h.call("GET", "/health");
    expect(res.status).toBe(200);
    const body = (await res.json()) as Record<string, unknown>;
    expect(body).toMatchObject({ status: "ok", db: "ok", sseConnections: 0 });
    expect(typeof body.uptimeSeconds).toBe("number");
    expect((await h.call("GET", "/api/health")).status).toBe(200);
    expect(h.logs.filter((l) => l.includes('"/health"'))).toHaveLength(0);

    h.fx.database.sqlite.close();
    const down = await h.call("GET", "/health");
    expect(down.status).toBe(503);
    expect(await down.json()).toEqual({ status: "degraded", db: "error" });
    // close() in afterEach tolerates an already closed database.
  });
});
