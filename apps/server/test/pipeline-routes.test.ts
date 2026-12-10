import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { idempotencyRecord } from "@app/db/schema/api";
import { defineRoute, requestMeta, runRoute } from "../src/api/pipeline.ts";
import { createHarness, type Harness } from "./helpers.ts";

let h: Harness;
beforeEach(async () => {
  h = await createHarness();
});
afterEach(() => h.close());

/** Runs a hand-made route through the real `runRoute` (auth, x-roles, body, prepare, transaction, cleanup). */
async function run(
  route: ReturnType<typeof defineRoute>,
  init: { cookie?: string; body?: BodyInit; headers?: Record<string, string>; duplex?: boolean } = {},
) {
  const headers = new Headers(init.headers);
  if (init.cookie) headers.set("Cookie", init.cookie);
  const req: RequestInit & { duplex?: "half" } = { method: route.method, headers };
  if (init.body !== undefined) {
    req.body = init.body;
    if (init.duplex) req.duplex = "half";
  }
  const request = new Request("http://localhost:3000/api/admin/shop/logo", req);
  requestMeta.set(request, { requestId: "test", route: "<unmatched>" });
  return runRoute(h.services, route as never, request, {});
}

const idemRows = () => h.fx.database.db.select().from(idempotencyRecord).all().length;

describe("U2 RouteDef: bodyKind, prepare, cleanup, idempotency false", () => {
  test("NFR6.16 a caller who is not signed in never gets the 2 MB body read (prepare is not reached)", async () => {
    let pulled = 0;
    let prepared = false;
    const route = defineRoute({
      method: "PUT",
      path: "/admin/shop/logo",
      op: "PUT /admin/shop/logo",
      auth: "staff",
      bodyKind: "multipart",
      idempotency: false,
      prepare: async () => {
        prepared = true;
        return {};
      },
      write: () => ({ status: 200 }),
    });
    const stream = new ReadableStream<Uint8Array>({
      pull(c) {
        pulled += 1;
        c.enqueue(new Uint8Array(64 * 1024));
        if (pulled >= 32) c.close(); // 2 MB on offer
      },
    });
    const res = await run(route, { body: stream, duplex: true });
    expect(res.status).toBe(401);
    expect(prepared).toBe(false);
    expect(pulled).toBeLessThanOrEqual(1); // at most the first chunk the runtime pre-read; never the 2 MB
    // A Waiter is turned away by x-roles before prepare as well.
    const waiter = await h.login("waiter");
    const forbidden = await run(route, { cookie: waiter, body: "x" });
    expect(forbidden.status).toBe(403);
    expect(prepared).toBe(false);
  });

  test("NFR4.4 bodyKind multipart skips JSON parsing and validation; prepare result reaches write as ctx.prepared", async () => {
    const seen: unknown[] = [];
    const route = defineRoute({
      method: "PUT",
      path: "/admin/shop/logo",
      op: "PUT /admin/shop/logo",
      auth: "staff",
      bodyKind: "multipart",
      idempotency: false,
      prepare: async (ctx) => {
        const bytes = await ctx.request.arrayBuffer();
        return { size: bytes.byteLength };
      },
      write: (_tx, ctx) => {
        seen.push(ctx.prepared);
        return { status: 200, body: { ok: true } };
      },
    });
    const manager = await h.login("manager");
    const res = await run(route, { cookie: manager, body: "--b\r\nnot json at all\r\n--b--" });
    expect(res.status).toBe(200);
    expect(seen).toEqual([{ size: "--b\r\nnot json at all\r\n--b--".length }]);
  });

  test("NFR4.4 cleanup(prepared) runs when write throws, and not when write succeeds", async () => {
    const cleaned: unknown[] = [];
    const make = (fail: boolean) =>
      defineRoute({
        method: "PUT",
        path: "/admin/shop/logo",
        op: "PUT /admin/shop/logo",
        auth: "staff",
        bodyKind: "multipart",
        idempotency: false,
        prepare: async () => ({ file: fail ? "new-bad" : "new-good" }),
        cleanup: (p) => {
          cleaned.push(p);
        },
        write: () => {
          if (fail) throw new Error("write failed");
          return { status: 200 };
        },
      });
    const manager = await h.login("manager");
    const bad = await run(make(true), { cookie: manager, body: "x" });
    expect(bad.status).toBe(500);
    const good = await run(make(false), { cookie: manager, body: "x" });
    expect(good.status).toBe(200);
    expect(cleaned).toEqual([{ file: "new-bad" }]);
  });

  test("NFR5.1 the actor is re-read inside the transaction: a session ended after prepare is a 401 and cleanup runs", async () => {
    const cleaned: unknown[] = [];
    const manager = await h.login("manager");
    const route = defineRoute({
      method: "PUT",
      path: "/admin/shop/logo",
      op: "PUT /admin/shop/logo",
      auth: "staff",
      bodyKind: "multipart",
      idempotency: false,
      prepare: async (ctx) => {
        h.services.core.staffAccess.logout(ctx.staffToken ?? ""); // the session ends while the file is prepared
        return { file: "f" };
      },
      cleanup: (p) => {
        cleaned.push(p);
      },
      write: () => ({ status: 200 }),
    });
    const res = await run(route, { cookie: manager, body: "x" });
    expect(res.status).toBe(401);
    expect(cleaned).toEqual([{ file: "f" }]);
  });

  test("NFR4.5 idempotency: false needs no Idempotency-Key and leaves the key table alone", async () => {
    const route = defineRoute({
      method: "DELETE",
      path: "/admin/shop/logo",
      op: "DELETE /admin/shop/logo",
      auth: "staff",
      idempotency: false,
      write: () => ({ status: 200, body: { done: true } }),
    });
    const manager = await h.login("manager");
    const before = idemRows();
    const res = await run(route, { cookie: manager });
    expect(res.status).toBe(200);
    expect(idemRows()).toBe(before);
    // The default (idempotency undefined) still demands the key.
    const keyed = defineRoute({
      method: "DELETE",
      path: "/admin/shop/logo",
      op: "DELETE /admin/shop/logo",
      auth: "staff",
      write: () => ({ status: 200 }),
    });
    expect((await run(keyed, { cookie: manager })).status).toBe(400);
  });
});
