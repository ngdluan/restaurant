import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { existsSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  avatarInitials,
  DEFAULT_ROLE_PERMISSIONS,
  DomainError,
  PERMISSIONS,
  type Permission,
  ROLES,
} from "@app/contracts";
import { schema } from "@app/db";
import { eq } from "drizzle-orm";
import { sha256 } from "../src/ids.ts";
import { clearAvatar, prepareAvatar, purgeOrphanAvatars, setAvatar } from "../src/staff-access/avatar.ts";
import { type CoreFixture, createCoreFixture, TEST_PASSWORD } from "./fixtures.ts";
import { makePng } from "./image-fixtures.ts";
import { expectDomainError } from "./scenario.ts";

let fx: CoreFixture;
let dir: string;
beforeEach(async () => {
  fx = await createCoreFixture();
  dir = mkdtempSync(join(tmpdir(), "user-perm-"));
});
afterEach(() => {
  fx.database.close();
  rmSync(dir, { recursive: true, force: true });
});

const db = () => fx.database.db;
const matrix = () => fx.core.permissions.matrix(db());

/** Save the matrix as `actor`, after `edit` changed a copy of the current one. */
const save = (
  actor: CoreFixture["actors"]["manager"],
  edit: (m: ReturnType<typeof matrix>) => void,
): ReturnType<typeof matrix> => {
  const m = matrix();
  edit(m);
  return fx.database.writeTx((tx) => fx.core.permissions.setMatrix(tx, actor, m)).matrix as ReturnType<
    typeof matrix
  >;
};

describe("role x permission matrix", () => {
  test("FR1.2 FR2.3 the database seed of migration 0007 equals the defaults derived from x-roles", () => {
    const stored = db().select().from(schema.rolePermission).all();
    expect(stored).toHaveLength(ROLES.length * PERMISSIONS.length);
    for (const row of stored)
      expect(row.granted, `${row.role} ${row.permission}`).toBe(
        DEFAULT_ROLE_PERMISSIONS[row.role][row.permission as Permission],
      );
  });

  test("FR1.3 NFR2 switching a permission applies at once, with no new sign-in", () => {
    const allows = () => fx.core.permissions.allows(db(), "Waiter", "menu.manage");
    expect(allows()).toBe(false);
    save(fx.actors.manager, (m) => {
      m.Waiter["menu.manage"] = true;
    });
    expect(allows()).toBe(true);
    expect(fx.core.permissions.permissionsOf(db(), "Waiter")).toContain("menu.manage");
    save(fx.actors.owner, (m) => {
      m.Waiter["menu.manage"] = false;
    });
    expect(allows()).toBe(false);
  });

  test("FR1.3 only a role with permissions.manage may save the matrix; the matrix must be complete", () => {
    expectDomainError(() => save(fx.actors.waiter, () => {}), "FORBIDDEN");
    expectDomainError(() => save(fx.actors.kitchen, () => {}), "FORBIDDEN");
    const error = (() => {
      try {
        fx.database.writeTx((tx) =>
          fx.core.permissions.setMatrix(tx, fx.actors.manager, { Waiter: { "menu.manage": true } }),
        );
      } catch (e) {
        return e as DomainError;
      }
      return null;
    })();
    expect(error?.code).toBe("VALIDATION_FAILED");
    // Taking the permission away from Manager ends their ability to save it again.
    save(fx.actors.owner, (m) => {
      m.Manager["permissions.manage"] = false;
    });
    expectDomainError(() => save(fx.actors.manager, () => {}), "FORBIDDEN");
  });

  test("FR1.5 SuperAdmin cannot remove users.manage or permissions.manage from itself", () => {
    for (const permission of ["users.manage", "permissions.manage"] as const) {
      expectDomainError(
        () =>
          save(fx.actors.owner, (m) => {
            m.SuperAdmin[permission] = false;
          }),
        "VALIDATION_FAILED",
      );
      expect(fx.core.permissions.allows(db(), "SuperAdmin", permission)).toBe(true);
    }
    // Even a stored "off" row cannot lock SuperAdmin out.
    fx.database.writeTx((tx) => fx.core.permissions.setGrant(tx, "SuperAdmin", "users.manage", false));
    expect(fx.core.permissions.allows(db(), "SuperAdmin", "users.manage")).toBe(true);
  });

  test("FR5.2 me() carries the permissions of the role and no avatar by default", async () => {
    const login = await fx.core.staffAccess.login("waiter", TEST_PASSWORD);
    expect(login.me.permissions).toEqual(["kitchen.operate", "availability.toggle"]);
    expect(login.me.avatarUrl).toBeNull();
    expect(login.me.avatarSource).toBeNull();
    save(fx.actors.manager, (m) => {
      m.Waiter["tables.manage"] = true;
    });
    const actor = fx.core.staffAccess.authenticate(login.token);
    expect(fx.core.staffAccess.me(actor).permissions).toContain("tables.manage");
  });
});

