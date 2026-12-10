import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import type { MostOrdered, TogetherSuggestion } from "@app/contracts";
import { schema } from "@app/db";
import { eq } from "drizzle-orm";
import { createHarness, type Harness, orderOverHttp } from "./helpers.ts";

let h: Harness;
beforeEach(async () => {
  h = await createHarness();
});
afterEach(() => h.close());

const id = (dish: number) => h.fx.dishes[dish]?.id ?? "";
const mostOrdered = (cookie?: string) =>
  h.call("GET", "/api/recommendations/most-ordered", cookie ? { cookie } : {});
const together = (sessionId: string, cookie?: string) =>
  h.call("GET", `/api/sessions/${sessionId}/recommendations/together`, cookie ? { cookie } : {});

/** A session on table 2 that ordered the given dishes (one order per entry). */
async function history(orders: number[][]) {
  const manager = await h.login("manager");
  const { sessionId, code } = await h.openSession(1, manager);
  const guest = (await h.join(code)).cookie;
  for (const dishes of orders)
    await orderOverHttp(
      h,
      guest,
      sessionId,
      dishes.map((dish) => ({ dish })),
    );
}

/** A session on table 1 whose cart holds the given dishes. */
async function cartSession(dishes: number[]) {
  const manager = await h.login("manager");
  const { sessionId, code } = await h.openSession(0, manager);
  const guest = (await h.join(code)).cookie;
  for (const dish of dishes)
    await h.call("POST", `/api/sessions/${sessionId}/cart/lines`, {
      cookie: guest,
      body: { dishId: id(dish), quantity: 1 },
    });
  return { sessionId, guest, manager };
}

describe("U7 GET /recommendations/most-ordered", () => {
  test("a guest and the three staff roles read the ranking; no cookie is 401", async () => {
    await history([[0, 0, 1]]);
    const { guest } = await cartSession([]);
    for (const who of [guest, await h.login("manager"), await h.login("waiter"), await h.login("owner")]) {
      const res = await mostOrdered(who);
      expect(res.status).toBe(200);
      expect(((await res.json()) as MostOrdered).dishIds).toEqual([id(0), id(1)]);
    }
    expect((await mostOrdered()).status).toBe(401);
  });

  test("NFR6.36 Kitchen is refused with 403 and an empty database answers an empty list", async () => {
    expect((await mostOrdered(await h.login("kitchen"))).status).toBe(403);
    const res = await mostOrdered(await h.login("manager"));
    expect((await res.json()) as MostOrdered).toEqual({ dishIds: [] });
  });

  test("BR29.3 the switch off answers 200 with an empty list while the data exists", async () => {
    await history([[0]]);
    h.services.config.recommendationsEnabled = false;
    const res = await mostOrdered(await h.login("manager"));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ dishIds: [] });
  });

  test("NFR14.26 one log line carries the count and the cache flag, never a dish id", async () => {
    await history([[2]]);
    const manager = await h.login("manager");
    await mostOrdered(manager);
    await mostOrdered(manager);
    const lines = h.logs.filter((l) => l.includes("recommend.most_ordered"));
    expect(lines).toHaveLength(2);
    expect(lines.map((l) => (JSON.parse(l) as { cached: boolean }).cached)).toEqual([false, true]);
    expect(lines.join("")).not.toContain(id(2));
  });
});

describe("U7 GET /sessions/{sessionId}/recommendations/together", () => {
  test("NFR6.37 the guest of the session gets history suggestions for the cart", async () => {
    await history([
      [0, 2],
      [0, 2],
    ]);
    const { sessionId, guest } = await cartSession([0]);
    const res = await together(sessionId, guest);
    expect(res.status).toBe(200);
    expect((await res.json()) as TogetherSuggestion).toEqual({ dishIds: [id(2)], source: "history" });
  });

  test("BR28.3 with too little history the answer is Best Pick from the menu flags", async () => {
    const { sessionId, guest } = await cartSession([0]);
    h.services.database.writeTx(({ db }) =>
      db
        .update(schema.dish)
        .set({ bestPick: true })
        .where(eq(schema.dish.dishId, id(4)))
        .run(),
    );
    const res = await together(sessionId, guest);
    expect((await res.json()) as TogetherSuggestion).toEqual({ dishIds: [id(4)], source: "bestPick" });
  });

  test("NFR6.37 a device of another session is 403, an unknown session is 404, Kitchen is 403", async () => {
    const a = await cartSession([]);
    const manager = await h.login("manager");
    const b = await h.openSession(1, manager);
    expect((await together(b.sessionId, a.guest)).status).toBe(403);
    expect((await together("no-such-session", manager)).status).toBe(404);
    expect((await together(a.sessionId, await h.login("kitchen"))).status).toBe(403);
  });

  test("BR28.5 a closed session answers 200 with an empty Best Pick result to staff", async () => {
    const { sessionId, manager } = await cartSession([0]);
    h.services.database.writeTx((tx) =>
      h.services.core.tableSessions.closeSession(
        tx,
        { kind: "staff", id: h.fx.accounts.manager.id, role: "Manager", displayName: "Manager (test)" },
        sessionId,
      ),
    );
    const res = await together(sessionId, manager);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ dishIds: [], source: "bestPick" });
  });

  test("BR29.3 the switch off answers empty but still refuses an unknown session", async () => {
    await history([
      [0, 2],
      [0, 2],
    ]);
    const { sessionId, guest, manager } = await cartSession([0]);
    h.services.config.recommendationsEnabled = false;
    expect(await (await together(sessionId, guest)).json()).toEqual({ dishIds: [], source: "bestPick" });
    expect((await together("no-such-session", manager)).status).toBe(404);
  });

  test("BR29.3 a failing recommendation does not stop adding to the cart or sending the order", async () => {
    const { sessionId, guest } = await cartSession([0]);
    h.services.core.recommendations.together = () => {
      throw new Error("boom");
    };
    expect((await together(sessionId, guest)).status).toBe(500);
    const items = await orderOverHttp(h, guest, sessionId, [{ dish: 1 }]);
    expect(items.length).toBeGreaterThan(0);
  });
});
