import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import type { Actor, Cart, Role } from "@app/contracts";
import { ulid } from "@app/core/ids";
import { schema, tableNameKey } from "@app/db";
import { createHarness, type Harness } from "./helpers.ts";

let h: Harness;
beforeEach(async () => {
  h = await createHarness();
});
afterEach(() => h.close());

describe("U4 performance (NFR1)", () => {
  test("a cart of 40 lines is read and ordered within the budget", async () => {
    const manager = await h.login("manager");
    const { sessionId, code } = await h.openSession(0, manager);
    const guest = (await h.join(code)).cookie;
    let cart: Cart | undefined;
    for (let i = 0; i < 40; i++) {
      const res = await h.call("POST", `/api/sessions/${sessionId}/cart/lines`, {
        cookie: guest,
        body: { dishId: h.fx.dishes[i % h.fx.dishes.length]?.id, quantity: 1 },
      });
      cart = (await res.json()) as Cart;
    }
    expect(cart?.lines).toHaveLength(40);
    const t0 = performance.now();
    const read = await h.call("GET", `/api/sessions/${sessionId}/cart`, { cookie: guest });
    expect(read.status).toBe(200);
    const order = await h.call("POST", `/api/sessions/${sessionId}/orders`, {
      cookie: guest,
      body: { cartVersion: cart?.version },
    });
    expect(order.status).toBe(201);
    expect(performance.now() - t0).toBeLessThan(1000);
  });

  test("GET /tables with 20 tables x 10 open cancel requests answers within 300 ms", async () => {
    const { core, database } = h.services;
    const { accounts } = h.fx;
    const staff = (a: { id: string; role: Role }, name: string): Actor => ({
      kind: "staff",
      id: a.id,
      role: a.role,
      displayName: name,
    });
    const manager = staff(accounts.manager, "Manager (test)");
    const kitchen = staff(accounts.kitchen, "Kitchen (test)");
    // 18 more tables on top of the 2 of the fixture.
    const tableIds = h.fx.tables.map((t) => t.id);
    database.writeTx(({ db }) => {
      for (let n = h.fx.tables.length + 1; n <= 20; n++) {
        const tableId = ulid();
        db.insert(schema.diningTable)
          .values({ tableId, name: String(n), nameKey: tableNameKey(String(n)) })
          .run();
        tableIds.push(tableId);
      }
    });
    for (const tableId of tableIds) {
      database.writeTx((tx) => {
        const opened = core.tableSessions.openSession(tx, manager, tableId);
        const sessionId = opened.session.sessionId;
        const joined = core.tableSessions.join(tx, opened.joinCode.code, undefined, false);
        const guest: Actor = { kind: "device", id: joined.guestDeviceId, role: "Guest", sessionId };
        for (let i = 0; i < 10; i++)
          core.sharedCart.addLine(tx, guest, sessionId, {
            dishId: h.fx.dishes[i % 6]?.id ?? "",
            quantity: 1,
          });
        const placed = core.sharedCart.submit(
          tx,
          guest,
          sessionId,
          crypto.randomUUID(),
          core.sharedCart.getCart(tx.db, sessionId).version,
        );
        for (const item of placed.items) {
          const cooking = core.kitchen.advance(tx, kitchen, item.orderItemId, {
            expectedStatus: item.status,
            version: item.version,
          });
          core.kitchen.requestCancel(tx, guest, cooking.orderItemId, {
            expectedStatus: "Cooking",
            version: cooking.version,
          });
        }
      });
    }
    const managerCookie = await h.login("manager");
    const t0 = performance.now();
    const res = await h.call("GET", "/api/tables", { cookie: managerCookie });
    const elapsed = performance.now() - t0;
    expect(res.status).toBe(200);
    const tables = (await res.json()) as { openSessions: { pendingCancelRequests: number }[] }[];
    expect(tables).toHaveLength(20);
    expect(
      tables.every((t) => t.openSessions.length === 1 && t.openSessions[0]?.pendingCancelRequests === 10),
    ).toBe(true);
    expect(database.db.select().from(schema.cancelRequest).all()).toHaveLength(200);
    expect(elapsed).toBeLessThan(300);
  });
});