describe("change password and sign-in rules", () => {
  const change = async (token: string, current: string, next: string) => {
    const actor = fx.core.staffAccess.authenticate(token);
    const prepared = await fx.core.staffAccess.prepareChangePassword(actor, current, next);
    fx.database.writeTx((tx) => fx.core.staffAccess.applyChangePassword(tx, actor, prepared, token));
  };

  test("FR3.3 a correct change revokes the other sessions and keeps the current one; the new password signs in", async () => {
    const a = await fx.core.staffAccess.login("waiter", TEST_PASSWORD);
    const b = await fx.core.staffAccess.login("waiter", TEST_PASSWORD);
    await change(a.token, TEST_PASSWORD, "brand-new-password-1");
    expect(fx.core.staffAccess.isSessionValid(a.token)).toBe(true);
    expect(fx.core.staffAccess.isSessionValid(b.token)).toBe(false);
    const open = db()
      .select()
      .from(schema.staffSession)
      .where(eq(schema.staffSession.tokenHash, sha256(a.token)));
    expect(open.get()?.revokedAt).toBeNull();
    await expect(fx.core.staffAccess.login("waiter", TEST_PASSWORD)).rejects.toBeInstanceOf(DomainError);
    expect((await fx.core.staffAccess.login("waiter", "brand-new-password-1")).me.role).toBe("Waiter");
  });

  test("FR3.2 NFR1 a wrong current password is refused with a general message and changes nothing", async () => {
    const a = await fx.core.staffAccess.login("waiter", TEST_PASSWORD);
    const before = db()
      .select()
      .from(schema.user)
      .where(eq(schema.user.username, "waiter"))
      .get()?.passwordHash;
    const error = await change(a.token, "not-the-password", "brand-new-password-1").then(
      () => null,
      (e: unknown) => e as DomainError,
    );
    expect(error?.code).toBe("VALIDATION_FAILED");
    expect(JSON.stringify(error?.details)).not.toContain("waiter");
    expect(
      db().select().from(schema.user).where(eq(schema.user.username, "waiter")).get()?.passwordHash,
    ).toBe(before ?? "");
    expect(fx.core.staffAccess.isSessionValid(a.token)).toBe(true);
  });

  test("NFR1 five wrong current passwords in a minute lock the change-password route", async () => {
    const a = await fx.core.staffAccess.login("waiter", TEST_PASSWORD);
    for (let i = 0; i < 5; i++) await change(a.token, "bad", "brand-new-password-1").catch(() => undefined);
    const error = await change(a.token, TEST_PASSWORD, "brand-new-password-1").then(
      () => null,
      (e: unknown) => e as DomainError,
    );
    expect(error?.code).toBe("RATE_LIMITED");
  });

  test("FR3.4 a user without a password cannot sign in by password or change it; a Customer never signs in", async () => {
    const a = await fx.core.staffAccess.login("waiter", TEST_PASSWORD);
    db().update(schema.user).set({ passwordHash: null }).where(eq(schema.user.username, "waiter")).run();
    await expect(fx.core.staffAccess.login("waiter", TEST_PASSWORD)).rejects.toBeInstanceOf(DomainError);
    await expect(change(a.token, TEST_PASSWORD, "brand-new-password-1")).rejects.toBeInstanceOf(DomainError);
    // A customer row (FR6.1) has a password here only to prove the role itself blocks the sign-in.
    const hash = await Bun.password.hash(TEST_PASSWORD, {
      algorithm: "argon2id",
      memoryCost: 1024,
      timeCost: 1,
    });
    db()
      .insert(schema.user)
      .values({
        staffAccountId: "cust-1",
        username: "cust",
        displayName: "Customer",
        passwordHash: hash,
        role: "Customer",
        createdAt: "2026-12-08T02:00:00.000Z",
      })
      .run();
    await expect(fx.core.staffAccess.login("cust", TEST_PASSWORD)).rejects.toBeInstanceOf(DomainError);
    expect(fx.core.permissions.permissionsOf(db(), "Customer")).toEqual([]);
  });
});

