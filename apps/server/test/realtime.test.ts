import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { PING_INTERVAL_MS, type Snapshot } from "@app/contracts";
import { emit } from "@app/core/context";
import { createHarness, type Harness, parseSse, sseReader } from "./helpers.ts";

let h: Harness;
beforeEach(async () => {
  h = await createHarness();
});
afterEach(() => h.close());

const openedEvent = (label = "1-A") => ({ sessionId: "s1", tableId: "t1", label });

async function stream(cookie: string, channels: string) {
  const res = await h.call("GET", `/api/realtime/stream?channels=${encodeURIComponent(channels)}`, {
    cookie,
  });
  return res;
}

describe("U1 Realtime", () => {
  test("BR7.1 NFR3.2 an event is published only after the outermost commit", async () => {
    const res = await stream(await h.login("manager"), "staff");
    expect(res.headers.get("content-type")).toContain("text/event-stream");
    const reader = sseReader(res);
    expect(await reader.drain()).toContain(": open");
    let seqInside = -1;
    h.fx.database.writeTx((tx) => {
      emit(tx, "session.opened", ["staff"], openedEvent());
      seqInside = h.services.realtime.seqOf("staff");
      return "committed";
    });
    expect(seqInside).toBe(0); // nothing published while the transaction is still open
    const events = parseSse(await reader.drain());
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ id: "1", event: "session.opened" });
    expect(events[0]?.data).toMatchObject({
      epoch: "test-epoch",
      seq: 1,
      channel: "staff",
      type: "session.opened",
    });
    await reader.cancel();
  });

  test("BR7.1 a rolled-back transaction publishes nothing and does not move seq", async () => {
    const reader = sseReader(await stream(await h.login("manager"), "staff"));
    await reader.drain();
    expect(() =>
      h.fx.database.writeTx((tx) => {
        emit(tx, "session.opened", ["staff"], openedEvent());
        throw new Error("boom");
      }),
    ).toThrow("boom");
    expect(h.services.realtime.seqOf("staff")).toBe(0);
    expect(await reader.drain()).toBe("");
    await reader.cancel();
  });

  test("BR7.2 seq grows per channel, independently, and an event goes to every channel it names", async () => {
    const reader = sseReader(await stream(await h.login("manager"), "staff,kitchen"));
    await reader.drain();
    const publish = (channels: ("staff" | "kitchen")[]) =>
      h.fx.database.writeTx((tx) => emit(tx, "session.opened", channels, openedEvent()));
    publish(["staff"]);
    publish(["staff", "kitchen"]);
    publish(["kitchen"]);
    const seen = parseSse(await reader.drain()).map((e) => {
      const d = e.data as { channel: string; seq: number };
      return `${d.channel}:${d.seq}`;
    });
    expect(seen).toEqual(["staff:1", "staff:2", "kitchen:1", "kitchen:2"]);
    expect(h.services.realtime.seqOf("staff")).toBe(2);
    expect(h.services.realtime.seqOf("kitchen")).toBe(2);
    await reader.cancel();
  });

  test("BR7.2 a guest cannot open or read another session's channel, nor the staff and kitchen channels", async () => {
    const manager = await h.login("manager");
    const a = await h.openSession(0, manager);
    const b = await h.openSession(0, manager);
    const guest = (await h.join(a.code)).cookie;
    for (const channel of [
      `session:${b.sessionId}`,
      "kitchen",
      "staff",
      `session:${a.sessionId},session:${b.sessionId}`,
    ]) {
      const res = await stream(guest, channel);
      expect(res.status, channel).toBe(403);
      const snap = await h.call("GET", `/api/realtime/snapshot?channels=${encodeURIComponent(channel)}`, {
        cookie: guest,
      });
      expect(snap.status, channel).toBe(403);
    }
    const own = await stream(guest, `session:${a.sessionId}`);
    expect(own.status).toBe(200);
    await own.body?.cancel();
    // Staff roles: Kitchen reads only its own channel.
    const kitchen = await h.login("kitchen");
    expect((await stream(kitchen, "staff")).status).toBe(403);
    const k = await stream(kitchen, "kitchen");
    expect(k.status).toBe(200);
    await k.body?.cancel();
    // FR4.1: a Waiter now reads the kitchen channel too.
    const waiterKitchen = await stream(await h.login("waiter"), "kitchen");
    expect(waiterKitchen.status).toBe(200);
    await waiterKitchen.body?.cancel();
    expect((await stream(manager, "nonsense")).status).toBe(400);
    expect((await h.call("GET", "/api/realtime/stream")).status).toBe(401);
  });

  test("BR7.3 the snapshot returns the epoch, each channel's state and the seq that matches it", async () => {
    const manager = await h.login("manager");
    const { sessionId, code } = await h.openSession(0, manager);
    const guest = (await h.join(code)).cookie;
    await h.call("POST", `/api/sessions/${sessionId}/cart/lines`, {
      cookie: guest,
      body: { dishId: h.fx.dishes[0]?.id, quantity: 2 },
    });
    const res = await h.call("GET", `/api/realtime/snapshot?channels=session:${sessionId},kitchen,staff`, {
      cookie: manager,
    });
    expect(res.status).toBe(200);
    const snap = (await res.json()) as Snapshot;
    expect(snap.epoch).toBe("test-epoch");
    const state = <T>(s: Snapshot, channel: string): T => (s.channels[channel]?.state ?? {}) as T;
    const session = snap.channels[`session:${sessionId}`];
    expect(session?.seq).toBe(h.services.realtime.seqOf(`session:${sessionId}`));
    expect(session?.seq).toBe(1); // one cart.changed
    expect(state<{ cart: { lines: unknown[] } }>(snap, `session:${sessionId}`).cart.lines).toHaveLength(1);
    expect(state<{ sessions: unknown[] }>(snap, "staff").sessions).toHaveLength(1);
    expect(snap.channels.staff?.seq).toBe(1); // session.opened
    expect(state<{ tickets: unknown[] }>(snap, "kitchen").tickets).toEqual([]);
    // Same data and seq in one read: a later event moves both together.
    await h.call("POST", `/api/sessions/${sessionId}/cart/lines`, {
      cookie: guest,
      body: { dishId: h.fx.dishes[1]?.id, quantity: 1 },
    });
    const after = (await (
      await h.call("GET", `/api/realtime/snapshot?channels=session:${sessionId}`, { cookie: manager })
    ).json()) as Snapshot;
    expect(after.channels[`session:${sessionId}`]?.seq).toBe(2);
    expect(state<{ cart: { lines: unknown[] } }>(after, `session:${sessionId}`).cart.lines).toHaveLength(2);
  });

  test("NFR2.3 a named ping event goes out every 15 s (fake clock) and ends a staff stream whose session ended", async () => {
    expect(h.timers).toHaveLength(1);
    expect(h.timers[0]?.everyMs).toBe(PING_INTERVAL_MS);
    expect(PING_INTERVAL_MS).toBe(15_000);
    const manager = await h.login("manager");
    const reader = sseReader(await stream(manager, "staff"));
    await reader.drain();
    h.fx.clock.advance(PING_INTERVAL_MS);
    h.timers[0]?.fn();
    let text = await reader.drain();
    expect(text).toBe("event: ping\ndata: {}\n\n"); // no id, no seq: it never advances a channel
    expect(h.services.realtime.seqOf("staff")).toBe(0);
    expect(h.services.realtime.connections).toBe(1);
    // NFR6.9: logging out ends the stream at the next heartbeat.
    await h.call("POST", "/api/auth/logout", { cookie: manager, key: null });
    h.timers[0]?.fn();
    text = await reader.drain();
    expect(reader.closed).toBe(true);
    expect(h.services.realtime.connections).toBe(0);
  });

  test("BR8.5 NFR6.9 a guest stream gets session.closed and is then closed; reopening gives 409 SESSION_CLOSED", async () => {
    const manager = await h.login("manager");
    const { sessionId, code } = await h.openSession(0, manager);
    const guest = (await h.join(code)).cookie;
    const reader = sseReader(await stream(guest, `session:${sessionId}`));
    await reader.drain();
    expect(h.services.realtime.connections).toBe(1);
    const preview = (await (
      await h.call("GET", `/api/sessions/${sessionId}/checkout-preview`, { cookie: manager })
    ).json()) as {
      fingerprint: string;
    };
    const done = await h.call("POST", `/api/sessions/${sessionId}/checkout`, {
      cookie: manager,
      body: { fingerprint: preview.fingerprint },
    });
    expect(done.status).toBe(200);
    const events = parseSse(await reader.drain());
    expect(events.map((e) => e.event)).toEqual(["session.closed"]);
    expect(events[0]?.data).toMatchObject({
      channel: `session:${sessionId}`,
      data: { sessionId, reason: "checkout" },
    });
    expect(reader.closed).toBe(true);
    expect(h.services.realtime.connections).toBe(0);
    const again = await stream(guest, `session:${sessionId}`);
    expect(again.status).toBe(409);
    expect(((await again.json()) as { code: string }).code).toBe("SESSION_CLOSED");
  });
});
