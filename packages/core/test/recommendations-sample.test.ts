import { afterEach, describe, expect, test } from "bun:test";
import { openDatabase, schema } from "@app/db";
import { FakeClock } from "../src/clock.ts";
import { RECOMMENDATION_PLAN, runRecommendationsSample } from "../src/demo-setup/recommendations-sample.ts";
import { runSeed } from "../src/demo-setup/seed.ts";
import { createCore } from "../src/index.ts";

const open: ReturnType<typeof openDatabase>[] = [];
async function seeded() {
  const database = openDatabase(":memory:", { migrate: true });
  open.push(database);
  const clock = new FakeClock("2026-12-08T02:00:00.000Z");
  await runSeed(database, "test-only-password", clock);
  return { database, clock };
}
afterEach(() => {
  for (const d of open.splice(0)) d.close();
});

describe("U7 demo history (opt-in, synthetic)", () => {
  test("NFR8.17 writes orders over 44 days, some outside the window and one Cancelled item, in a closed session", async () => {
    const { database, clock } = await seeded();
    const report = runRecommendationsSample(database, clock);
    expect(report).toMatchObject({
      created: true,
      orders: RECOMMENDATION_PLAN.length,
      outsideWindow: 2,
      cancelledItems: 1,
    });
    expect(
      database.db
        .select()
        .from(schema.tableSession)
        .all()
        .map((s) => s.status),
    ).toEqual(["closed"]);
    const oldest =
      database.db
        .select()
        .from(schema.order)
        .all()
        .map((o) => o.createdAt)
        .sort()[0] ?? "";
    expect(new Date(oldest).getTime()).toBeLessThan(clock.now().getTime() - 43 * 24 * 60 * 60 * 1000);
  });

  test("the history gives Most Ordered, an alphabetical tie, and pairs that reach MIN_SUPPORT", async () => {
    const { database, clock } = await seeded();
    runRecommendationsSample(database, clock);
    const core = createCore({ database, clock });
    const top = core.recommendations.mostOrdered(database.db);
    expect(top).toHaveLength(5);
    const name = (id: string) =>
      database.db
        .select()
        .from(schema.dish)
        .all()
        .find((d) => d.dishId === id)?.name;
    // Totals inside the window: Phở Bò 7, Phở Gà 4, Chả Giò 3, then four dishes tied at 2 (alphabetical for the last 2).
    expect(top.slice(0, 3).map(name)).toEqual([
      "Phở Bò (Beef Pho)",
      "Phở Gà (Chicken Pho)",
      "Chả Giò (Fried Spring Rolls)",
    ]);
    const dishByName = (n: string) =>
      database.db
        .select()
        .from(schema.dish)
        .all()
        .find((d) => d.name === n)?.dishId ?? "";
    const pair = core.ordering.coOccurrence(
      database.db,
      [dishByName("Phở Bò (Beef Pho)")],
      new Date(clock.now().getTime() - 30 * 24 * 60 * 60 * 1000),
    );
    expect(pair.find((p) => p.dishId === dishByName("Phở Gà (Chicken Pho)"))?.count).toBe(4);
  });

  test("running it twice writes nothing the second time", async () => {
    const { database, clock } = await seeded();
    runRecommendationsSample(database, clock);
    const before = database.db.select().from(schema.order).all().length;
    expect(runRecommendationsSample(database, clock)).toMatchObject({ created: false, orders: 0 });
    expect(database.db.select().from(schema.order).all()).toHaveLength(before);
  });
});
