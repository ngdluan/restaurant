import { beforeEach, describe, expect, test } from "bun:test";
import { schema } from "@app/db";
import { JOIN_REPLAY_WINDOW_MS } from "../src/table-sessions/index.ts";
import { type CoreFixture, createCoreFixture } from "./fixtures.ts";
import { expectDomainError, type OpenedSession, openWithGuest } from "./scenario.ts";

let fx: CoreFixture;
let s: OpenedSession;
beforeEach(async () => {
  fx = await createCoreFixture();
  s = openWithGuest(fx);
});

const newCode = () =>
  fx.database.writeTx((tx) => fx.core.tableSessions.createJoinCode(tx, s.guest, s.sessionId)).code;
const join = (code: string, token?: string, leave = false) =>
  fx.database.writeTx((tx) => fx.core.tableSessions.join(tx, code, token, leave));
const devices = () => fx.database.db.select().from(schema.guestDevice).all();

describe("U4 join, replay and QR codes", () => {
  test("BR19.1 a guest device creates a code with createdByKind=device; a closed session refuses it", () => {
    newCode();
    const rows = fx.database.db.select().from(schema.joinCode).all();
    expect(rows.at(-1)?.createdByKind).toBe("device");
    fx.database.writeTx((tx) => fx.core.tableSessions.closeSession(tx, fx.actors.manager, s.sessionId));
    expectDomainError(
      () => fx.database.writeTx((tx) => fx.core.tableSessions.createJoinCode(tx, s.guest, s.sessionId)),
      "SESSION_CLOSED",
    );
  });

  test("BR19.2 BR19.7 a new code does not invalidate the older ones, and there is no cap on devices or codes", () => {
    const codes = Array.from({ length: 12 }, () => newCode());
    expect(
      fx.database.db
        .select()
        .from(schema.joinCode)
        .all()
        .every((c) => c.invalidatedAt === null),
    ).toBe(true);
    for (const c of codes) expect(join(c).deviceToken).toBeTruthy(); // 12 more devices, all accepted
    expect(devices()).toHaveLength(13);
    expect(devices().every((d) => d.leftAt === null)).toBe(true);
  });

  test("BR19.3 a code used once is JOIN_CODE_USED for the next device and leaves no device behind", () => {
    const code = newCode();
    join(code);
    const before = devices().length;
    expectDomainError(() => join(code), "JOIN_CODE_USED");
    expect(devices()).toHaveLength(before);
  });

  test("BR19.4 a member device reopening a used or expired code of its own session is let in without touching the code", () => {
    const code = newCode();
    const first = join(code);
    const usedAt = fx.database.db
      .select()
      .from(schema.joinCode)
      .all()
      .find((c) => c.usedByDeviceId === first.guestDeviceId)?.usedAt;
    fx.clock.advance(JOIN_REPLAY_WINDOW_MS * 30); // past the 15-minute expiry
    const again = join(code, first.deviceToken ?? "");
    expect(again.guestDeviceId).toBe(first.guestDeviceId);
    expect(again.deviceToken).toBeNull(); // cookie unchanged
    expect(devices().filter((d) => d.guestDeviceId === first.guestDeviceId)).toHaveLength(1);
    expect(
      fx.database.db
        .select()
        .from(schema.joinCode)
        .all()
        .find((c) => c.usedByDeviceId === first.guestDeviceId)?.usedAt,
    ).toBe(usedAt ?? "");
    // A device without the cookie cannot use the expired code.
    expectDomainError(() => join(code), "JOIN_CODE_USED");
  });

  test("BR19.4 GET join info tells the member it is already in, with its own label, and never uses the code", () => {
    const code = newCode();
    const first = join(code);
    const codeRow = () =>
      fx.database.db
        .select()
        .from(schema.joinCode)
        .all()
        .find((c) => c.usedByDeviceId === first.guestDeviceId);
    const info = fx.core.tableSessions.getJoinInfo(fx.database.db, code, first.deviceToken ?? "");
    expect(info.alreadyInSession).toBe(true);
    expect(info.deviceLabel).toBe("Guest 2"); // the opener's guest is Guest 1
    const unused = newCode();
    const before = JSON.stringify(devices());
    const peek = fx.core.tableSessions.getJoinInfo(fx.database.db, unused, undefined);
    expect(peek.codeState).toBe("valid");
    expect(peek.deviceLabel).toBeUndefined();
    expect(JSON.stringify(devices())).toBe(before); // BR19.5: read only
    expect(codeRow()?.usedAt).toBeTruthy();
  });

  test("BR19.4 a device whose session closed is treated as a newcomer for a code of another session", () => {
    const other = openWithGuest(fx, 1);
    fx.database.writeTx((tx) => fx.core.tableSessions.closeSession(tx, fx.actors.manager, other.sessionId));
    const outcome = join(newCode(), "stale-token-of-nobody");
    expect(outcome.sessionId).toBe(s.sessionId);
    expect(outcome.deviceToken).toBeTruthy();
  });

  test("BR19.8 replay with the matching cookie returns the stored answer and does not rotate the token", () => {
    const code = newCode();
    const first = join(code);
    const hashBefore = devices().find((d) => d.guestDeviceId === first.guestDeviceId)?.deviceTokenHash;
    const replay = fx.database.writeTx((tx) =>
      fx.core.tableSessions.replayJoin(tx, first.guestDeviceId, first.deviceToken ?? ""),
    );
    expect(replay).toMatchObject({ token: null, reissued: false, deviceLabel: "Guest 2" });
    expect(devices().find((d) => d.guestDeviceId === first.guestDeviceId)?.deviceTokenHash).toBe(
      hashBefore ?? "",
    );
  });

  test("BR19.8 a lost response: no cookie, just joined, never called the API, within 60 s gets a new token once", () => {
    const first = join(newCode());
    const replay = fx.database.writeTx((tx) =>
      fx.core.tableSessions.replayJoin(tx, first.guestDeviceId, undefined),
    );
    expect(replay.reissued).toBe(true);
    expect(replay.token).toBeTruthy();
    // The old token no longer authenticates; the new one does.
    expectDomainError(
      () => fx.core.tableSessions.authenticateDevice(first.deviceToken ?? "", fx.database.db),
      "UNAUTHENTICATED",
    );
    expect(fx.core.tableSessions.authenticateDevice(replay.token ?? "", fx.database.db).id).toBe(
      first.guestDeviceId,
    );
  });

  test("BR19.8 no new token after the 60 s window, after the device was active, or with a cookie of another session", () => {
    const a = join(newCode());
    const replay = (id: string, token?: string) =>
      fx.database.writeTx((tx) => fx.core.tableSessions.replayJoin(tx, id, token));
    // The device already used the API (authenticateDevice inside a write tx records lastSeenAt).
    fx.clock.advance(1000);
    fx.database.writeTx((tx) => fx.core.tableSessions.authenticateDevice(a.deviceToken ?? "", tx.db, true));
    expectDomainError(() => replay(a.guestDeviceId), "JOIN_CODE_USED");
    // Outside the window.
    const b = join(newCode());
    fx.clock.advance(JOIN_REPLAY_WINDOW_MS + 1000);
    expectDomainError(() => replay(b.guestDeviceId), "JOIN_CODE_USED");
    // A cookie that belongs to a different device (another session).
    const other = openWithGuest(fx, 1);
    const c = join(newCode());
    const otherCode = fx.database.writeTx((tx) =>
      fx.core.tableSessions.createJoinCode(tx, other.guest, other.sessionId),
    ).code;
    const otherToken = fx.database.writeTx((tx) =>
      fx.core.tableSessions.join(tx, otherCode, undefined, false),
    ).deviceToken;
    expectDomainError(() => replay(c.guestDeviceId, otherToken ?? ""), "JOIN_CODE_USED");
  });

  test("BR19.6 the session letter after Z is AA, then AB; a closed session gives its letter back", () => {
    const table = fx.tables[1]?.id ?? "";
    const labels: string[] = [];
    const sessions: string[] = [];
    for (let i = 0; i < 28; i++) {
      const o = fx.database.writeTx((tx) => fx.core.tableSessions.openSession(tx, fx.actors.manager, table));
      labels.push(o.session.label);
      sessions.push(o.session.sessionId);
    }
    expect(labels[0]).toBe("2-A");
    expect(labels[25]).toBe("2-Z");
    expect(labels[26]).toBe("2-AA");
    expect(labels[27]).toBe("2-AB");
    fx.database.writeTx((tx) => fx.core.tableSessions.closeSession(tx, fx.actors.manager, sessions[1] ?? ""));
    const again = fx.database.writeTx((tx) =>
      fx.core.tableSessions.openSession(tx, fx.actors.manager, table),
    );
    expect(again.session.label).toBe("2-B");
  });
});
