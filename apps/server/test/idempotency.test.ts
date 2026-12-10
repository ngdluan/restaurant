import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { DomainError } from "@app/contracts";
import { nameKey, schema } from "@app/db";
import { IDEMPOTENCY_TTL_MS, purgeIdempotency, runIdempotent } from "../src/api/idempotency.ts";
import { defineRoute, type RouteCtx } from "../src/api/pipeline.ts";
import { createHarness, type Harness } from "./helpers.ts";

let h: Harness;
beforeEach(async () => {
  h = await createHarness();
});
afterEach(() => h.close());

const testRoute = defineRoute({ method: "POST", path: "/test", op: "POST /sessions", auth: "staff" });

function ctxFor(key: string, body: unknown = { a: 1 }, actorId = "actor-1"): RouteCtx<unknown> {
  return {
    request: new Request("http://localhost/test", { method: "POST", headers: { "Idempotency-Key": key } }),
    requestId: "req-1",
    actor: { kind: "staff", id: actorId, role: "Manager", displayName: "Manager" },
    params: {},
    query: new URLSearchParams(),
    body,
    cookies: {},
    staffToken: undefined,
    deviceToken: undefined,
  };
}

const categoryCount = () => h.fx.database.db.select().from(schema.category).all().length;
const records = () => h.fx.database.db.select().from(schema.idempotencyRecord).all();

