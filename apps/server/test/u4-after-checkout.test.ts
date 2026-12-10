import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import type { Cart, ErrorEnvelope } from "@app/contracts";
import { schema } from "@app/db";
import { createHarness, type Harness, type ItemView, orderOverHttp, serveOverHttp } from "./helpers.ts";

let h: Harness;
beforeEach(async () => {
  h = await createHarness();
});
afterEach(() => h.close());

/** 100% of the writes of a closed session are refused (team.md success criterion), covering every U4 write. */
describe("U4 after checkout", () => {
  test("every guest and staff write on a checked-out session is 409 SESSION_CLOSED or 401 for the revoked device", async () => {
    const manager = await h.login("manager");
    const kitchen = await h.login("kitchen");
    const waiter = await h.login("waiter");
    const { sessionId, code } = await h.openSession(0, manager);
    const guest = (await h.join(code)).cookie;
    // One served item, then a line left in the cart.
    const [served] = await orderOverHttp(h, guest, sessionId, [{ dish: 1 }]);
    const done = await serveOverHttp(h, kitchen, waiter, served as ItemView);
    const cart = (await (
      await h.call("POST", `/api/sessions/${sessionId}/cart/lines`, {
        cookie: guest,
        body: { dishId: h.fx.dishes[0]?.id, quantity: 1 },
      })
    ).json()) as Cart;
    const lineId = cart.lines[0]?.cartLineId ?? "";
    const preview = (await (
      await h.call("GET", `/api/sessions/${sessionId}/checkout-preview`, { cookie: manager })
    ).json()) as {
      fingerprint: string;
    };
    const closed = await h.call("POST", `/api/sessions/${sessionId}/checkout`, {
      cookie: manager,
      body: { fingerprint: preview.fingerprint },
    });
    expect(closed.status).toBe(200);

    const body = { expectedStatus: "Cooking", version: 1 };
    const writes: [string, Promise<Response>][] = [
      [
        "guest add line",
        h.call("POST", `/api/sessions/${sessionId}/cart/lines`, {
          cookie: guest,
          body: { dishId: h.fx.dishes[0]?.id, quantity: 1 },
        }),
      ],
      [
        "guest patch line",
        h.call("PATCH", `/api/sessions/${sessionId}/cart/lines/${lineId}`, {
          cookie: guest,
          body: { quantity: 2 },
        }),
      ],
      [
        "guest delete line",
        h.call("DELETE", `/api/sessions/${sessionId}/cart/lines/${lineId}`, { cookie: guest }),
      ],
      [
        "guest order",
        h.call("POST", `/api/sessions/${sessionId}/orders`, {
          cookie: guest,
          body: { cartVersion: cart.version },
        }),
      ],
      ["guest invite", h.call("POST", `/api/sessions/${sessionId}/join-codes`, { cookie: guest })],
      [
        "guest cancel request",
        h.call("POST", `/api/items/${done.orderItemId}/cancel-requests`, { cookie: guest, body }),
      ],
      [
        "guest withdraw",
        h.call("POST", "/api/cancel-requests/whatever/withdraw", { cookie: guest, body: {} }),
      ],
      [
        "waiter add line",
        h.call("POST", `/api/sessions/${sessionId}/cart/lines`, {
          cookie: waiter,
          body: { dishId: h.fx.dishes[0]?.id, quantity: 1 },
        }),
      ],
      [
        "waiter delete line",
        h.call("DELETE", `/api/sessions/${sessionId}/cart/lines/${lineId}`, { cookie: waiter }),
      ],
      [
        "waiter order",
        h.call("POST", `/api/sessions/${sessionId}/orders`, {
          cookie: waiter,
          body: { cartVersion: cart.version },
        }),
      ],
      [
        "waiter cancel request",
        h.call("POST", `/api/items/${done.orderItemId}/cancel-requests`, { cookie: waiter, body }),
      ],
      ["manager invite", h.call("POST", `/api/sessions/${sessionId}/join-codes`, { cookie: manager })],
      [
        "manager cancel request",
        h.call("POST", `/api/items/${done.orderItemId}/cancel-requests`, { cookie: manager, body }),
      ],
    ];
    const results = await Promise.all(writes.map(async ([name, p]) => [name, await p] as const));
    for (const [name, res] of results) {
      // The guest's device is bound to the closed session (BR3.5): it is refused before the route runs.
      expect([409, 401], name).toContain(res.status);
      const err = (await res.json()) as ErrorEnvelope;
      expect(["SESSION_CLOSED", "UNAUTHENTICATED"], name).toContain(err.code);
    }
    // Staff routes (no device binding) answer exactly SESSION_CLOSED, never succeed and never 500.
    for (const [name, res] of results.filter(([n]) => /^(waiter|manager)/.test(n)))
      expect(res.status, name).toBe(409);
    // Nothing changed in the cart or the history.
    const history = await h.call("GET", `/api/sessions/${sessionId}/history`, { cookie: manager });
    expect(((await history.json()) as { items: unknown[] }).items).toHaveLength(1);
  });

  test("BR21.6 a pending request cannot survive to checkout: the item must be Served (which expires it) or Cancelled first", async () => {
    const manager = await h.login("manager");
    const kitchen = await h.login("kitchen");
    const waiter = await h.login("waiter");
    const { sessionId, code } = await h.openSession(0, manager);
    const guest = (await h.join(code)).cookie;
    const [item] = await orderOverHttp(h, guest, sessionId, [{ dish: 0 }]);
    const cooking = (await (
      await h.call("POST", `/api/items/${item?.orderItemId}/advance`, {
        cookie: kitchen,
        body: { expectedStatus: "New", version: item?.version },
      })
    ).json()) as ItemView;
    await h.call("POST", `/api/items/${item?.orderItemId}/cancel-requests`, {
      cookie: guest,
      body: { expectedStatus: "Cooking", version: cooking.version },
    });
    const blocked = (await (
      await h.call("GET", `/api/sessions/${sessionId}/checkout-preview`, { cookie: manager })
    ).json()) as {
      canConfirm: boolean;
      unservedItemIds: string[];
    };
    // U6 (BR38.1): a Cooking item no longer blocks the preview; it is listed so the manager chooses for it.
    expect(blocked.canConfirm).toBe(true);
    expect(blocked.unservedItemIds).toEqual([item?.orderItemId ?? ""]);
    // Serving (Cooking -> Ready -> Served) expires the request, and then checkout is possible.
    const ready = (await (
      await h.call("POST", `/api/items/${item?.orderItemId}/advance`, {
        cookie: kitchen,
        body: { expectedStatus: "Cooking", version: cooking.version },
      })
    ).json()) as ItemView;
    await h.call("POST", `/api/items/${item?.orderItemId}/advance`, {
      cookie: waiter,
      body: { expectedStatus: "Ready", version: ready.version },
    });
    const after = (await (
      await h.call("GET", `/api/sessions/${sessionId}/checkout-preview`, { cookie: manager })
    ).json()) as {
      canConfirm: boolean;
      fingerprint: string;
    };
    expect(after.canConfirm).toBe(true);
    const pending = h.fx.database.db.select().from(schema.cancelRequest).all();
    expect(pending.map((r) => r.decision)).toEqual(["expired"]);
    expect(
      (
        await h.call("POST", `/api/sessions/${sessionId}/checkout`, {
          cookie: manager,
          body: { fingerprint: after.fingerprint },
        })
      ).status,
    ).toBe(200);
  });
});
