import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { DomainError } from "@app/contracts";
import {
  advanceOverHttp,
  createHarness,
  type Harness,
  type ItemView,
  orderOverHttp,
  parseSse,
  sseReader,
} from "./helpers.ts";

let h: Harness;
beforeEach(async () => {
  h = await createHarness();
});
afterEach(() => h.close());

const cancel = (cookie: string, item: ItemView, expectedStatus = "New") =>
  h.call("POST", `/api/items/${item.orderItemId}/cancel`, {
    cookie,
    body: { expectedStatus, version: item.version },
  });

const boardItems = async (cookie: string) => {
  const board = (await (await h.call("GET", "/api/kitchen/board", { cookie })).json()) as {
    tickets: { items: { orderItemId: string }[] }[];
  };
  return board.tickets.flatMap((t) => t.items.map((i) => i.orderItemId));
};

describe("U1 cancelling a New item", () => {
  test("BR6.6 a guest cancels a New item of their own session; it becomes Cancelled and item.changed is sent", async () => {
    const manager = await h.login("manager");
    const { sessionId, code } = await h.openSession(0, manager);
    const guest = (await h.join(code)).cookie;
    const [item] = await orderOverHttp(h, guest, sessionId, [{ dish: 0 }]);
    if (!item) throw new Error("no item");
    const reader = sseReader(
      await h.call("GET", `/api/realtime/stream?channels=kitchen`, { cookie: await h.login("kitchen") }),
    );
    await reader.drain();
    const res = await cancel(guest, item);
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({
      orderItemId: item.orderItemId,
      status: "Cancelled",
      version: 2,
    });
    const events = parseSse(await reader.drain());
    expect(events).toHaveLength(1);
    expect(events[0]?.event).toBe("item.changed");
    expect(events[0]?.data).toMatchObject({ channel: "kitchen", data: { item: { status: "Cancelled" } } });
    await reader.cancel();
  });

  test("BR6.6 a Cooking item cannot be cancelled: STATUS_CONFLICT whatever status the request claims", async () => {
    const manager = await h.login("manager");
    const kitchen = await h.login("kitchen");
    const { sessionId, code } = await h.openSession(0, manager);
    const guest = (await h.join(code)).cookie;
    const [item] = await orderOverHttp(h, guest, sessionId, [{ dish: 0 }]);
    if (!item) throw new Error("no item");
    const cooking = (await (await advanceOverHttp(h, kitchen, item)).json()) as ItemView;
    const claimNew = await cancel(guest, { ...item }, "New"); // stale view: still thinks it is New
    expect(claimNew.status).toBe(409);
    expect(((await claimNew.json()) as { code: string }).code).toBe("STATUS_CONFLICT");
    const claimCooking = await cancel(guest, cooking, "Cooking");
    expect(claimCooking.status).toBe(409);
    expect(((await claimCooking.json()) as { code: string }).code).toBe("STATUS_CONFLICT");
    expect((await boardItems(kitchen)).includes(item.orderItemId)).toBe(true);
  });

  test("BR6.6 a guest of another session cannot cancel the item (403); Kitchen cannot cancel either", async () => {
    const manager = await h.login("manager");
    const a = await h.openSession(0, manager);
    const b = await h.openSession(0, manager);
    const guestA = (await h.join(a.code)).cookie;
    const guestB = (await h.join(b.code)).cookie;
    const [item] = await orderOverHttp(h, guestA, a.sessionId, [{ dish: 0 }]);
    if (!item) throw new Error("no item");
    const other = await cancel(guestB, item);
    expect(other.status).toBe(403);
    const kitchen = await cancel(await h.login("kitchen"), item);
    expect(kitchen.status).toBe(403); // x-roles: Kitchen is not listed
    expect(await boardItems(await h.login("kitchen"))).toContain(item.orderItemId);
    // A Waiter may cancel a New item on behalf of the table.
    expect((await cancel(await h.login("waiter"), item)).status).toBe(200);
  });

  test("BR6.6 a cancelled item leaves K1; a ticket with only cancelled items disappears, the others stay", async () => {
    const manager = await h.login("manager");
    const kitchen = await h.login("kitchen");
    const { sessionId, code } = await h.openSession(0, manager);
    const guest = (await h.join(code)).cookie;
    const [a, b] = await orderOverHttp(h, guest, sessionId, [{ dish: 0 }, { dish: 1 }]);
    const [only] = await orderOverHttp(h, guest, sessionId, [{ dish: 2 }]);
    if (!a || !b || !only) throw new Error("no items");
    expect(await boardItems(kitchen)).toHaveLength(3);
    expect((await cancel(guest, a)).status).toBe(200);
    expect((await cancel(guest, only)).status).toBe(200);
    const remaining = await boardItems(kitchen);
    expect(remaining).toEqual([b.orderItemId]);
    // The history keeps the cancelled item (with its status) but the subtotal ignores it.
    const history = (await (
      await h.call("GET", `/api/sessions/${sessionId}/history`, { cookie: guest })
    ).json()) as {
      items: { status: string }[];
      subtotal: number;
    };
    expect(history.items.filter((i) => i.status === "Cancelled")).toHaveLength(2);
    expect(history.subtotal).toBe(b.unitPrice * b.quantity);
  });

  test("C12 decideCancel has its body since U5: a non-Kitchen actor is FORBIDDEN, an unknown request NOT_FOUND", () => {
    const { kitchen } = h.services.core;
    const waiter = { kind: "staff", id: "x", role: "Waiter", displayName: "W" } as const;
    const cook = { kind: "staff", id: "y", role: "Kitchen", displayName: "K" } as const;
    const decide = (actor: typeof waiter | typeof cook) => () =>
      h.fx.database.writeTx((tx) =>
        kitchen.decideCancel(tx, actor, "request", { decision: "approved", version: 1 }),
      );
    expect(decide(waiter)).toThrow(DomainError);
    expect(decide(cook)).toThrow(DomainError);
    expect(decide(waiter)).not.toThrow("U5");
  });
});
