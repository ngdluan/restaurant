import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { schema } from "@app/db";
import { eq } from "drizzle-orm";
import { createHarness, type Harness, parseSse, sseReader } from "./helpers.ts";

let h: Harness;
beforeEach(async () => {
  h = await createHarness();
});
afterEach(() => h.close());

const dishId = () => h.fx.dishes[0]?.id ?? "";
const patch = (cookie: string, body: object) =>
  h.call("PATCH", `/api/dishes/${dishId()}/availability`, { cookie, body, key: null });

describe("U3 dish.availability_changed over SSE (BR15.9, NFR3.3)", () => {
  test("AC1.4.4 staff and an open session's guest each receive the change within 2 seconds; a closed session does not", async () => {
    const opened = await h.openSession(0);
    const guest = (await h.join(opened.code)).cookie;
    const other = await h.openSession(1);
    h.fx.database.writeTx((tx) =>
      h.services.core.tableSessions.closeSession(tx, {} as never, other.sessionId),
    );
    const closedSeqBefore = h.services.realtime.seqOf(`session:${other.sessionId}`);
    const openSeqBefore = h.services.realtime.seqOf(`session:${opened.sessionId}`);

    const waiter = await h.login("waiter");
    const staffStream = sseReader(
      await h.call("GET", "/api/realtime/stream?channels=staff", { cookie: waiter }),
    );
    const guestStream = sseReader(
      await h.call(
        "GET",
        `/api/realtime/stream?channels=${encodeURIComponent(`session:${opened.sessionId}`)}`,
        {
          cookie: guest,
        },
      ),
    );
    await staffStream.drain();
    await guestStream.drain();

    const started = Date.now();
    expect((await patch(waiter, { soldOut: true })).status).toBe(200);
    const staffEvents = parseSse(await staffStream.drain(100));
    const guestEvents = parseSse(await guestStream.drain(100));
    expect(Date.now() - started).toBeLessThan(2000);
    for (const events of [staffEvents, guestEvents]) {
      expect(events).toHaveLength(1);
      expect(events[0]).toMatchObject({ event: "dish.availability_changed" });
      expect(((events[0] ?? {}) as { data?: { data?: unknown } }).data?.data).toEqual({
        dishId: dishId(),
        soldOut: true,
        hidden: false,
      });
    }
    // Only the open session's channel moved; the closed session's channel got nothing.
    expect(h.services.realtime.seqOf(`session:${opened.sessionId}`)).toBe(openSeqBefore + 1);
    expect(h.services.realtime.seqOf(`session:${other.sessionId}`)).toBe(closedSeqBefore);
    await staffStream.cancel();
    await guestStream.cancel();
  });

  test("BR15.5 setting a flag to the value it already has publishes nothing", async () => {
    const manager = await h.login("manager");
    const stream = sseReader(await h.call("GET", "/api/realtime/stream?channels=staff", { cookie: manager }));
    await stream.drain();
    await patch(manager, { soldOut: true });
    expect(parseSse(await stream.drain())).toHaveLength(1);
    expect((await patch(manager, { soldOut: true })).status).toBe(200);
    expect(parseSse(await stream.drain())).toHaveLength(0);
    await stream.cancel();
  });

  test("NFR3.2 a sink that throws leaves the PATCH at 200, the change committed, and logs realtime.publish failed", async () => {
    const manager = await h.login("manager");
    h.services.realtime.publish = () => {
      throw new Error("sink down");
    };
    const res = await patch(manager, { soldOut: true });
    expect(res.status).toBe(200);
    const row = h.fx.database.db.select().from(schema.dish).where(eq(schema.dish.dishId, dishId())).get();
    expect(row?.soldOut).toBe(true);
    const failed = h.logs.filter((l) => l.includes("realtime.publish failed"));
    expect(failed).toHaveLength(1);
    expect(failed[0]).not.toContain("sink down"); // only the error type is logged
  });
});
