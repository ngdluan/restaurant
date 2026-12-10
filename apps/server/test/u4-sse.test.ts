import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import type { OrderItemView, SessionChannelState, Snapshot } from "@app/contracts";
import { createHarness, type Harness, parseSse, sseReader } from "./helpers.ts";

let h: Harness;
let guest: string;
let sessionId: string;
let kitchen: string;
let channel = "";
beforeEach(async () => {
  h = await createHarness();
  const opened = await h.openSession(0);
  sessionId = opened.sessionId;
  channel = `session:${sessionId}`;
  guest = (await h.join(opened.code)).cookie;
  kitchen = await h.login("kitchen");
});
afterEach(() => h.close());

const open = async (cookie: string, channels: string) =>
  sseReader(await h.call("GET", `/api/realtime/stream?channels=${encodeURIComponent(channels)}`, { cookie }));
const snapshot = async (cookie: string, channels: string) =>
  (await (
    await h.call("GET", `/api/realtime/snapshot?channels=${encodeURIComponent(channels)}`, { cookie })
  ).json()) as Snapshot;
const add = (dish: number) =>
  h.call("POST", `/api/sessions/${sessionId}/cart/lines`, {
    cookie: guest,
    body: { dishId: h.fx.dishes[dish]?.id, quantity: 1 },
  });
const cartVersion = async () =>
  (
    (await (await h.call("GET", `/api/sessions/${sessionId}/cart`, { cookie: guest })).json()) as {
      version: number;
    }
  ).version;
const order = async (key: string = crypto.randomUUID()) =>
  h.call("POST", `/api/sessions/${sessionId}/orders`, {
    cookie: guest,
    key,
    body: { cartVersion: await cartVersion() },
  });
const state = (snap: Snapshot) => snap.channels[`session:${sessionId}`]?.state as SessionChannelState;

describe("U4 realtime: reconnect loses nothing and duplicates nothing", () => {
  test("NFR3.4 events keep a strictly increasing seq; cart.changed and order.placed reach the session channel once each", async () => {
    const reader = await open(guest, `session:${sessionId}`);
    await reader.drain();
    await add(0);
    await add(1);
    await order();
    const events = parseSse(await reader.drain()).map(
      (e) => e.data as { seq: number; type: string; channel: string },
    );
    // Two adds, then the order (order.placed first, then the emptied cart).
    expect(events.map((e) => e.type)).toEqual([
      "cart.changed",
      "cart.changed",
      "order.placed",
      "cart.changed",
    ]);
    expect(events.map((e) => e.seq)).toEqual([1, 2, 3, 4]);
    expect(new Set(events.map((e) => e.channel))).toEqual(new Set([`session:${sessionId}`]));
    await reader.cancel();
  });

  test("NFR3.4 a drop while writes continue: the snapshot on reconnect holds each order's items exactly once, in the right seq", async () => {
    const before = await snapshot(guest, channel);
    const first = await open(guest, channel);
    await first.drain();
    await add(0);
    await order();
    await first.cancel(); // the phone loses the connection here
    // These happen while the client is offline.
    await add(1);
    await add(2);
    const key = crypto.randomUUID();
    const version = await cartVersion();
    const sent = (await (await order(key)).json()) as { orderId: string };
    const lostResponseRetry = (await (
      await h.call("POST", `/api/sessions/${sessionId}/orders`, {
        cookie: guest,
        key,
        body: { cartVersion: version },
      })
    ).json()) as { orderId: string };
    expect(lostResponseRetry.orderId).toBe(sent.orderId); // the retry with the same key makes no second order
    const after = await snapshot(guest, channel);
    const items = state(after).items;
    expect(items).toHaveLength(3);
    expect(new Set(items.map((i) => i.orderItemId)).size).toBe(3); // no item twice
    expect(new Set(items.map((i) => i.orderId)).size).toBe(2); // exactly two orders
    expect(after.channels[channel]?.seq).toBeGreaterThan(before.channels[channel]?.seq ?? 0);
    // The new stream continues after the snapshot with no replay of old events.
    const second = await open(guest, channel);
    expect(parseSse(await second.drain())).toHaveLength(0);
    await add(3);
    const next = parseSse(await second.drain()).map((e) => (e.data as { seq: number }).seq);
    expect(next).toEqual([(after.channels[channel]?.seq ?? 0) + 1]);
    await second.cancel();
  });

  test("BR21.5 cancel.requested and cancel.decided go to kitchen, staff and the session's own channel, and to no other session", async () => {
    await add(0);
    const placed = (await (await order()).json()) as { items: OrderItemView[] };
    const item = placed.items[0] as OrderItemView;
    const cooking = (await (
      await h.call("POST", `/api/items/${item.orderItemId}/advance`, {
        cookie: kitchen,
        body: { expectedStatus: "New", version: item.version },
      })
    ).json()) as OrderItemView;
    const other = await h.openSession(1);
    const otherGuest = (await h.join(other.code)).cookie;
    const mine = await open(guest, channel);
    const theirs = await open(otherGuest, `session:${other.sessionId}`);
    const kitchenStream = await open(kitchen, "kitchen");
    const staff = await open(await h.login("manager"), "staff");
    await Promise.all([mine.drain(), theirs.drain(), kitchenStream.drain(), staff.drain()]);
    const made = (await (
      await h.call("POST", `/api/items/${item.orderItemId}/cancel-requests`, {
        cookie: guest,
        body: { expectedStatus: "Cooking", version: cooking.version, note: "please" },
      })
    ).json()) as { cancelRequestId: string };
    await h.call("POST", `/api/cancel-requests/${made.cancelRequestId}/withdraw`, {
      cookie: guest,
      body: {},
    });
    const types = async (r: ReturnType<typeof sseReader>) =>
      parseSse(await r.drain()).map((e) => (e.data as { type: string }).type);
    expect(await types(mine)).toEqual(["cancel.requested", "cancel.decided"]);
    expect(await types(kitchenStream)).toEqual(["cancel.requested", "cancel.decided"]);
    expect(await types(staff)).toEqual(["cancel.requested", "cancel.decided"]);
    expect(await types(theirs)).toEqual([]);
    const snap = await snapshot(guest, channel);
    expect(state(snap).items[0]).toMatchObject({
      cancelRequested: false,
      lastCancelDecision: "withdrawn",
      cancelRevision: 2,
    });
    for (const r of [mine, theirs, kitchenStream, staff]) await r.cancel();
  });

  test("BR21.9 a request that expired because the item was served is not shown again after a reconnect", async () => {
    await add(0);
    const item = ((await (await order()).json()) as { items: OrderItemView[] }).items[0] as OrderItemView;
    const adv = async (it: { orderItemId: string; status: string; version: number }, cookie: string) =>
      (await (
        await h.call("POST", `/api/items/${it.orderItemId}/advance`, {
          cookie,
          body: { expectedStatus: it.status, version: it.version },
        })
      ).json()) as OrderItemView;
    const ready = await adv(await adv(item, kitchen), kitchen);
    await h.call("POST", `/api/items/${item.orderItemId}/cancel-requests`, {
      cookie: guest,
      body: { expectedStatus: "Ready", version: ready.version },
    });
    await adv(ready, kitchen);
    const view = state(await snapshot(guest, channel)).items[0];
    expect(view).toMatchObject({ status: "Served", cancelRequested: false, lastCancelDecision: null });
    expect(view?.cancelRequest).toBeUndefined();
  });
});
