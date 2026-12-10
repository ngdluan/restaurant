import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import type { OrderItemView } from "@app/contracts";
import { createHarness, type Harness, orderOverHttp, parseSse, sseReader } from "./helpers.ts";

let h: Harness;
let kitchen: string;
let waiter: string;
let guest: string;
let sessionId: string;
beforeEach(async () => {
  h = await createHarness();
  kitchen = await h.login("kitchen");
  waiter = await h.login("waiter");
  const manager = await h.login("manager");
  const opened = await h.openSession(0, manager);
  sessionId = opened.sessionId;
  guest = (await h.join(opened.code)).cookie;
});
afterEach(() => h.close());

const open = async (cookie: string, channels: string) =>
  sseReader(await h.call("GET", `/api/realtime/stream?channels=${encodeURIComponent(channels)}`, { cookie }));
const types = (text: string) => parseSse(text).map((e) => (e.data as { type: string }).type);
const post = (path: string, cookie: string, body: unknown) => h.call("POST", path, { cookie, body });

async function cookingWithRequest() {
  const [placed] = await orderOverHttp(h, guest, sessionId, [{ dish: 0 }]);
  const item = (await (
    await post(`/api/items/${placed?.orderItemId}/advance`, kitchen, {
      expectedStatus: "New",
      version: placed?.version,
    })
  ).json()) as OrderItemView;
  const { cancelRequestId } = (await (
    await post(`/api/items/${item.orderItemId}/cancel-requests`, guest, {
      expectedStatus: "Cooking",
      version: item.version,
    })
  ).json()) as { cancelRequestId: string };
  return { item, cancelRequestId };
}

describe("U5 realtime of the new commands", () => {
  test("AC4.3.3 Approve reaches kitchen, staff and the session channel as item.changed then cancel.decided, once each", async () => {
    const { cancelRequestId } = await cookingWithRequest();
    const k = await open(kitchen, "kitchen");
    const w = await open(waiter, "staff");
    const g = await open(guest, `session:${sessionId}`);
    await Promise.all([k.drain(), w.drain(), g.drain()]);
    const res = await post(`/api/cancel-requests/${cancelRequestId}/decision`, kitchen, {
      decision: "approved",
      version: 1,
    });
    expect(res.status).toBe(200);
    expect(types(await k.drain())).toEqual(["item.changed", "cancel.decided"]);
    expect(types(await w.drain())).toEqual(["item.changed", "cancel.decided"]);
    expect(types(await g.drain())).toEqual(["item.changed", "cancel.decided"]);
    await Promise.all([k.cancel(), w.cancel(), g.cancel()]);
  });

  test("BR24.3 Reject sends only cancel.decided; a refused decision (403, 409) sends nothing", async () => {
    const { cancelRequestId } = await cookingWithRequest();
    const k = await open(kitchen, "kitchen");
    await k.drain();
    expect(
      (
        await post(`/api/cancel-requests/${cancelRequestId}/decision`, guest, {
          decision: "approved",
          version: 1,
        })
      ).status,
    ).toBe(403); // a guest is never staff (FR4.4)
    expect(types(await k.drain())).toEqual([]);
    await post(`/api/cancel-requests/${cancelRequestId}/decision`, kitchen, {
      decision: "rejected",
      version: 1,
    });
    expect(types(await k.drain())).toEqual(["cancel.decided"]);
    const late = await post(`/api/cancel-requests/${cancelRequestId}/decision`, kitchen, {
      decision: "approved",
      version: 1,
    });
    expect(late.status).toBe(409);
    expect(types(await k.drain())).toEqual([]);
    await k.cancel();
  });

  test("BR23.6 reverting a Cooking item with a pending request sends cancel.decided (expired) then item.changed", async () => {
    const { item } = await cookingWithRequest();
    const k = await open(kitchen, "kitchen");
    await k.drain();
    const res = await post(`/api/items/${item.orderItemId}/revert`, kitchen, {
      expectedStatus: "Cooking",
      version: item.version,
    });
    expect(res.status).toBe(200);
    expect(types(await k.drain())).toEqual(["cancel.decided", "item.changed"]);
    await k.cancel();
  });

  test("NFR3.4 a reconnect after a Remake finds the item once in the snapshot with the new remakeCount", async () => {
    const [placed] = await orderOverHttp(h, guest, sessionId, [{ dish: 0 }]);
    let item = placed as unknown as OrderItemView;
    for (const [cookie, step] of [
      [kitchen, "advance"],
      [kitchen, "advance"],
      [waiter, "advance"],
    ] as const) {
      item = (await (
        await post(`/api/items/${item.orderItemId}/${step}`, cookie, {
          expectedStatus: item.status,
          version: item.version,
        })
      ).json()) as OrderItemView;
    }
    await post(`/api/items/${item.orderItemId}/remake`, waiter, {
      expectedStatus: "Served",
      version: item.version,
    });
    const snap = (await (
      await h.call("GET", "/api/realtime/snapshot?channels=kitchen", { cookie: kitchen })
    ).json()) as { channels: { kitchen: { state: { tickets: { items: OrderItemView[] }[] } } } };
    const all = snap.channels.kitchen.state.tickets.flatMap((t) => t.items);
    expect(all.filter((i) => i.orderItemId === item.orderItemId)).toHaveLength(1);
    expect(all[0]).toMatchObject({ status: "Cooking", remakeCount: 1 });
  });
});
