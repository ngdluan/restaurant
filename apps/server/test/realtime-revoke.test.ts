import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { STAFF_SESSION_HOURS } from "@app/contracts";
import { hashPassword } from "@app/core";
import { createHarness, type Harness, sseReader } from "./helpers.ts";

let h: Harness;
beforeEach(async () => {
  h = await createHarness();
});
afterEach(() => h.close());

async function open(cookie: string, channels: string) {
  const res = await h.call("GET", `/api/realtime/stream?channels=${encodeURIComponent(channels)}`, {
    cookie,
  });
  expect(res.status).toBe(200);
  const reader = sseReader(res);
  await reader.drain();
  return reader;
}

const closedLogs = () =>
  h.logs
    .map((l) => JSON.parse(l) as Record<string, unknown>)
    .filter((l) => l.msg === "realtime.channel-closed");

const patch = (
  id: string,
  change: Parameters<typeof h.services.core.staffAdmin.patchAccount>[3],
  hash?: string,
) =>
  h.fx.database.writeTx((tx) => h.services.core.staffAdmin.patchAccount(tx, ownerActor(), id, change, hash));

function ownerActor() {
  const a = h.fx.accounts.owner;
  return { kind: "staff" as const, id: a.id, role: a.role, displayName: "Owner" };
}

describe("U2 realtime revocation (NFR5.2, NFR6.13)", () => {
  test("AC1.1.5 BR11.7 locking an account closes its stream right after the commit and logs the reason", async () => {
    const waiter = await h.login("waiter");
    const reader = await open(waiter, "staff");
    expect(h.services.realtime.connections).toBe(1);
    patch(h.fx.accounts.waiter.id, { status: "locked" });
    await reader.drain();
    expect(reader.closed).toBe(true);
    expect(h.services.realtime.connections).toBe(0);
    expect(closedLogs()).toEqual([
      expect.objectContaining({ reason: "locked", channel: "staff", actorId: h.fx.accounts.waiter.id }),
    ]);
  });

  test("BR11.5 a role change closes a stream the new role may not open, and keeps one it still may", async () => {
    const kitchen = await open(await h.login("kitchen"), "kitchen");
    // FR4.1: every staff role reads `kitchen`, so only `staff` can be lost: Kitchen has no `staff` channel.
    patch(h.fx.accounts.kitchen.id, { role: "Waiter" }); // Waiter still reads the kitchen channel
    await kitchen.drain();
    expect(kitchen.closed).toBe(false);
    // A stream on `staff` closes when the role no longer may read it.
    const staffReader = await open(await h.login("waiter"), "staff");
    patch(h.fx.accounts.waiter.id, { role: "Kitchen" }); // Kitchen cannot read the staff channel
    await staffReader.drain();
    expect(staffReader.closed).toBe(true);
    expect(closedLogs().map((l) => l.reason)).toEqual(["role-changed"]);
    // A change that keeps access leaves the stream open.
    const other = await open(await h.login("manager"), "staff,kitchen");
    patch(h.fx.accounts.manager.id, { role: "Waiter" });
    await other.drain();
    expect(other.closed).toBe(false);
    expect(h.services.realtime.connections).toBe(2); // the Waiter-on-kitchen stream and the Manager stream
  });

  test("BR11.6 a password reset ends the session, so the stream closes as session-ended or locked-out", async () => {
    const waiter = await open(await h.login("waiter"), "staff");
    patch(
      h.fx.accounts.waiter.id,
      { newPassword: "another-secret-9" },
      await hashPassword("another-secret-9"),
    );
    await waiter.drain();
    expect(waiter.closed).toBe(true);
    expect(closedLogs().map((l) => l.reason)).toEqual(["session-ended"]);
  });

  test("NFR5.2 the heartbeat is the backstop: a change whose event was missed still closes the stream", async () => {
    const reader = await open(await h.login("waiter"), "staff");
    // Bypass the block, as if the event had been lost: no AccountAccessChanged is published.
    h.fx.database.sqlite.run("UPDATE staff_account SET status = 'locked' WHERE username = 'waiter'");
    expect(h.services.realtime.connections).toBe(1);
    h.timers[0]?.fn();
    await reader.drain();
    expect(reader.closed).toBe(true);
    expect(closedLogs().map((l) => l.reason)).toEqual(["locked"]);
  });

  test("NFR6.9 a session past its 12 hours closes at the next heartbeat", async () => {
    const reader = await open(await h.login("manager"), "staff");
    h.fx.clock.advance(STAFF_SESSION_HOURS * 3600 * 1000 + 1000);
    h.timers[0]?.fn();
    await reader.drain();
    expect(reader.closed).toBe(true);
    expect(closedLogs().map((l) => l.reason)).toEqual(["session-ended"]);
  });

  test("NFR2.2 one query per heartbeat however many staff connections are open", async () => {
    const readers = [];
    for (const who of ["manager", "waiter", "kitchen"] as const) {
      readers.push(await open(await h.login(who), who === "kitchen" ? "kitchen" : "staff"));
      readers.push(await open(await h.login(who), who === "kitchen" ? "kitchen" : "staff"));
    }
    expect(h.services.realtime.connections).toBe(6);
    const db = h.fx.database.db;
    const original = db.select.bind(db);
    let selects = 0;
    (db as unknown as { select: unknown }).select = (...args: unknown[]) => {
      selects++;
      return (original as (...a: unknown[]) => unknown)(...args);
    };
    try {
      h.timers[0]?.fn();
    } finally {
      (db as unknown as { select: unknown }).select = original;
    }
    expect(selects).toBe(1);
    expect(h.services.realtime.connections).toBe(6); // all still valid
    for (const r of readers) await r.cancel();
  });
});
