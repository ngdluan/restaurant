import { beforeEach, describe, expect, test } from "bun:test";
import { DomainError, JOIN_CODE_TTL_MS } from "@app/contracts";
import { schema } from "@app/db";
import { eq } from "drizzle-orm";
import { letterFor } from "../src/table-sessions/index.ts";
import { type CoreFixture, createCoreFixture } from "./fixtures.ts";

let fx: CoreFixture;
beforeEach(async () => {
  fx = await createCoreFixture();
});

const table = (i = 0) => fx.tables[i]?.id ?? "";

function open(tableIndex = 0) {
  return fx.database.writeTx((tx) =>
    fx.core.tableSessions.openSession(tx, fx.actors.manager, table(tableIndex)),
  );
}

function join(code: string, token?: string, leaveCurrent = false) {
  return fx.database.writeTx((tx) => fx.core.tableSessions.join(tx, code, token, leaveCurrent));
}

function codeOf(sessionId: string) {
  return fx.database.writeTx((tx) => fx.core.tableSessions.createJoinCode(tx, fx.actors.manager, sessionId));
}

function expectError(fn: () => unknown, code: string) {
  try {
    fn();
  } catch (error) {
    expect(error).toBeInstanceOf(DomainError);
    expect((error as DomainError).code).toBe(code as DomainError["code"]);
    return;
  }
  throw new Error(`expected DomainError ${code}`);
}

