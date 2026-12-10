import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import type { KitchenChannelState, OrderItemView } from "@app/contracts";
import { createHarness, type Harness, orderOverHttp } from "./helpers.ts";

let h: Harness;
let guest: string;
let sessionId: string;
let kitchen: string;
beforeEach(async () => {
  h = await createHarness();
  const manager = await h.login("manager");
  kitchen = await h.login("kitchen");
  const opened = await h.openSession(0, manager);
  sessionId = opened.sessionId;
  guest = (await h.join(opened.code)).cookie;
});
afterEach(() => h.close());

const board = async () =>
  (await (await h.call("GET", "/api/kitchen/board", { cookie: kitchen })).json()) as KitchenChannelState;

describe("FR6.1 / FR7 over HTTP", () => {
  test("a cancelled New item leaves the tickets and shows in cancelledToday; the cooking stamp shows after advance", async () => {
    const [a, b] = (await orderOverHttp(h, guest, sessionId, [{ dish: 0 }, { dish: 1 }])) as [
      OrderItemView,
      OrderItemView,
    ];
    const cancel = await h.call("POST", `/api/items/${a.orderItemId}/cancel`, {
      cookie: guest,
      body: { expectedStatus: "New", version: a.version },
    });
    expect(cancel.status).toBe(200);
    const advanced = await h.call("POST", `/api/items/${b.orderItemId}/advance`, {
      cookie: kitchen,
      body: { expectedStatus: "New", version: b.version },
    });
    expect(advanced.status).toBe(200);
    const state = await board();
    expect(state.tickets.flatMap((t) => t.items.map((i) => i.orderItemId))).toEqual([b.orderItemId]);
    expect(state.cancelledToday?.map((i) => [i.orderItemId, i.status])).toEqual([
      [a.orderItemId, "Cancelled"],
    ]);
    const cooking = state.tickets[0]?.items[0];
    expect(cooking?.status).toBe("Cooking");
    expect(typeof cooking?.cookingStartedAt).toBe("string");
    expect(cooking?.readyAt).toBeNull();
  });
});
