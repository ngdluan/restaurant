import { describe, expect, test } from "bun:test";
import { Value } from "@sinclair/typebox/value";
import {
  avatarColor,
  avatarInitials,
  ChangePasswordBodySchema,
  DEFAULT_ROLE_PERMISSIONS,
  MeSchema,
  OPERATION_PERMISSION,
  PERMISSIONS,
  policyAllows,
  ROLE_CODE,
  SetPermissionsBodySchema,
  UPLOAD_EXTENSIONS,
  UPLOAD_PREFIXES,
  USER_ROLES,
  X_ROLES,
} from "../src/index.ts";

describe("user management contracts", () => {
  test("FR1.1 FR1.2 the defaults of every role are derived from x-roles and agree for each permission", () => {
    expect(DEFAULT_ROLE_PERMISSIONS.Manager).toEqual(Object.fromEntries(PERMISSIONS.map((p) => [p, true])));
    expect(DEFAULT_ROLE_PERMISSIONS.Waiter["kitchen.operate"]).toBe(true);
    expect(DEFAULT_ROLE_PERMISSIONS.Waiter["availability.toggle"]).toBe(true);
    expect(DEFAULT_ROLE_PERMISSIONS.Waiter["users.manage"]).toBe(false);
    expect(DEFAULT_ROLE_PERMISSIONS.Kitchen["kitchen.operate"]).toBe(true);
    expect(DEFAULT_ROLE_PERMISSIONS.Kitchen["menu.manage"]).toBe(false);
    // A customer has nothing by default.
    expect(Object.values(DEFAULT_ROLE_PERMISSIONS.Customer).some(Boolean)).toBe(false);
    // Every operation of one permission lists the same staff roles in x-roles, so the derivation is unambiguous.
    const byPermission = new Map<string, string>();
    for (const [op, permission] of Object.entries(OPERATION_PERMISSION)) {
      const roles = [...X_ROLES[op as keyof typeof X_ROLES]].join(",");
      expect(byPermission.get(permission) ?? roles, op).toBe(roles);
      byPermission.set(permission, roles);
    }
  });

  test("FR6.1 the Customer role exists with code C, in no x-roles entry, and the avatar upload prefix is registered", () => {
    expect(USER_ROLES).toContain("Customer");
    expect(ROLE_CODE.Customer).toBe("C");
    for (const roles of Object.values(X_ROLES))
      expect((roles as readonly string[]).includes("C")).toBe(false);
    expect(policyAllows("Customer", "GET /auth/me")).toBe(false);
    expect(UPLOAD_PREFIXES.avatar).toBe("avatar-");
    expect([...UPLOAD_EXTENSIONS.avatar]).toEqual(["png", "jpg", "webp"]);
  });

  test("NFR2 FR3.2 FR4.1 every new route has an x-roles entry; bodies are validated", () => {
    for (const op of ["PUT /me/password", "PUT /me/avatar", "DELETE /me/avatar"] as const)
      expect([...X_ROLES[op]], op).toEqual(["SA", "M", "W", "K"]);
    expect(Value.Check(ChangePasswordBodySchema, { currentPassword: "a", newPassword: "12345678" })).toBe(
      true,
    );
    expect(Value.Check(ChangePasswordBodySchema, { currentPassword: "a", newPassword: "1234567" })).toBe(
      false,
    );
    expect(
      Value.Check(ChangePasswordBodySchema, { currentPassword: "a", newPassword: "12345678", x: 1 }),
    ).toBe(false);
    expect(Value.Check(SetPermissionsBodySchema, { matrix: { Waiter: { "kitchen.operate": true } } })).toBe(
      true,
    );
    expect(Value.Check(SetPermissionsBodySchema, { matrix: { Waiter: { "kitchen.operate": "yes" } } })).toBe(
      false,
    );
    const me = {
      staffAccountId: "u",
      displayName: "A",
      username: "alice",
      email: null,
      role: "Waiter",
      home: "W1",
      avatarSource: null,
      avatarUrl: null,
      permissions: [],
    };
    expect(Value.Check(MeSchema, me)).toBe(true);
    expect(Value.Check(MeSchema, { ...me, email: "a@example.test" })).toBe(true);
    expect(Value.Check(MeSchema, { ...me, username: undefined })).toBe(false);
  });

  test("FR4.2 initials and colour are stable for a name", () => {
    expect(avatarInitials("Nguyen Van An")).toBe("NA");
    expect(avatarInitials("  an  ")).toBe("A");
    expect(avatarInitials("")).toBe("?");
    expect(avatarColor("Nguyen Van An")).toBe(avatarColor("  nguyen van an "));
    expect(avatarColor("Alice")).toMatch(/^#[0-9a-f]{6}$/);
  });
});
