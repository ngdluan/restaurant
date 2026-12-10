import { afterEach, describe, expect, test } from "bun:test";
import { openDatabase, schema } from "@app/db";
import { FakeClock } from "../src/clock.ts";
import { runSampleOrders, SampleOrdersError } from "../src/demo-setup/sample-orders.ts";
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

describe("DemoSetup sample orders (opt-in)", () => {
  test("creates one open session with a cart from two devices, one unused code and one pending cancel request", async () => {
    const { database, clock } = await seeded();
    const report = runSampleOrders(database, clock);
    expect(report).toMatchObject({ created: true, cartLines: 3, pendingCancelRequests: 1 });
    expect(report.unusedJoinCode).toMatch(/\S{16,}/);

    const db = database.db;
    const sessions = db.select().from(schema.tableSession).all();
    expect(sessions.map((s) => s.status)).toEqual(["open"]);
    expect(db.select().from(schema.guestDevice).all()).toHaveLength(2);
    const codes = db.select().from(schema.joinCode).all();
    expect(codes).toHaveLength(3);
    expect(codes.filter((c) => c.usedAt === null && c.invalidatedAt === null)).toHaveLength(1);

    const core = createCore({ database, clock });
    const cart = core.sharedCart.getCart(db, sessions[0]?.sessionId ?? "");
    expect(new Set(cart.lines.map((l) => l.addedBy.label)).size).toBe(2);
    const items = core.ordering.listSessionItems(db, sessions[0]?.sessionId ?? "");
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ status: "Cooking", cancelRequested: true });
    const cancels = db.select().from(schema.cancelRequest).all();
    expect(cancels).toHaveLength(1);
    expect(cancels[0]?.decision).toBeNull();
  });

  test("running it again writes nothing (idempotent)", async () => {
    const { database, clock } = await seeded();
    runSampleOrders(database, clock);
    const count = () => [
      database.db.select().from(schema.tableSession).all().length,
      database.db.select().from(schema.joinCode).all().length,
      database.db.select().from(schema.cancelRequest).all().length,
      database.db.select().from(schema.cartLine).all().length,
    ];
    const before = count();
    const again = runSampleOrders(database, clock);
    expect(again).toMatchObject({ created: false, unusedJoinCode: null });
    expect(count()).toEqual(before);
  });

  test("the plain seed stays empty of sessions, and sample orders without a seed fail loudly and write nothing", async () => {
    const { database, clock } = await seeded();
    expect(database.db.select().from(schema.tableSession).all()).toHaveLength(0);
    const bare = openDatabase(":memory:", { migrate: true });
    open.push(bare);
    expect(() => runSampleOrders(bare, clock)).toThrow(SampleOrdersError);
    expect(bare.db.select().from(schema.tableSession).all()).toHaveLength(0);
  });
});
