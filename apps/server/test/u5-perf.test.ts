import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import type { Actor, OrderItemView } from "@app/contracts";
import { createHarness, type Harness } from "./helpers.ts";

let h: Harness;
beforeEach(async () => {
  h = await createHarness();
});
afterEach(() => h.close());

const p95 = (samples: number[]): number => {
  const sorted = [...samples].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * 0.95) - 1)] ?? 0;
};

/** One session with `count` items, ordered through the core (fast setup); returns the placed items. */
function sessionWithItems(count: number, tableIndex = 0): { sessionId: string; items: OrderItemView[] } {
  const { core, database } = h.services;
  const { accounts } = h.fx;
  const manager: Actor = { kind: "staff", id: accounts.manager.id, role: "Manager", displayName: "Manager" };
  return database.writeTx((tx) => {
    const opened = core.tableSessions.openSession(tx, manager, h.fx.tables[tableIndex]?.id ?? "");
    const sessionId = opened.session.sessionId;
    const joined = core.tableSessions.join(tx, opened.joinCode.code, undefined, false);
    const guest: Actor = { kind: "device", id: joined.guestDeviceId, role: "Guest", sessionId };
    for (let i = 0; i < count; i++)
      core.sharedCart.addLine(tx, guest, sessionId, { dishId: h.fx.dishes[i % 6]?.id ?? "", quantity: 1 });
    const placed = core.sharedCart.submit(
      tx,
      guest,
      sessionId,
      crypto.randomUUID(),
      core.sharedCart.getCart(tx.db, sessionId).version,
    );
    return { sessionId, items: placed.items };
  });
}

const post = (path: string, cookie: string, body: unknown) => h.call("POST", path, { cookie, body });
const step = async (kind: string, item: OrderItemView, cookie: string): Promise<OrderItemView> => {
  const res = await post(`/api/items/${item.orderItemId}/${kind}`, cookie, {
    expectedStatus: item.status,
    version: item.version,
  });
  if (res.status !== 200) throw new Error(`${kind} failed: ${res.status} ${await res.text()}`);
  return (await res.json()) as OrderItemView;
};

describe("U5 performance (NFR2.22 to NFR2.27)", () => {
  test("NFR2.22 revert, remake and decision answer within 300 ms at the 95th percentile over 20 runs", async () => {
    const kitchen = await h.login("kitchen");
    const timings: Record<string, number[]> = { revert: [], remake: [], decision: [] };
    const { items } = sessionWithItems(20);
    for (const item of items) {
      const cooking = await step("advance", item, kitchen);
      const ready = await step("advance", cooking, kitchen);
      // Remake (Ready -> Cooking), then revert (Cooking -> New).
      let t = performance.now();
      const remade = await step("remake", ready, kitchen);
      timings.remake?.push(performance.now() - t);
      t = performance.now();
      await step("revert", remade, kitchen);
      timings.revert?.push(performance.now() - t);
    }
    // Decisions: a request by the Manager on 20 more Cooking items, then Approve each.
    const manager = await h.login("manager");
    const more = sessionWithItems(20, 1);
    for (const item of more.items) {
      const cooking = await step("advance", item, kitchen);
      const made = (await (
        await post(`/api/items/${cooking.orderItemId}/cancel-requests`, manager, {
          expectedStatus: "Cooking",
          version: cooking.version,
        })
      ).json()) as { cancelRequestId: string };
      const t = performance.now();
      const res = await post(`/api/cancel-requests/${made.cancelRequestId}/decision`, kitchen, {
        decision: "approved",
        version: cooking.version,
      });
      timings.decision?.push(performance.now() - t);
      expect(res.status).toBe(200);
    }
    for (const [name, samples] of Object.entries(timings)) {
      expect(samples, name).toHaveLength(20);
      expect(p95(samples), name).toBeLessThan(300);
    }
  });

  test("NFR2.24 'All →' on a ticket of 10 items (10 advances in a row) finishes within 2 seconds", async () => {
    const kitchen = await h.login("kitchen");
    const { items } = sessionWithItems(10);
    const started = performance.now();
    for (const item of items) await step("advance", item, kitchen);
    expect(performance.now() - started).toBeLessThan(2000);
  });

  test("NFR2.26 NFR2.27 40 sessions and 100 live items: the kitchen snapshot is at most 64 KB and the staff snapshot answers within 300 ms", async () => {
    const kitchen = await h.login("kitchen");
    const waiter = await h.login("waiter");
    for (let s = 0; s < 40; s++) sessionWithItems(s < 20 ? 3 : 2, s % 2);
    const kitchenRes = await h.call("GET", "/api/realtime/snapshot?channels=kitchen", { cookie: kitchen });
    const kitchenText = await kitchenRes.text();
    expect(kitchenRes.status).toBe(200);
    expect(new TextEncoder().encode(kitchenText).byteLength).toBeLessThanOrEqual(64 * 1024);
    const samples: number[] = [];
    for (let i = 0; i < 10; i++) {
      const t = performance.now();
      const res = await h.call("GET", "/api/realtime/snapshot?channels=staff", { cookie: waiter });
      await res.text();
      samples.push(performance.now() - t);
      expect(res.status).toBe(200);
    }
    expect(p95(samples)).toBeLessThan(300);
  });
});
