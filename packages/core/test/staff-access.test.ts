import { beforeEach, describe, expect, test } from "bun:test";
import { DomainError } from "@app/contracts";
import { schema } from "@app/db";
import { eq } from "drizzle-orm";
import { SESSION_TTL_MS, StaffAccess } from "../src/staff-access/index.ts";
import { createFixture, type Fixture, TEST_PASSWORD } from "./fixtures.ts";

let fx: Fixture;
let access: StaffAccess;

beforeEach(async () => {
  fx = await createFixture();
  access = new StaffAccess({ database: fx.database, clock: fx.clock });
});

async function expectCode(promise: Promise<unknown>, code: string) {
  const error = await promise.then(
    () => null,
    (e: unknown) => e,
  );
  expect(error).toBeInstanceOf(DomainError);
  expect((error as DomainError).code).toBe(code as DomainError["code"]);
}

describe("U1 StaffAccess", () => {
  test("BR1.1 BR1.3 correct login creates a session and returns the role home", async () => {
    const result = await access.login("kitchen", TEST_PASSWORD);
    expect(result.me.role).toBe("Kitchen");
    expect(result.me.home).toBe("K1");
    expect(result.token.length).toBeGreaterThanOrEqual(43); // 32 bytes base64url
    const rows = fx.database.db.select().from(schema.staffSession).all();
    expect(rows).toHaveLength(1);
    // NFR6.7: only the hash is stored.
    expect(rows[0]?.tokenHash).not.toBe(result.token);
    expect(access.authenticate(result.token).role).toBe("Kitchen");
  });

  test("BR1.1 wrong password returns WRONG_CREDENTIALS and creates no session", async () => {
    await expectCode(access.login("manager", "not-the-password"), "WRONG_CREDENTIALS");
    expect(fx.database.db.select().from(schema.staffSession).all()).toHaveLength(0);
  });

  test("BR1.1 unknown username returns the same WRONG_CREDENTIALS", async () => {
    await expectCode(access.login("ghost", TEST_PASSWORD), "WRONG_CREDENTIALS");
  });

  test("BR1.1 BR1.5 locked account cannot sign in and an existing session stops working", async () => {
    const { token } = await access.login("waiter", TEST_PASSWORD);
    fx.database.writeTx(({ db }) =>
      db
        .update(schema.staffAccount)
        .set({ status: "locked" })
        .where(eq(schema.staffAccount.username, "waiter"))
        .run(),
    );
    await expectCode(access.login("waiter", TEST_PASSWORD), "WRONG_CREDENTIALS");
    expect(() => access.authenticate(token)).toThrow(DomainError);
  });

  test("BR1.2 session expires exactly at 12 hours", async () => {
    const { token } = await access.login("manager", TEST_PASSWORD);
    fx.clock.advance(SESSION_TTL_MS - 1);
    expect(access.authenticate(token).role).toBe("Manager");
    fx.clock.advance(1);
    try {
      access.authenticate(token);
      throw new Error("expected SESSION_EXPIRED");
    } catch (e) {
      expect((e as DomainError).code).toBe("SESSION_EXPIRED");
    }
  });

  test("Log out revokes the session", async () => {
    const { token } = await access.login("owner", TEST_PASSWORD);
    access.logout(token);
    const row = fx.database.db.select().from(schema.staffSession).get();
    expect(row?.revokedAt).not.toBeNull();
    expect(() => access.authenticate(token)).toThrow("Please sign in");
  });

  test("NFR6.5 five failures in a minute lock the username even for the right password", async () => {
    for (let i = 0; i < 5; i++) await expectCode(access.login("kitchen", "bad"), "WRONG_CREDENTIALS");
    await expectCode(access.login("kitchen", TEST_PASSWORD), "WRONG_CREDENTIALS");
    expect(fx.database.db.select().from(schema.staffSession).all()).toHaveLength(0);
  });

  test("NFR6.5 lock lifts after 1 minute (fake clock)", async () => {
    for (let i = 0; i < 5; i++) await expectCode(access.login("kitchen", "bad"), "WRONG_CREDENTIALS");
    fx.clock.advance(59_999);
    await expectCode(access.login("kitchen", TEST_PASSWORD), "WRONG_CREDENTIALS");
    fx.clock.advance(1);
    const result = await access.login("kitchen", TEST_PASSWORD);
    expect(result.me.role).toBe("Kitchen");
  });
});
