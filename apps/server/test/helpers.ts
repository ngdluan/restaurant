// Integration-test harness: a real core + database (migrated) behind the real ApiLayer, called with
// `api.handle(new Request(...))` (unit-test-instructions.md). Fake data only.

import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join as joinPath } from "node:path";
import type { LlmProvider } from "@app/core";
import { createFixture, type Fixture, TEST_PASSWORD } from "../../../packages/core/test/fixtures.ts";
import { type Api, createApi } from "../src/api/app.ts";
import { type Level, Logger } from "../src/api/logger.ts";
import type { ApiServices } from "../src/api/services.ts";
import { createServices } from "../src/bootstrap.ts";
import { loadConfig } from "../src/config.ts";
import type { PixabayOptions } from "../src/pixabay.ts";
import type { Scheduler } from "../src/realtime/index.ts";

export const ORIGIN = "http://localhost:3000";

export interface CallOptions {
  body?: unknown;
  cookie?: string;
  origin?: string | null;
  key?: string | null;
  headers?: Record<string, string>;
  rawBody?: string;
}

export interface Harness {
  fx: Fixture;
  services: ApiServices;
  api: Api;
  logs: string[];
  /** Callbacks registered by Realtime.start() (manual scheduler; see `tick`). */
  timers: { fn: () => void; everyMs: number }[];
  call(method: string, path: string, options?: CallOptions): Promise<Response>;
  /** Log in and return the `staff_session=...` cookie pair. */
  login(username: "owner" | "manager" | "waiter" | "kitchen"): Promise<string>;
  /** Open a session as the manager; returns ids and the QR code. */
  openSession(
    tableIndex?: number,
    cookie?: string,
  ): Promise<{ sessionId: string; label: string; code: string }>;
  /** Join with a QR code; returns the `guest_device=...` cookie pair. */
  join(
    code: string,
    options?: { cookie?: string; leaveCurrent?: boolean; key?: string },
  ): Promise<{ cookie: string; res: Response }>;
  /** Temp folder for uploaded files, removed by `close()`. */
  uploadsDir: string;
  close(): void;
}

/** GET /admin/permissions as `cookie` (default: the owner must pass it), returns the current matrix. */
export async function readMatrix(
  h: Harness,
  cookie: string,
): Promise<Record<string, Record<string, boolean>>> {
  const res = await h.call("GET", "/api/admin/permissions", { cookie });
  if (res.status !== 200) throw new Error(`read permissions failed: ${res.status}`);
  return ((await res.json()) as { matrix: Record<string, Record<string, boolean>> }).matrix;
}

/**
 * Save the matrix as `cookie` after `edit` changed a copy of the current one (it replaced the old
 * PUT /admin/kitchen-access); `reader` is a cookie allowed to read it. Returns the PUT response.
 */
export async function putPermissions(
  h: Harness,
  cookie: string,
  reader: string,
  edit: (matrix: Record<string, Record<string, boolean>>) => void,
): Promise<Response> {
  const matrix = await readMatrix(h, reader);
  edit(matrix);
  return h.call("PUT", "/api/admin/permissions", { cookie, body: { matrix } });
}

/** Switch `kitchen.operate` per staff role (the old four board switches). */
export function putKitchenAccess(
  h: Harness,
  cookie: string,
  reader: string,
  access: Record<"Waiter" | "Kitchen" | "Manager" | "SuperAdmin", boolean>,
): Promise<Response> {
  return putPermissions(h, cookie, reader, (m) => {
    for (const [role, on] of Object.entries(access)) {
      const row = m[role];
      if (row) row["kitchen.operate"] = on;
    }
  });
}

export interface ItemView {
  orderItemId: string;
  status: string;
  version: number;
  dishName: string;
  unitPrice: number;
  quantity: number;
}

