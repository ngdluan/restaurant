import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import type { Cart, ErrorEnvelope } from "@app/contracts";
import { createHarness, type Harness } from "./helpers.ts";

let h: Harness;
let guest: string;
let sessionId: string;
beforeEach(async () => {
  h = await createHarness();
  const opened = await h.openSession(0);
  sessionId = opened.sessionId;
  guest = (await h.join(opened.code)).cookie;
});
afterEach(() => h.close());

const base = () => `/api/sessions/${sessionId}`;
const add = (dish: number, quantity = 1, cookie = guest, note?: string, key?: string) =>
  h.call("POST", `${base()}/cart/lines`, {
    cookie,
    ...(key ? { key } : {}),
    body: { dishId: h.fx.dishes[dish]?.id, quantity, ...(note ? { note } : {}) },
  });
const getCart = async (cookie = guest) =>
  (await (await h.call("GET", `${base()}/cart`, { cookie })).json()) as Cart;
const place = (version: number, cookie = guest, key?: string) =>
  h.call("POST", `${base()}/orders`, { cookie, ...(key ? { key } : {}), body: { cartVersion: version } });
const errorOf = async (res: Response) => (await res.json()) as ErrorEnvelope;

describe("U4 cart and order routes", () => {
  test("BR20.8 BR20.7 adding the same dish twice returns two lines, each labelled with its adder", async () => {
    await add(0, 1);
    const second = (await (await add(0, 2)).json()) as Cart;
    expect(second.lines).toHaveLength(2);
    expect(second.lines.map((l) => l.addedBy)).toEqual([
      { kind: "device", label: "Guest 1" },
      { kind: "device", label: "Guest 1" },
    ]);
    const waiter = await h.login("waiter");
    const withStaff = (await (await add(1, 1, waiter)).json()) as Cart;
    expect(withStaff.lines.at(-1)?.addedBy).toEqual({ kind: "staff", label: "Waiter" });
    expect(JSON.stringify(withStaff)).not.toContain("(test)"); // no staff display name leaks
  });

  test("BR20.4 DELETE removes a line, returns the cart, and a second DELETE is CART_LINE_REMOVED with details.cart", async () => {
    const cart = (await (await add(0)).json()) as Cart;
    const lineId = cart.lines[0]?.cartLineId;
    const removed = await h.call("DELETE", `${base()}/cart/lines/${lineId}`, { cookie: guest });
    expect(removed.status).toBe(200);
    expect(((await removed.json()) as Cart).lines).toHaveLength(0);
    const again = await h.call("DELETE", `${base()}/cart/lines/${lineId}`, { cookie: guest });
    expect(again.status).toBe(409);
    const err = await errorOf(again);
    expect(err.code).toBe("CART_LINE_REMOVED");
    expect((err.details as { cart: Cart }).cart.version).toBe((await getCart()).version);
    const patched = await h.call("PATCH", `${base()}/cart/lines/${lineId}`, {
      cookie: guest,
      body: { quantity: 3 },
    });
    expect((await errorOf(patched)).code).toBe("CART_LINE_REMOVED");
  });

  test("BR20.4 DELETE needs the idempotency key and is open to staff, but not to Kitchen or another session's device", async () => {
    const cart = (await (await add(0)).json()) as Cart;
    const lineId = cart.lines[0]?.cartLineId;
    const noKey = await h.call("DELETE", `${base()}/cart/lines/${lineId}`, { cookie: guest, key: null });
    expect(noKey.status).toBe(400);
    expect(
      (await h.call("DELETE", `${base()}/cart/lines/${lineId}`, { cookie: await h.login("kitchen") })).status,
    ).toBe(403);
    const otherSession = await h.openSession(1);
    const other = (await h.join(otherSession.code)).cookie;
    expect((await h.call("DELETE", `${base()}/cart/lines/${lineId}`, { cookie: other })).status).toBe(403);
    expect(
      (await h.call("DELETE", `${base()}/cart/lines/${lineId}`, { cookie: await h.login("waiter") })).status,
    ).toBe(200);
  });

  test("BR20.2 the order carries cartVersion: matching creates one order; a stale one is 409 CART_CHANGED with the new cart", async () => {
    await add(0);
    const v1 = (await getCart()).version;
    await add(1); // the cart moved after the confirm box was opened
    const stale = await place(v1);
    expect(stale.status).toBe(409);
    const err = await errorOf(stale);
    expect(err.code).toBe("CART_CHANGED");
    expect(err.message).toBe("Cart changed, please review");
    expect((err.details as { cart: Cart }).cart.lines).toHaveLength(2);
    const ok = await place((await getCart()).version);
    expect(ok.status).toBe(201);
    expect(((await ok.json()) as { items: unknown[] }).items).toHaveLength(2);
    expect((await getCart()).lines).toHaveLength(0);
  });

  test("BR20.3 same key and same body replays the order (no second order); same key with another cartVersion is 422", async () => {
    await add(0);
    const version = (await getCart()).version;
    const key = crypto.randomUUID();
    const first = (await (await place(version, guest, key)).json()) as { orderId: string };
    const replay = (await (await place(version, guest, key)).json()) as { orderId: string };
    expect(replay.orderId).toBe(first.orderId);
    const reused = await place(version + 5, guest, key);
    expect(reused.status).toBe(422);
    expect((await errorOf(reused)).code).toBe("IDEMPOTENCY_KEY_REUSED");
    const history = (await (await h.call("GET", `${base()}/history`, { cookie: guest })).json()) as {
      items: unknown[];
    };
    expect(history.items).toHaveLength(1);
  });

  test("BR20.3 a 409 is stored with its key: the same key repeats it, a fresh key sees the new state", async () => {
    await add(0);
    const stale = (await getCart()).version - 1;
    const key = crypto.randomUUID();
    expect((await place(stale, guest, key)).status).toBe(409);
    expect((await place(stale, guest, key)).status).toBe(409);
    expect((await place((await getCart()).version)).status).toBe(201);
  });

  test("BR20.10 an unavailable dish: 409 DISH_UNAVAILABLE lists them all, the cart is intact; then removing them lets it go", async () => {
    await add(0);
    await add(1);
    await add(2);
    for (const i of [0, 1])
      h.fx.database.sqlite.run("UPDATE dish SET sold_out = 1 WHERE dish_id = ?", [h.fx.dishes[i]?.id ?? ""]);
    const cart = await getCart();
    const res = await place(cart.version);
    expect(res.status).toBe(409);
    const err = await errorOf(res);
    expect(err.code).toBe("DISH_UNAVAILABLE");
    expect((err.details as { dishIds: string[] }).dishIds.sort()).toEqual(
      [h.fx.dishes[0]?.id ?? "", h.fx.dishes[1]?.id ?? ""].sort(),
    );
    expect((await getCart()).version).toBe(cart.version);
    for (const l of cart.lines.filter((x) => x.dishId !== h.fx.dishes[2]?.id))
      await h.call("DELETE", `${base()}/cart/lines/${l.cartLineId}`, { cookie: guest });
    expect((await place((await getCart()).version)).status).toBe(201);
    // adding a sold-out dish directly is refused too
    const direct = await add(0);
    expect(((await errorOf(direct)).details as { dishIds: string[] }).dishIds).toEqual([
      h.fx.dishes[0]?.id ?? "",
    ]);
  });

  test("BR20.1 PATCH with the same values keeps the version; an empty cart with the right version is 400", async () => {
    const cart = (await (await add(0, 2)).json()) as Cart;
    const line = cart.lines[0];
    const same = await h.call("PATCH", `${base()}/cart/lines/${line?.cartLineId}`, {
      cookie: guest,
      body: { quantity: 2 },
    });
    expect(((await same.json()) as Cart).version).toBe(cart.version);
    await h.call("DELETE", `${base()}/cart/lines/${line?.cartLineId}`, { cookie: guest });
    const empty = await place((await getCart()).version);
    expect(empty.status).toBe(400);
  });

  test("NFR6.25 an oversized body on the cart routes is refused with 413 and nothing is written", async () => {
    const big = await h.call("POST", `${base()}/cart/lines`, {
      cookie: guest,
      rawBody: JSON.stringify({ dishId: h.fx.dishes[0]?.id, quantity: 1, note: "x".repeat(9000) }),
    });
    expect(big.status).toBe(413);
    expect((await getCart()).lines).toHaveLength(0);
  });

  test("NFR14.18 each successful write logs its operation with the session id; failures log the error code", async () => {
    const cart = (await (await add(0)).json()) as Cart;
    const id = cart.lines[0]?.cartLineId;
    await h.call("PATCH", `${base()}/cart/lines/${id}`, { cookie: guest, body: { quantity: 4 } });
    await h.call("DELETE", `${base()}/cart/lines/${id}`, { cookie: guest });
    await add(1);
    await place((await getCart()).version - 1); // CART_CHANGED
    await place((await getCart()).version);
    const parsed = h.logs.map((l) => JSON.parse(l) as Record<string, unknown>);
    const ops = parsed.map((l) => l.msg).filter((m) => typeof m === "string" && /^cart\./.test(m as string));
    expect(ops).toEqual([
      "cart.line.add",
      "cart.line.update",
      "cart.line.remove",
      "cart.line.add",
      "cart.submit",
    ]);
    expect(parsed.find((l) => l.msg === "cart.submit")).toMatchObject({ sessionId });
    expect(
      parsed.some(
        (l) => l.msg === "request" && l.errorCode === "CART_CHANGED" && typeof l.requestId === "string",
      ),
    ).toBe(true);
    expect(JSON.stringify(parsed)).not.toContain(guest.split("=")[1] ?? "x"); // no device token in any log line
  });
});
