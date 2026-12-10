import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { ITEM_STATUS_PER_MINUTE, WRITES_PER_MINUTE } from "../src/api/rate-limit.ts";
import { createHarness, type Harness, orderOverHttp } from "./helpers.ts";

let h: Harness;
let kitchen: string;
let manager: string;
let sessionId: string;
let guest: string;
beforeEach(async () => {
  h = await createHarness();
  kitchen = await h.login("kitchen");
  manager = await h.login("manager");
  const opened = await h.openSession(0, manager);
  sessionId = opened.sessionId;
  guest = (await h.join(opened.code)).cookie;
});
afterEach(() => h.close());

const advanceStale = (id: string, cookie = kitchen) =>
  h.call("POST", `/api/items/${id}/advance`, { cookie, body: { expectedStatus: "New", version: 99 } });

describe("U5 item status rate ceiling", () => {
  test("NFR6.32 the ceiling is 240 for the status group, above the general 120", () => {
    expect(ITEM_STATUS_PER_MINUTE).toBe(240);
    expect(ITEM_STATUS_PER_MINUTE).toBeGreaterThan(WRITES_PER_MINUTE);
  });

  test("NFR6.32 'All →' of 20 items in a row is never refused, and 130 status commands pass the old 120 ceiling", async () => {
    const items = await orderOverHttp(
      h,
      guest,
      sessionId,
      Array.from({ length: 20 }, () => ({ dish: 0 })),
    );
    for (const item of items) {
      const res = await h.call("POST", `/api/items/${item.orderItemId}/advance`, {
        cookie: kitchen,
        body: { expectedStatus: "New", version: item.version },
      });
      expect(res.status).toBe(200);
    }
    const id = items[0]?.orderItemId ?? "";
    for (let i = 0; i < 110; i++) expect((await advanceStale(id)).status).toBe(409);
  });

  test("NFR6.32 the 241st command of an account in one minute is 429 with Retry-After and ONE log line", async () => {
    const [item] = await orderOverHttp(h, guest, sessionId, [{ dish: 0 }]);
    const id = item?.orderItemId ?? "";
    for (let i = 0; i < ITEM_STATUS_PER_MINUTE; i++) expect((await advanceStale(id)).status).toBe(409);
    const refused = await advanceStale(id);
    expect(refused.status).toBe(429);
    expect(Number(refused.headers.get("Retry-After"))).toBeGreaterThanOrEqual(1);
    await advanceStale(id);
    const lines = h.logs.map((l) => JSON.parse(l) as { msg: string }).filter((l) => l.msg === "rate_limited");
    expect(lines).toHaveLength(1);
    h.fx.clock.advance(61_000);
    expect((await advanceStale(id)).status).toBe(409);
  });

  test("NFR6.32 revert, remake and decision share the status key; another account has its own", async () => {
    const [item] = await orderOverHttp(h, guest, sessionId, [{ dish: 0 }]);
    const id = item?.orderItemId ?? "";
    for (let i = 0; i < ITEM_STATUS_PER_MINUTE; i++) await advanceStale(id);
    const body = { expectedStatus: "Served", version: 1 };
    expect((await h.call("POST", `/api/items/${id}/revert`, { cookie: kitchen, body })).status).toBe(429);
    expect((await h.call("POST", `/api/items/${id}/remake`, { cookie: kitchen, body })).status).toBe(429);
    const decision = await h.call("POST", "/api/cancel-requests/x/decision", {
      cookie: kitchen,
      body: { decision: "approved", version: 1 },
    });
    expect(decision.status).toBe(429);
    const waiter = await h.login("waiter");
    // Waiter may operate the board now (FR4.4): the stale command is a 409, not a 429, so it has its own key.
    expect((await advanceStale(id, waiter)).status).toBe(409);
  });

  test("NFR6.32 other write routes keep the general 120 key and do not consume the status key", async () => {
    const [item] = await orderOverHttp(h, guest, sessionId, [{ dish: 0 }]);
    const id = item?.orderItemId ?? "";
    for (let i = 0; i < ITEM_STATUS_PER_MINUTE; i++) await advanceStale(id);
    // The guest's cart writes use `w:device:*`, untouched by the kitchen's status key.
    const add = await h.call("POST", `/api/sessions/${sessionId}/cart/lines`, {
      cookie: guest,
      body: { dishId: h.fx.dishes[0]?.id, quantity: 1 },
    });
    expect(add.status).toBe(200);
  });
});