/** Add lines to the session's cart and send the order over HTTP; returns the placed items. */
export async function orderOverHttp(
  h: Harness,
  guest: string,
  sessionId: string,
  lines: { dish: number; quantity?: number; note?: string }[],
): Promise<ItemView[]> {
  for (const l of lines) {
    const add = await h.call("POST", `/api/sessions/${sessionId}/cart/lines`, {
      cookie: guest,
      body: {
        dishId: h.fx.dishes[l.dish]?.id,
        quantity: l.quantity ?? 1,
        ...(l.note ? { note: l.note } : {}),
      },
    });
    if (add.status !== 200) throw new Error(`add line failed: ${add.status} ${await add.text()}`);
  }
  // U4 (BR20.2): send the version of the cart just built.
  const built = (await (
    await h.call("GET", `/api/sessions/${sessionId}/cart`, { cookie: guest })
  ).json()) as {
    version: number;
  };
  const res = await h.call("POST", `/api/sessions/${sessionId}/orders`, {
    cookie: guest,
    body: { cartVersion: built.version },
  });
  if (res.status !== 201) throw new Error(`order failed: ${res.status} ${await res.text()}`);
  return ((await res.json()) as { items: ItemView[] }).items;
}

/** One advance step over HTTP (kitchen cookie for New and Cooking, waiter or kitchen for Ready). */
export async function advanceOverHttp(h: Harness, cookie: string, item: ItemView): Promise<Response> {
  return h.call("POST", `/api/items/${item.orderItemId}/advance`, {
    cookie,
    body: { expectedStatus: item.status, version: item.version },
  });
}

/** Move an item New -> Cooking -> Ready -> Served. Returns the Served item. */
export async function serveOverHttp(
  h: Harness,
  kitchen: string,
  waiter: string,
  item: ItemView,
): Promise<ItemView> {
  let current = item;
  for (const cookie of [kitchen, kitchen, waiter]) {
    const res = await advanceOverHttp(h, cookie, current);
    if (res.status !== 200) throw new Error(`advance failed: ${res.status} ${await res.text()}`);
    current = (await res.json()) as ItemView;
  }
  return current;
}

/** Reads an SSE response in pieces; `drain()` returns what arrived within `idleMs` and whether the stream ended. */
export function sseReader(res: Response) {
  const body = res.body;
  if (!body) throw new Error("response has no body");
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let pending: ReturnType<typeof reader.read> | null = null;
  let closed = false;
  return {
    get closed() {
      return closed;
    },
    async drain(idleMs = 30): Promise<string> {
      let text = "";
      while (!closed) {
        pending ??= reader.read();
        const winner = await Promise.race([pending, Bun.sleep(idleMs).then(() => "idle" as const)]);
        if (winner === "idle") break;
        pending = null;
        if (winner.done) {
          closed = true;
          break;
        }
        text += decoder.decode(winner.value);
      }
      return text;
    },
    cancel: () => reader.cancel(),
  };
}

/** Parse SSE text into events (named events carry JSON `data`). */
export function parseSse(text: string): { id?: string; event?: string; data?: unknown }[] {
  return text
    .split("\n\n")
    .map((block) => block.trim())
    .filter((block) => block.length > 0 && !block.startsWith(":"))
    .map((block) => {
      const out: { id?: string; event?: string; data?: unknown } = {};
      for (const line of block.split("\n")) {
        if (line.startsWith("id: ")) out.id = line.slice(4);
        else if (line.startsWith("event: ")) out.event = line.slice(7);
        else if (line.startsWith("data: ")) out.data = JSON.parse(line.slice(6));
      }
      return out;
    });
}

export function cookiePair(res: Response, name: string): string | undefined {
  for (const header of res.headers.getSetCookie()) {
    if (header.startsWith(`${name}=`)) return header.split(";")[0];
  }
  return undefined;
}