describe("avatar", () => {
  test("FR4.2 initials and colour are stable", () => {
    expect(avatarInitials("Manager (test)")).toBe(avatarInitials("Manager (test)"));
    expect(avatarInitials("Nguyen Van An")).toBe("NA");
    expect(avatarInitials("   ")).toBe("?");
  });

  test("FR4.1 FR4.3 FR4.4 upload, replace and remove: source and url are recorded, old files are deleted, orphans purged", async () => {
    const actor = fx.actors.waiter;
    const first = await prepareAvatar(db(), actor, makePng(64, 64), dir);
    expect(first.fileName).toMatch(/^avatar-[0-9a-f]{32}\.webp$/);
    fx.database.writeTx((tx) => setAvatar(tx, fx.clock, actor, first));
    const row = () => db().select().from(schema.user).where(eq(schema.user.staffAccountId, actor.id)).get();
    expect(row()?.avatarSource).toBe("uploaded");
    expect(row()?.avatarUrl).toBe(`/uploads/${first.fileName}`);
    const me = fx.core.staffAccess.me(fx.core.staffAccess.authenticate(await tokenOf("waiter")));
    expect(me.avatarSource).toBe("uploaded");
    expect(me.avatarUrl).toBe(`/uploads/${first.fileName.replace(".webp", "-w400.webp")}`);

    const second = await prepareAvatar(db(), actor, makePng(64, 64), dir);
    fx.database.writeTx((tx) => setAvatar(tx, fx.clock, actor, second));
    expect(existsSync(join(dir, first.fileName))).toBe(false);
    expect(existsSync(join(dir, second.fileName))).toBe(true);

    // A leftover nobody references is removed at start-up; the referenced one stays.
    const stray = await prepareAvatar(db(), actor, makePng(64, 64), dir);
    expect(readdirSync(dir)).toContain(stray.fileName);
    expect(purgeOrphanAvatars(db(), dir)).toContain(stray.fileName);
    expect(existsSync(join(dir, second.fileName))).toBe(true);

    expect(fx.database.writeTx((tx) => clearAvatar(tx, fx.clock, actor, dir))).toBe(true);
    expect(row()?.avatarUrl).toBeNull();
    expect(row()?.avatarSource).toBeNull();
    expect(existsSync(join(dir, second.fileName))).toBe(false);
    // Removing again changes nothing.
    expect(fx.database.writeTx((tx) => clearAvatar(tx, fx.clock, actor, dir))).toBe(false);
  });

  test("FR4.1 NFR3 a file that is not an image is refused and leaves nothing on disk", async () => {
    const error = await prepareAvatar(
      db(),
      fx.actors.waiter,
      new TextEncoder().encode("not an image"),
      dir,
    ).then(
      () => null,
      (e: unknown) => e as DomainError,
    );
    expect(error?.code).toBe("VALIDATION_FAILED");
    expect(readdirSync(dir)).toEqual([]);
  });

  async function tokenOf(username: string): Promise<string> {
    return (await fx.core.staffAccess.login(username, TEST_PASSWORD)).token;
  }
});