describe("U1 TableSessions", () => {
  test("BR3.1 BR3.2 sessions are named with the smallest free letter and a closed letter is reused", () => {
    const a = open();
    const b = open();
    expect(a.session.label).toBe("1-A");
    expect(b.session.label).toBe("1-B");
    expect(open(1).session.label).toBe("2-A"); // letters are per table
    fx.database.writeTx((tx) =>
      fx.core.tableSessions.closeSession(tx, fx.actors.manager, a.session.sessionId),
    );
    expect(open().session.label).toBe("1-A"); // reused
    expect(letterFor(25)).toBe("Z");
    expect(letterFor(26)).toBe("AA");
    // Only Manager and SuperAdmin may open (BR3.1).
    expectError(
      () => fx.database.writeTx((tx) => fx.core.tableSessions.openSession(tx, fx.actors.waiter, table())),
      "FORBIDDEN",
    );
  });

  test("BR3.3 a join code is valid until exactly 15:00 and then expired", () => {
    const { session, joinCode } = open();
    expect(JOIN_CODE_TTL_MS).toBe(15 * 60 * 1000);
    fx.clock.advance(JOIN_CODE_TTL_MS - 1);
    expect(fx.core.tableSessions.getJoinInfo(fx.database.db, joinCode.code, undefined).codeState).toBe(
      "valid",
    );
    fx.clock.advance(1);
    expect(fx.core.tableSessions.getJoinInfo(fx.database.db, joinCode.code, undefined).codeState).toBe(
      "expired",
    );
    expectError(() => join(joinCode.code), "JOIN_CODE_EXPIRED");
    // A fresh code for the same session works (UC3.4).
    const fresh = codeOf(session.sessionId);
    expect(join(fresh.code).sessionId).toBe(session.sessionId);
  });

  test("BR3.4 a code is single use: the second device gets JOIN_CODE_USED", () => {
    const { joinCode } = open();
    const first = join(joinCode.code);
    expect(first.deviceToken).toBeTruthy();
    expectError(() => join(joinCode.code), "JOIN_CODE_USED");
    expect(fx.core.tableSessions.getJoinInfo(fx.database.db, joinCode.code, undefined).codeState).toBe(
      "used",
    );
  });

  test("BR3.4 two devices racing for one code: exactly one wins and only one GuestDevice exists", () => {
    const { joinCode, session } = open();
    const results = [0, 1].map(() => {
      try {
        return join(joinCode.code);
      } catch (error) {
        return error;
      }
    });
    expect(results.filter((r) => r instanceof DomainError)).toHaveLength(1);
    const devices = fx.database.db
      .select()
      .from(schema.guestDevice)
      .where(eq(schema.guestDevice.sessionId, session.sessionId))
      .all();
    expect(devices).toHaveLength(1);
    const code = fx.database.db.select().from(schema.joinCode).get();
    expect(code?.usedByDeviceId).toBe(devices[0]?.guestDeviceId ?? "");
  });

  test("BR3.4 reading the join page (GET) does not use up the code", () => {
    const { joinCode } = open();
    for (let i = 0; i < 3; i++) {
      const info = fx.core.tableSessions.getJoinInfo(fx.database.db, joinCode.code, undefined);
      expect(info.codeState).toBe("valid");
      expect(info.label).toBe("1-A");
      expect(info.shopName).toBe("Test Shop");
    }
    expect(fx.database.db.select().from(schema.joinCode).get()?.usedAt).toBeNull();
    expect(join(joinCode.code).label).toBe("1-A");
  });

  test("BR3.7 switching session with leaveCurrent sets leftAt on the old device and ends its access", () => {
    const a = open();
    const b = open();
    const inA = join(a.joinCode.code);
    expect(
      fx.core.tableSessions.getJoinInfo(fx.database.db, b.joinCode.code, inA.deviceToken ?? "")
        .currentSessionLabel,
    ).toBe("1-A");
    const inB = join(b.joinCode.code, inA.deviceToken ?? "", true);
    expect(inB.sessionId).toBe(b.session.sessionId);
    const old = fx.database.db
      .select()
      .from(schema.guestDevice)
      .where(eq(schema.guestDevice.guestDeviceId, inA.guestDeviceId))
      .get();
    expect(old?.leftAt).toBeTruthy();
    expectError(
      () => fx.core.tableSessions.authenticateDevice(inA.deviceToken ?? "", fx.database.db),
      "UNAUTHENTICATED",
    );
    expect(fx.core.tableSessions.authenticateDevice(inB.deviceToken ?? "", fx.database.db).sessionId).toBe(
      b.session.sessionId,
    );
  });

  test("BR3.7 refusing the switch (no leaveCurrent) raises SESSION_SWITCH_REQUIRED and leaves the new code unused", () => {
    const a = open();
    const b = open();
    const inA = join(a.joinCode.code);
    expectError(() => join(b.joinCode.code, inA.deviceToken ?? "", false), "SESSION_SWITCH_REQUIRED");
    const codeB = fx.database.db
      .select()
      .from(schema.joinCode)
      .where(eq(schema.joinCode.sessionId, b.session.sessionId))
      .get();
    expect(codeB?.usedAt).toBeNull();
    // The device is still in session A.
    expect(fx.core.tableSessions.authenticateDevice(inA.deviceToken ?? "", fx.database.db).sessionId).toBe(
      a.session.sessionId,
    );
  });

  test("BR3.7 when the device's old session is already closed it joins the new one straight away", () => {
    const a = open();
    const b = open();
    const inA = join(a.joinCode.code);
    fx.database.writeTx((tx) =>
      fx.core.tableSessions.closeSession(tx, fx.actors.manager, a.session.sessionId),
    );
    const info = fx.core.tableSessions.getJoinInfo(fx.database.db, b.joinCode.code, inA.deviceToken ?? "");
    expect(info.currentSessionLabel).toBeNull();
    const inB = join(b.joinCode.code, inA.deviceToken ?? "", false);
    expect(inB.sessionId).toBe(b.session.sessionId);
  });

  test("BR3.3 BR8.4 a closed session refuses its code with SESSION_CLOSED before anything else, and unused codes are invalidated", () => {
    const { session, joinCode } = open();
    fx.clock.advance(JOIN_CODE_TTL_MS + 1000); // also expired: SESSION_CLOSED still wins
    fx.database.writeTx((tx) => fx.core.tableSessions.closeSession(tx, fx.actors.manager, session.sessionId));
    expectError(() => join(joinCode.code), "SESSION_CLOSED");
    expect(fx.database.db.select().from(schema.joinCode).get()?.invalidatedAt).toBeTruthy();
    expect(fx.core.tableSessions.getJoinInfo(fx.database.db, joinCode.code, undefined).codeState).toBe(
      "invalidated",
    );
  });
});
