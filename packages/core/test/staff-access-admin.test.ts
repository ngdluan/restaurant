import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { DomainError, type DomainEvent, type PatchAccountBody, type Role } from "@app/contracts";
import { schema } from "@app/db";
import {
  type Change,
  canManage,
  hashPassword,
  type ManageTarget,
  type Verdict,
} from "../src/staff-access/admin.ts";
import { type CoreFixture, createCoreFixture, TEST_PASSWORD } from "./fixtures.ts";

let fx: CoreFixture;
let events: DomainEvent[];
beforeEach(async () => {
  fx = await createCoreFixture();
  events = [];
  fx.database.setEventSink((e) => events.push(...e));
});
afterEach(() => fx.database.close());

const NEW_PASSWORD = "brand-new-secret-1";

async function create(actor: CoreFixture["actors"]["manager"], role: Role, username = "new.user") {
  const passwordHash = await hashPassword(TEST_PASSWORD);
  return fx.database.writeTx((tx) =>
    fx.core.staffAdmin.createAccount(tx, actor, { username, displayName: "New User", role, passwordHash }),
  );
}

function patch(
  actor: CoreFixture["actors"]["manager"],
  targetId: string,
  change: PatchAccountBody,
  hash?: string,
) {
  return fx.database.writeTx((tx) => fx.core.staffAdmin.patchAccount(tx, actor, targetId, change, hash));
}

const code = (fn: () => unknown): string => {
  try {
    fn();
  } catch (e) {
    if (e instanceof DomainError) return e.code;
    throw e;
  }
  return "OK";
};

// ---- the authority matrix, one data table (security-design.md section 4) ----
type Op = "SA" | "M" | "W" | "K";
const OPERATORS: Record<Op, { id: string; role: Role }> = {
  SA: { id: "op-sa", role: "SuperAdmin" },
  M: { id: "op-m", role: "Manager" },
  W: { id: "op-w", role: "Waiter" },
  K: { id: "op-k", role: "Kitchen" },
};
const T = (role: Role, extra: Partial<ManageTarget> = {}): ManageTarget => ({
  id: `t-${role}`,
  role,
  isOwner: false,
  ...extra,
});

const MATRIX: { op: Op; target: ManageTarget | null; change: Change; expect: Verdict; why: string }[] = [
  // create (BR11.1)
  {
    op: "SA",
    target: null,
    change: { kind: "create", role: "Manager" },
    expect: "allow",
    why: "SA creates Manager",
  },
  {
    op: "SA",
    target: null,
    change: { kind: "create", role: "Waiter" },
    expect: "allow",
    why: "SA creates Waiter",
  },
  {
    op: "SA",
    target: null,
    change: { kind: "create", role: "SuperAdmin" },
    expect: "FORBIDDEN",
    why: "nobody creates SA",
  },
  {
    op: "M",
    target: null,
    change: { kind: "create", role: "Waiter" },
    expect: "allow",
    why: "M creates Waiter",
  },
  {
    op: "M",
    target: null,
    change: { kind: "create", role: "Kitchen" },
    expect: "allow",
    why: "M creates Kitchen",
  },
  {
    op: "M",
    target: null,
    change: { kind: "create", role: "Manager" },
    expect: "FORBIDDEN",
    why: "M cannot create Manager",
  },
  {
    op: "M",
    target: null,
    change: { kind: "create", role: "SuperAdmin" },
    expect: "FORBIDDEN",
    why: "M cannot create SA",
  },
  {
    op: "W",
    target: null,
    change: { kind: "create", role: "Kitchen" },
    expect: "FORBIDDEN",
    why: "Waiter has no admin",
  },
  {
    op: "K",
    target: null,
    change: { kind: "create", role: "Kitchen" },
    expect: "FORBIDDEN",
    why: "Kitchen has no admin",
  },
  // role change
  {
    op: "SA",
    target: T("Waiter"),
    change: { kind: "role", role: "Manager" },
    expect: "allow",
    why: "SA promotes Waiter",
  },
  {
    op: "SA",
    target: T("Manager"),
    change: { kind: "role", role: "Kitchen" },
    expect: "allow",
    why: "SA moves Manager",
  },
  {
    op: "SA",
    target: T("Waiter"),
    change: { kind: "role", role: "SuperAdmin" },
    expect: "FORBIDDEN",
    why: "no one becomes SA",
  },
  {
    op: "SA",
    target: T("SuperAdmin"),
    change: { kind: "role", role: "Manager" },
    expect: "FORBIDDEN",
    why: "SA keeps role",
  },
  {
    op: "M",
    target: T("Waiter"),
    change: { kind: "role", role: "Kitchen" },
    expect: "allow",
    why: "M Waiter<->Kitchen",
  },
  {
    op: "M",
    target: T("Waiter"),
    change: { kind: "role", role: "Manager" },
    expect: "FORBIDDEN",
    why: "M cannot promote",
  },
  {
    op: "M",
    target: T("Manager"),
    change: { kind: "role", role: "Waiter" },
    expect: "NOT_FOUND",
    why: "Manager target out of view",
  },
  {
    op: "M",
    target: T("SuperAdmin"),
    change: { kind: "role", role: "Waiter" },
    expect: "NOT_FOUND",
    why: "SA target out of view",
  },
  {
    op: "W",
    target: T("Kitchen"),
    change: { kind: "role", role: "Waiter" },
    expect: "FORBIDDEN",
    why: "Waiter has no admin",
  },
  // lock / unlock
  {
    op: "SA",
    target: T("Manager"),
    change: { kind: "status", status: "locked" },
    expect: "allow",
    why: "SA locks Manager",
  },
  {
    op: "SA",
    target: T("Waiter", { isOwner: true }),
    change: { kind: "status", status: "locked" },
    expect: "FORBIDDEN",
    why: "owner is protected",
  },
  {
    op: "SA",
    target: T("Waiter", { id: OPERATORS.SA.id }),
    change: { kind: "status", status: "locked" },
    expect: "FORBIDDEN",
    why: "not oneself",
  },
  {
    op: "M",
    target: T("Kitchen"),
    change: { kind: "status", status: "locked" },
    expect: "allow",
    why: "M locks Kitchen",
  },
  {
    op: "M",
    target: T("Kitchen"),
    change: { kind: "status", status: "active" },
    expect: "allow",
    why: "M unlocks Kitchen",
  },
  {
    op: "M",
    target: T("Manager"),
    change: { kind: "status", status: "locked" },
    expect: "NOT_FOUND",
    why: "Manager target out of view",
  },
  // password reset
  { op: "SA", target: T("Manager"), change: { kind: "password" }, expect: "allow", why: "SA resets Manager" },
  {
    op: "SA",
    target: T("Waiter", { id: OPERATORS.SA.id }),
    change: { kind: "password" },
    expect: "FORBIDDEN",
    why: "not oneself",
  },
  { op: "M", target: T("Waiter"), change: { kind: "password" }, expect: "allow", why: "M resets Waiter" },
  {
    op: "M",
    target: T("Manager"),
    change: { kind: "password" },
    expect: "NOT_FOUND",
    why: "Manager target out of view",
  },
  {
    op: "K",
    target: T("Waiter"),
    change: { kind: "password" },
    expect: "FORBIDDEN",
    why: "Kitchen has no admin",
  },
  // a missing target
  {
    op: "M",
    target: null,
    change: { kind: "role", role: "Waiter" },
    expect: "NOT_FOUND",
    why: "no such account",
  },
];

