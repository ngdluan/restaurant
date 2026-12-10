import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import type { Actor } from "@app/contracts";
import { ulid } from "@app/core/ids";
import { nameKey, schema } from "@app/db";
import { createHarness, type Harness } from "./helpers.ts";

let h: Harness;
beforeEach(async () => {
  h = await createHarness();
});
afterEach(() => h.close());

const DAY = 24 * 60 * 60 * 1000;
const DISHES = 200;
const ITEMS = 10_000;

const p95 = (samples: number[]): number => {
  const sorted = [...samples].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * 0.95) - 1)] ?? 0;
};

/** Deterministic pseudo-random numbers so the data is the same on every run. */
function lcg(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

/**
 * NFR8.16 scale, synthetic data only: 200 dishes, about 10,000 order items spread over 45 days (a third of them
 * outside the 30-day window), about one in ten Cancelled. Returns the dish ids and the open session of the cart.
 */
function scaledData(): { dishIds: string[]; sessionId: string } {
  const { core, database, clock } = h.services;
  const manager: Actor = {
    kind: "staff",
    id: h.fx.accounts.manager.id,
    role: "Manager",
    displayName: "Manager",
  };
  const opened = database.writeTx((tx) =>
    core.tableSessions.openSession(tx, manager, h.fx.tables[0]?.id ?? ""),
  );
  const sessionId = opened.session.sessionId;
  const category = h.fx.categories[0]?.id ?? "";
  const dishIds = [...h.fx.dishes.map((d) => d.id)];
  const rand = lcg(7);
  const now = clock.now().getTime();
  database.writeTx(({ db }) => {
    for (let i = h.fx.dishes.length; i < DISHES; i++) {
      const dishId = ulid();
      dishIds.push(dishId);
      db.insert(schema.dish)
        .values({
          dishId,
          categoryId: category,
          name: `Scale Dish ${i}`,
          nameKey: nameKey(`Scale Dish ${i}`),
          description: "synthetic",
          discountPct: 0,
          sellingPrice: 50000,
        })
        .run();
    }
    let items = 0;
    while (items < ITEMS) {
      const createdAt = new Date(now - rand() * 45 * DAY).toISOString();
      const orderId = ulid();
      db.insert(schema.order)
        .values({
          orderId,
          sessionId,
          idempotencyKey: crypto.randomUUID(),
          placedByKind: "staff",
          placedById: manager.id,
          placedByName: "Manager",
          createdAt,
        })
        .run();
      const size = 1 + Math.floor(rand() * 5);
      for (let k = 0; k < size; k++) {
        // A few dishes are much more popular than the rest, so pairs repeat.
        const dishId = dishIds[Math.floor(rand() * rand() * dishIds.length)] ?? dishIds[0] ?? "";
        const orderItemId = ulid();
        db.insert(schema.orderItem)
          .values({
            orderItemId,
            orderId,
            dishId,
            dishNameSnapshot: "synthetic",
            unitPrice: 50000,
            quantity: 1 + Math.floor(rand() * 3),
            note: null,
          })
          .run();
        db.insert(schema.itemProgress)
          .values({
            orderItemId,
            status: rand() < 0.1 ? "Cancelled" : "Served",
            sessionId,
            ticketLabel: "synthetic",
            dishName: "synthetic",
            quantity: 1,
            placedByLabel: "Manager",
            orderedAt: createdAt,
            statusChangedAt: createdAt,
          })
          .run();
        items++;
      }
    }
  });
  return { dishIds, sessionId };
}

const addToCart = (sessionId: string, dishIds: string[]) =>
  h.services.database.writeTx((tx) => {
    const guest: Actor = {
      kind: "staff",
      id: h.fx.accounts.manager.id,
      role: "Manager",
      displayName: "Manager",
    };
    for (const dishId of dishIds)
      h.services.core.sharedCart.addLine(tx, guest, sessionId, { dishId, quantity: 1 });
  });

describe("U7 performance at the NFR8.16 scale (NFR2.29 to NFR2.31)", () => {
  test("NFR2.29 both routes answer within 150 ms at the 95th percentile, every most-ordered call a cache miss", async () => {
    const { dishIds, sessionId } = scaledData();
    addToCart(sessionId, dishIds.slice(0, 3));
    const manager = await h.login("manager");
    const most: number[] = [];
    const together: number[] = [];
    for (let i = 0; i < 20; i++) {
      h.fx.clock.advance(61_000); // past the 60 s cache each time
      let t = performance.now();
      const a = await h.call("GET", "/api/recommendations/most-ordered", { cookie: manager });
      most.push(performance.now() - t);
      expect(a.status).toBe(200);
      t = performance.now();
      const b = await h.call("GET", `/api/sessions/${sessionId}/recommendations/together`, {
        cookie: manager,
      });
      together.push(performance.now() - t);
      expect(b.status).toBe(200);
    }
    const missLines = h.logs.filter(
      (l) => l.includes("recommend.most_ordered") && l.includes('"cached":false'),
    );
    expect(missLines).toHaveLength(20);
    console.log(
      `u7-perf: most-ordered p95 ${p95(most).toFixed(1)} ms, together p95 ${p95(together).toFixed(1)} ms (${ITEMS} items, ${DISHES} dishes)`,
    );
    expect(p95(most)).toBeLessThanOrEqual(150);
    expect(p95(together)).toBeLessThanOrEqual(150);
  });

  test("NFR6.39 fifty consecutive together calls from one device are all answered, p95 within 150 ms", async () => {
    const { dishIds, sessionId } = scaledData();
    addToCart(sessionId, dishIds.slice(0, 2));
    const manager = await h.login("manager");
    const times: number[] = [];
    for (let i = 0; i < 50; i++) {
      const t = performance.now();
      const res = await h.call("GET", `/api/sessions/${sessionId}/recommendations/together`, {
        cookie: manager,
      });
      times.push(performance.now() - t);
      expect(res.status).toBe(200);
    }
    expect(p95(times)).toBeLessThanOrEqual(150);
  });

  test("NFR2.30 and NFR2.31 one aggregate query per miss, none on a hit, and the same count for 1 or 20 cart lines", async () => {
    const { dishIds, sessionId } = scaledData();
    const { ordering } = h.services.core;
    let ordered = 0;
    let co = 0;
    const realOrdered = ordering.orderedQuantities.bind(ordering);
    const realCo = ordering.coOccurrence.bind(ordering);
    ordering.orderedQuantities = (...args) => {
      ordered++;
      return realOrdered(...args);
    };
    ordering.coOccurrence = (...args) => {
      co++;
      return realCo(...args);
    };
    const manager = await h.login("manager");
    const hits: number[] = [];
    await h.call("GET", "/api/recommendations/most-ordered", { cookie: manager });
    for (let i = 0; i < 20; i++) {
      const t = performance.now();
      await h.call("GET", "/api/recommendations/most-ordered", { cookie: manager });
      hits.push(performance.now() - t);
    }
    expect(ordered).toBe(1);
    expect(p95(hits)).toBeLessThanOrEqual(20);

    addToCart(sessionId, dishIds.slice(0, 1));
    await h.call("GET", `/api/sessions/${sessionId}/recommendations/together`, { cookie: manager });
    expect(co).toBe(1);
    addToCart(sessionId, dishIds.slice(1, 20));
    await h.call("GET", `/api/sessions/${sessionId}/recommendations/together`, { cookie: manager });
    expect(co).toBe(2);
  });
});
