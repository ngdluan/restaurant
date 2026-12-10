import { afterEach, describe, expect, test } from "bun:test";
import { openDatabase, schema } from "@app/db";
import { FakeClock } from "../src/clock.ts";
import { runKitchenSample } from "../src/demo-setup/kitchen-sample.ts";
import { SampleOrdersError } from "../src/demo-setup/sample-orders.ts";
import { runSeed } from "../src/demo-setup/seed.ts";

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

describe("DemoSetup kitchen sample (NFR8.15)", () => {
  test("covers every status, a remade item, a Take away item and every cancel outcome without a rule error", async () => {
    const { database, clock } = await seeded();
    const report = runKitchenSample(database, clock);
    expect(report.created).toBe(true);
    expect(report.byStatus).toMatchObject({ New: 1, Cooking: 4, Ready: 2, Served: 2, Cancelled: 1 });
    expect(report.remade).toBe(1);
    expect(report.takeAway).toBe(1);
    expect(report.pendingRequests).toBe(1);
    expect(report.closedRequests).toEqual({ approved: 1, rejected: 1, expired: 1 });
  });

  test("running it again writes nothing, and without a seed it fails loudly and writes nothing", async () => {
    const { database, clock } = await seeded();
    runKitchenSample(database, clock);
    const count = () => database.db.select().from(schema.orderItem).all().length;
    const before = count();
    expect(runKitchenSample(database, clock)).toMatchObject({ created: false, sessionLabel: null });
    expect(count()).toBe(before);
    const bare = openDatabase(":memory:", { migrate: true });
    open.push(bare);
    expect(() => runKitchenSample(bare, clock)).toThrow(SampleOrdersError);
    expect(bare.db.select().from(schema.tableSession).all()).toHaveLength(0);
  });
});