describe("U2 StaffAccess administration", () => {
  test("BR11.1 BR11.3 BR11.4 BR11.10 the authority matrix (operator x target x change) from one table", () => {
    for (const row of MATRIX) {
      expect(canManage(OPERATORS[row.op], row.target, row.change), `${row.op}: ${row.why}`).toBe(row.expect);
    }
  });

  test("AC1.5.1 AC1.5.2 BR11.9 a Manager creates a Waiter (name normalised, signs in); creating a Manager is 403", async () => {
    const { account } = await create(fx.actors.manager, "Waiter", "  New.User ");
    expect(account).toMatchObject({ username: "new.user", role: "Waiter", status: "active", isOwner: false });
    expect(Object.keys(account).sort()).toEqual(
      ["createdAt", "displayName", "isOwner", "role", "staffAccountId", "status", "username"].sort(),
    );
    const login = await fx.core.staffAccess.login("NEW.USER", TEST_PASSWORD);
    expect(login.me.role).toBe("Waiter");
    expect(login.me.home).toBe("W1");
    await expect(create(fx.actors.manager, "Manager", "other.mgr")).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
    const sa = await create(fx.actors.owner, "Manager", "other.mgr");
    expect(sa.account.role).toBe("Manager");
  });

  test("AC1.5.3 BR11.2 a duplicate username is 409 USERNAME_TAKEN whatever the case and nothing is created", async () => {
    await create(fx.actors.manager, "Waiter", "dup.user");
    const err = await create(fx.actors.manager, "Kitchen", "DUP.USER").catch((e: unknown) => e);
    expect(err).toBeInstanceOf(DomainError);
    expect(err).toMatchObject({ code: "USERNAME_TAKEN", status: 409, message: "This username is taken." });
    expect(
      fx.core.staffAdmin
        .listAccounts(fx.database.db, fx.actors.owner)
        .filter((a) => a.username === "dup.user"),
    ).toHaveLength(1);
  });

  test("BR11.9 invalid username or display name is 400 with per-field errors", async () => {
    const err = (await create(fx.actors.manager, "Waiter", "no spaces!").catch(
      (e: unknown) => e,
    )) as DomainError;
    expect(err.code).toBe("VALIDATION_FAILED");
    expect(err.details).toEqual({ fields: { username: expect.any(String) } });
  });

  test("BR11.8 NFR6.12 the list is scoped to the viewer and never carries a password or hash", () => {
    const owner = fx.core.staffAdmin.listAccounts(fx.database.db, fx.actors.owner);
    expect(owner.map((a) => a.role).sort()).toEqual(["Kitchen", "Manager", "SuperAdmin", "Waiter"]);
    const manager = fx.core.staffAdmin.listAccounts(fx.database.db, fx.actors.manager);
    expect(manager.map((a) => a.role).sort()).toEqual(["Kitchen", "Waiter"]);
    expect(JSON.stringify(owner)).not.toMatch(/passwordHash|argon2/);
    expect(code(() => fx.core.staffAdmin.listAccounts(fx.database.db, fx.actors.waiter))).toBe("FORBIDDEN");
  });

  test("BR11.5 AC1.1.5 a role change applies to the next request and publishes AccountAccessChanged", async () => {
    const login = await fx.core.staffAccess.login("waiter", TEST_PASSWORD);
    const { account, info } = patch(fx.actors.manager, fx.accounts.waiter.id, { role: "Kitchen" });
    expect(account.role).toBe("Kitchen");
    expect(info).toMatchObject({ action: "account.role-change", before: "Waiter", after: "Kitchen" });
    expect(fx.core.staffAccess.authenticate(login.token).role).toBe("Kitchen"); // session kept, new role read
    expect(events).toEqual([
      { type: "AccountAccessChanged", channels: [], data: { staffAccountId: fx.accounts.waiter.id } },
    ]);
  });

  test("BR11.7 locking revokes every session, login fails, unlocking does not restore the old session", async () => {
    const first = await fx.core.staffAccess.login("kitchen", TEST_PASSWORD);
    const second = await fx.core.staffAccess.login("kitchen", TEST_PASSWORD);
    patch(fx.actors.manager, fx.accounts.kitchen.id, { status: "locked" });
    for (const t of [first.token, second.token])
      expect(code(() => fx.core.staffAccess.authenticate(t))).toBe("UNAUTHENTICATED");
    await expect(fx.core.staffAccess.login("kitchen", TEST_PASSWORD)).rejects.toMatchObject({
      code: "WRONG_CREDENTIALS",
    });
    expect(events.map((e) => e.type)).toEqual(["AccountAccessChanged"]);
    patch(fx.actors.manager, fx.accounts.kitchen.id, { status: "active" });
    expect(code(() => fx.core.staffAccess.authenticate(first.token))).toBe("UNAUTHENTICATED"); // not restored
    expect((await fx.core.staffAccess.login("kitchen", TEST_PASSWORD)).me.role).toBe("Kitchen");
  });

  test("BR11.6 AC1.5.5 a password reset replaces the hash and revokes every session", async () => {
    const old = await fx.core.staffAccess.login("waiter", TEST_PASSWORD);
    patch(
      fx.actors.manager,
      fx.accounts.waiter.id,
      { newPassword: NEW_PASSWORD },
      await hashPassword(NEW_PASSWORD),
    );
    expect(code(() => fx.core.staffAccess.authenticate(old.token))).toBe("UNAUTHENTICATED");
    await expect(fx.core.staffAccess.login("waiter", TEST_PASSWORD)).rejects.toMatchObject({
      code: "WRONG_CREDENTIALS",
    });
    expect((await fx.core.staffAccess.login("waiter", NEW_PASSWORD)).me.role).toBe("Waiter");
  });

  test("AC1.5.4 BR11.3 BR11.4 the owner cannot be changed or locked, nobody acts on themselves, a Manager cannot see a Manager", () => {
    expect(code(() => patch(fx.actors.owner, fx.accounts.owner.id, { role: "Manager" }))).toBe("FORBIDDEN");
    expect(code(() => patch(fx.actors.owner, fx.accounts.owner.id, { status: "locked" }))).toBe("FORBIDDEN");
    expect(code(() => patch(fx.actors.manager, fx.accounts.manager.id, { role: "Waiter" }))).toBe(
      "NOT_FOUND",
    );
    expect(code(() => patch(fx.actors.manager, fx.accounts.owner.id, { status: "locked" }))).toBe(
      "NOT_FOUND",
    );
    expect(code(() => patch(fx.actors.manager, "no-such-id", { role: "Waiter" }))).toBe("NOT_FOUND");
    const owner = fx.database.db.select().from(schema.staffAccount).all();
    expect(owner.find((a) => a.isOwner)?.status).toBe("active");
    expect(events).toEqual([]); // every refusal rolled back: no event
  });

  test("BR11.10 the check and the write share one transaction: a refused change leaves the row and sessions alone", async () => {
    const login = await fx.core.staffAccess.login("waiter", TEST_PASSWORD);
    expect(code(() => patch(fx.actors.manager, fx.accounts.waiter.id, { role: "Manager" }))).toBe(
      "FORBIDDEN",
    );
    expect(fx.core.staffAccess.authenticate(login.token).role).toBe("Waiter");
  });
});