export async function createHarness(
  options: {
    logLevel?: Level;
    path?: string;
    providers?: LlmProvider[];
    assistantChain?: { providerTimeoutMs?: number; totalTimeoutMs?: number };
    /** Dish-edit redesign: a fake Pixabay key and `fetch`; without it the Pixabay routes are "not configured". */
    pixabay?: PixabayOptions;
  } = {},
): Promise<Harness> {
  const fx = await createFixture(options.path);
  const logs: string[] = [];
  const timers: Harness["timers"] = [];
  const scheduler: Scheduler = (fn, everyMs) => {
    timers.push({ fn, everyMs });
    return () => {};
  };
  // Every harness has its own temp uploads folder next to its (temp or in-memory) database: tests never touch
  // the real data/uploads (infrastructure-specification.md, verify-isolation.test.ts).
  const uploadsDir = mkdtempSync(joinPath(tmpdir(), "u2-harness-uploads-"));
  const config = loadConfig({
    ALLOWED_ORIGINS: ORIGIN,
    LOG_LEVEL: options.logLevel ?? "info",
    UPLOADS_DIR: uploadsDir,
  });
  const logger = new Logger({
    level: options.logLevel ?? "info",
    sink: (line) => logs.push(line),
    secrets: [TEST_PASSWORD],
  });
  const services = createServices({
    config,
    database: fx.database,
    clock: fx.clock,
    logger,
    scheduler,
    epoch: "test-epoch",
    // U8: fakes only; a harness without providers has an assistant that answers "unavailable".
    ...(options.providers ? { providers: options.providers } : {}),
    ...(options.assistantChain ? { assistantChain: options.assistantChain } : {}),
    ...(options.pixabay ? { pixabay: options.pixabay } : {}),
  });
  services.realtime.start();
  const api = createApi(services);

  const call: Harness["call"] = (method, path, o = {}) => {
    const headers = new Headers(o.headers);
    if (o.origin !== null) headers.set("Origin", o.origin ?? ORIGIN);
    if (o.cookie) headers.set("Cookie", o.cookie);
    const hasBody = o.body !== undefined || o.rawBody !== undefined;
    if (hasBody) headers.set("Content-Type", "application/json");
    if (method !== "GET" && o.key !== null) headers.set("Idempotency-Key", o.key ?? crypto.randomUUID());
    const init: RequestInit = { method, headers };
    if (hasBody) init.body = o.rawBody ?? JSON.stringify(o.body);
    return api.handle(new Request(`http://localhost:3000${path}`, init));
  };

  const login: Harness["login"] = async (username) => {
    const res = await call("POST", "/api/auth/login", {
      body: { username, password: TEST_PASSWORD },
      key: null,
    });
    const pair = cookiePair(res, "staff_session");
    if (res.status !== 200 || !pair) throw new Error(`login failed for ${username}: ${res.status}`);
    return pair;
  };

  const openSession: Harness["openSession"] = async (tableIndex = 0, cookie) => {
    const staff = cookie ?? (await login("manager"));
    const table = fx.tables[tableIndex];
    const res = await call("POST", "/api/sessions", { cookie: staff, body: { tableId: table?.id } });
    if (res.status !== 201) throw new Error(`open session failed: ${res.status} ${await res.text()}`);
    const body = (await res.json()) as { session: { sessionId: string; label: string }; joinUrl: string };
    return {
      sessionId: body.session.sessionId,
      label: body.session.label,
      code: body.joinUrl.split("/join/")[1] ?? "",
    };
  };

  const join: Harness["join"] = async (code, o = {}) => {
    const res = await call("POST", `/api/join/${code}`, {
      body: o.leaveCurrent ? { leaveCurrent: true } : {},
      ...(o.cookie ? { cookie: o.cookie } : {}),
      ...(o.key ? { key: o.key } : {}),
    });
    return { cookie: cookiePair(res, "guest_device") ?? "", res };
  };

  return {
    fx,
    services,
    api,
    logs,
    timers,
    call,
    login,
    openSession,
    join,
    uploadsDir,
    close: () => {
      services.realtime.stop();
      fx.database.close();
      rmSync(uploadsDir, { recursive: true, force: true });
    },
  };
}
