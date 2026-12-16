// U2 end to end over real HTTP and SSE on localhost, on a temp database and a temp uploads folder (fake data):
// the Manager creates a Waiter, names a table, sets a logo; the Waiter signs in and works; the Manager locks the
// Waiter, the SSE stream closes and the next request is 401; renaming a table keeps the old session's name.
import { afterEach, describe, expect, test } from "bun:test";
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createFixture, TEST_PASSWORD } from "../../../../packages/core/test/fixtures.ts";
import { loadConfig } from "../../src/config.ts";
import { startServer } from "../../src/server.ts";

const ORIGIN = "http://localhost:3000";
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 9, 8, 7, 6]);

type Started = Awaited<ReturnType<typeof startServer>>;
const running: Started[] = [];
const dirs: string[] = [];
afterEach(async () => {
  while (running.length) await running.pop()?.stop();
  while (dirs.length) rmSync(dirs.pop() ?? "", { recursive: true, force: true });
});

async function boot() {
  const fx = await createFixture();
  const uploadsDir = mkdtempSync(join(tmpdir(), "u2-e2e-uploads-"));
  dirs.push(uploadsDir);
  const started = await startServer({
    config: loadConfig({ ALLOWED_ORIGINS: ORIGIN, UPLOADS_DIR: uploadsDir, LOG_LEVEL: "error" }),
    database: fx.database,
    webDist: null,
    port: 0,
    uploadsPaired: true,
  });
  running.push(started);
  const base = `http://127.0.0.1:${started.server.port}`;
  const call = (method: string, path: string, cookie: string | null, body?: unknown) => {
    const headers: Record<string, string> = { Origin: ORIGIN };
    if (cookie) headers.Cookie = cookie;
    if (body !== undefined) headers["Content-Type"] = "application/json";
    if (method === "POST") headers["Idempotency-Key"] = crypto.randomUUID();
    return fetch(`${base}${path}`, {
      method,
      headers,
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  };
  const login = async (username: string, password = TEST_PASSWORD) => {
    const res = await call("POST", "/api/auth/login", null, { username, password });
    expect(res.status).toBe(200);
    const raw = res.headers.getSetCookie().find((h) => h.startsWith("staff_session="));
    return (raw as string).split(";")[0] as string;
  };
  return { fx, base, uploadsDir, call, login };
}

describe("U2 e2e: staff and shop administration", () => {
  test("AC1.1.5 NFR6.13 create a Waiter, name a table, set a logo; lock the Waiter and its stream closes and it gets 401", async () => {
    const { fx, base, uploadsDir, call, login } = await boot();
    const manager = await login("manager");

    // The Manager creates a Waiter, who then signs in with the password the Manager chose.
    const made = await call("POST", "/api/admin/accounts", manager, {
      username: "e2e.waiter",
      displayName: "E2E Waiter",
      email: "e2e.waiter@example.test",
      role: "Waiter",
      password: "e2e-password-01",
    });
    expect(made.status).toBe(201);
    const waiterAccount = (await made.json()) as { staffAccountId: string };
    const waiter = await login("e2e.waiter", "e2e-password-01");

    // A new table and a logo.
    const table = await call("POST", "/api/admin/tables", manager, { name: "Window 1", seats: 2 });
    expect(table.status).toBe(201);
    const form = new FormData();
    form.set("logo", new File([PNG], "logo.png", { type: "image/png" }));
    const logo = await fetch(`${base}/api/admin/shop/logo`, {
      method: "PUT",
      headers: { Origin: ORIGIN, Cookie: manager },
      body: form,
    });
    expect(logo.status).toBe(200);
    const shop = (await (await call("GET", "/api/shop", null)).json()) as { logoUrl: string };
    const file = await fetch(`${base}${shop.logoUrl}`);
    expect(file.status).toBe(200);
    expect(new Uint8Array(await file.arrayBuffer())).toEqual(PNG);
    expect(readdirSync(uploadsDir)).toHaveLength(1);

    // The Waiter's SSE stream is open and the Waiter works.
    const stream = await fetch(`${base}/api/realtime/stream?channels=staff`, { headers: { Cookie: waiter } });
    expect(stream.status).toBe(200);
    const reader = (stream.body as ReadableStream<Uint8Array>).getReader();
    expect((await call("GET", "/api/auth/me", waiter)).status).toBe(200);

    // The Manager locks the Waiter: the stream ends and the next request is 401.
    const locked = await call("PATCH", `/api/admin/accounts/${waiterAccount.staffAccountId}`, manager, {
      status: "locked",
    });
    expect(locked.status).toBe(200);
    const ended = await Promise.race([
      (async () => {
        for (;;) {
          const { done } = await reader.read();
          if (done) return true;
        }
      })(),
      Bun.sleep(3000).then(() => false),
    ]);
    expect(ended).toBe(true);
    expect((await call("GET", "/api/auth/me", waiter)).status).toBe(401);
    expect(fx.database.sqlite.query("SELECT status FROM user WHERE username = 'e2e.waiter'").get()).toEqual({
      status: "locked",
    });
  });

  test("BR13.2 renaming a table does not change the name on an existing session; a new session uses the new name", async () => {
    const { fx, call, login } = await boot();
    const manager = await login("manager");
    const t = fx.tables[0];
    if (!t) throw new Error("fixture has tables");
    const opened = await call("POST", "/api/sessions", manager, { tableId: t.id });
    expect(opened.status).toBe(201);
    const first = (await opened.json()) as { session: { sessionId: string; label: string } };

    const renamed = await call("PATCH", `/api/admin/tables/${t.id}`, manager, { name: "Terrace" });
    expect(renamed.status).toBe(200);

    const snap = (await (await call("GET", "/api/realtime/snapshot?channels=staff", manager)).json()) as {
      channels: { staff: { state: { sessions: { session: { sessionId: string }; tableName: string }[] } } };
    };
    const state = snap.channels.staff.state;
    expect(state.sessions.find((s) => s.session.sessionId === first.session.sessionId)?.tableName).toBe(
      t.name,
    );

    const second = (await (await call("POST", "/api/sessions", manager, { tableId: t.id })).json()) as {
      session: { label: string };
    };
    expect(second.session.label.startsWith("Terrace-")).toBe(true);
    expect(second.session.label).not.toBe(first.session.label);
  });
});