describe("U1 Idempotency", () => {
  test("BR9.1 NFR4.2 the same key with the same body returns the stored result and does not run the business again", async () => {
    const cookie = await h.login("manager");
    const key = crypto.randomUUID();
    const table = h.fx.tables[0]?.id;
    const first = await h.call("POST", "/api/sessions", { cookie, body: { tableId: table }, key });
    const second = await h.call("POST", "/api/sessions", { cookie, body: { tableId: table }, key });
    expect(first.status).toBe(201);
    expect(second.status).toBe(201);
    const a = (await first.json()) as { session: { sessionId: string; label: string } };
    const b = (await second.json()) as { session: { sessionId: string; label: string }; joinUrl: string };
    expect(b.session.sessionId).toBe(a.session.sessionId);
    expect(b.joinUrl).toContain("/join/"); // a fresh QR link: the raw code is never stored
    expect(h.fx.database.db.select().from(schema.tableSession).all()).toHaveLength(1);
    expect(records()).toHaveLength(1);
    expect(JSON.stringify(records()[0]?.responseBody)).not.toContain("joinUrl");
  });

  test("BR9.1 the same key with a different body returns 422 IDEMPOTENCY_KEY_REUSED and runs nothing", async () => {
    const cookie = await h.login("manager");
    const key = crypto.randomUUID();
    const [t1, t2] = h.fx.tables;
    expect((await h.call("POST", "/api/sessions", { cookie, body: { tableId: t1?.id }, key })).status).toBe(
      201,
    );
    const reused = await h.call("POST", "/api/sessions", { cookie, body: { tableId: t2?.id }, key });
    expect(reused.status).toBe(422);
    expect(((await reused.json()) as { code: string }).code).toBe("IDEMPOTENCY_KEY_REUSED");
    expect(h.fx.database.db.select().from(schema.tableSession).all()).toHaveLength(1);
  });

  test("R-09 a 4xx rolls back the partial writes and events, and the error is stored and replayed", () => {
    const key = crypto.randomUUID();
    const channel = "staff" as const;
    const seqBefore = h.services.realtime.seqOf(channel);
    let runs = 0;
    const write = (tx: Parameters<Parameters<typeof runIdempotent>[3]>[0]) => {
      runs++;
      tx.db
        .insert(schema.category)
        .values({
          categoryId: `partial-${runs}`,
          name: "Partial",
          nameKey: nameKey("Partial"),
          sortOrder: 99,
        })
        .run();
      tx.events.push({
        type: "session.opened",
        channels: [channel],
        data: { sessionId: "s", tableId: "t", label: "1-A" },
      });
      throw new DomainError("DISH_UNAVAILABLE", { dishIds: ["x"] });
    };
    const before = categoryCount();
    const first = runIdempotent(h.services, testRoute, ctxFor(key), write);
    expect(first.status).toBe(409);
    expect(categoryCount()).toBe(before); // partial row rolled back
    expect(h.services.realtime.seqOf(channel)).toBe(seqBefore); // event dropped
    expect(records()).toHaveLength(1);
    expect(records()[0]?.status).toBe(409);

    const again = runIdempotent(h.services, testRoute, ctxFor(key), write);
    expect(again.status).toBe(409);
    expect((again.body as { code: string }).code).toBe("DISH_UNAVAILABLE");
    expect(runs).toBe(1); // the retry did not run the business
  });

  test("R-09 a 5xx rolls everything back and stores no key, so a retry runs again", () => {
    const key = crypto.randomUUID();
    let runs = 0;
    const write = (tx: Parameters<Parameters<typeof runIdempotent>[3]>[0]) => {
      runs++;
      tx.db
        .insert(schema.category)
        .values({ categoryId: `boom-${runs}`, name: "Boom", nameKey: nameKey("Boom"), sortOrder: 98 })
        .run();
      throw new Error("disk exploded");
    };
    const before = categoryCount();
    expect(() => runIdempotent(h.services, testRoute, ctxFor(key), write)).toThrow("disk exploded");
    expect(categoryCount()).toBe(before);
    expect(records()).toHaveLength(0);
    expect(() => runIdempotent(h.services, testRoute, ctxFor(key), write)).toThrow("disk exploded");
    expect(runs).toBe(2);
  });

  test("R-02 the same key used by two different actors is two independent keys", async () => {
    const manager = await h.login("manager");
    const owner = await h.login("owner");
    const key = crypto.randomUUID();
    const [t1, t2] = h.fx.tables;
    const a = await h.call("POST", "/api/sessions", { cookie: manager, body: { tableId: t1?.id }, key });
    const b = await h.call("POST", "/api/sessions", { cookie: owner, body: { tableId: t2?.id }, key });
    expect(a.status).toBe(201);
    expect(b.status).toBe(201); // not IDEMPOTENCY_KEY_REUSED: the bodies differ but the actors do too
    expect(h.fx.database.db.select().from(schema.tableSession).all()).toHaveLength(2);
    expect(
      records()
        .map((r) => r.actorId)
        .sort(),
    ).toEqual([h.fx.accounts.manager.id, h.fx.accounts.owner.id].sort());
  });

  test("R-02 records older than 24 hours are purged, newer ones stay", async () => {
    const cookie = await h.login("manager");
    await h.call("POST", "/api/sessions", { cookie, body: { tableId: h.fx.tables[0]?.id } });
    h.fx.clock.advance(IDEMPOTENCY_TTL_MS - 60_000);
    await h.call("POST", "/api/sessions", {
      cookie: await h.login("manager"),
      body: { tableId: h.fx.tables[1]?.id },
    });
    expect(records()).toHaveLength(2);
    expect(purgeIdempotency(h.services)).toBe(0); // nothing is older than 24 h yet
    h.fx.clock.advance(2 * 60_000);
    expect(purgeIdempotency(h.services)).toBe(1); // the first record is now 24 h + 1 min old
    expect(records()).toHaveLength(1);
  });

  test("R-02 two concurrent requests with the same key create one session and return the same result", async () => {
    const cookie = await h.login("manager");
    const key = crypto.randomUUID();
    const body = { tableId: h.fx.tables[0]?.id };
    const [a, b] = await Promise.all([
      h.call("POST", "/api/sessions", { cookie, body, key }),
      h.call("POST", "/api/sessions", { cookie, body, key }),
    ]);
    expect([a.status, b.status]).toEqual([201, 201]);
    const ids = [
      ((await a.json()) as { session: { sessionId: string } }).session.sessionId,
      ((await b.json()) as { session: { sessionId: string } }).session.sessionId,
    ];
    expect(ids[0]).toBe(ids[1] ?? "");
    expect(h.fx.database.db.select().from(schema.tableSession).all()).toHaveLength(1);
  });
});
