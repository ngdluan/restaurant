// The role x permission matrix (FR1.1-FR1.5). The catalogue and the defaults live in @app/contracts; the choices a
// manager makes live in the `role_permission` table. A (role, permission) without a row has the default, so a fresh
// database needs no seed. Every check reads the table, so a change applies from the next request (NFR2).
import {
  type Actor,
  type BoardAccess,
  DEFAULT_ROLE_PERMISSIONS,
  DomainError,
  PERMISSIONS,
  type Permission,
  type PermissionsView,
  ROLES,
  type Role,
  SUPERADMIN_LOCKED_PERMISSIONS,
  type UserRole,
} from "@app/contracts";
import type { Db, Tx } from "@app/db";
import { rolePermission } from "@app/db/schema/staff-access";
import { and, eq } from "drizzle-orm";
import { type Clock, iso } from "../clock.ts";
import { emit } from "../context.ts";

export type PermissionMatrix = Record<Role, Record<Permission, boolean>>;

const isPermission = (value: string): value is Permission =>
  (PERMISSIONS as readonly string[]).includes(value);

export class PermissionStore {
  constructor(private readonly deps: { clock: Clock }) {}

  /** True when `role` holds `permission` right now. A guest holds none; SuperAdmin always keeps the locked ones. */
  allows(db: Db, role: UserRole | "Guest", permission: Permission): boolean {
    if (role === "Guest") return false;
    if (role === "SuperAdmin" && SUPERADMIN_LOCKED_PERMISSIONS.includes(permission)) return true;
    const row = db
      .select({ granted: rolePermission.granted })
      .from(rolePermission)
      .where(and(eq(rolePermission.role, role), eq(rolePermission.permission, permission)))
      .get();
    return row ? row.granted : DEFAULT_ROLE_PERMISSIONS[role][permission];
  }

  /** The whole row of one role: the stored values over the defaults. */
  private matrixRow(db: Db, role: UserRole): Record<Permission, boolean> {
    const out: Record<Permission, boolean> = { ...DEFAULT_ROLE_PERMISSIONS[role] };
    for (const row of db.select().from(rolePermission).where(eq(rolePermission.role, role)).all()) {
      if (isPermission(row.permission)) out[row.permission] = row.granted;
    }
    if (role === "SuperAdmin") for (const p of SUPERADMIN_LOCKED_PERMISSIONS) out[p] = true;
    return out;
  }

  /** The permissions of `role` that are on, in catalogue order (what GET /auth/me returns). */
  permissionsOf(db: Db, role: UserRole): Permission[] {
    const row = this.matrixRow(db, role);
    return PERMISSIONS.filter((p) => row[p]);
  }

  matrix(db: Db): PermissionMatrix {
    const out = {} as PermissionMatrix;
    for (const role of ROLES) out[role] = this.matrixRow(db, role);
    return out;
  }

  view(db: Db): PermissionsView {
    return { roles: [...ROLES], permissions: [...PERMISSIONS], matrix: this.matrix(db) };
  }

  /** The kitchen board switch of every staff role, in the shape the board screens and the SSE event use. */
  boardAccess(db: Db): BoardAccess {
    const m = this.matrix(db);
    return {
      Waiter: m.Waiter["kitchen.operate"],
      Kitchen: m.Kitchen["kitchen.operate"],
      Manager: m.Manager["kitchen.operate"],
      SuperAdmin: m.SuperAdmin["kitchen.operate"],
    };
  }

  /** Write one cell (no actor check): used by `setMatrix` and by tests and seeds. Returns whether it changed. */
  setGrant(tx: Tx, role: UserRole, permission: Permission, granted: boolean): boolean {
    const before = this.matrixRow(tx.db, role)[permission];
    const updatedAt = iso(this.deps.clock.now());
    tx.db
      .insert(rolePermission)
      .values({ role, permission, granted, updatedAt })
      .onConflictDoUpdate({
        target: [rolePermission.role, rolePermission.permission],
        set: { granted, updatedAt },
      })
      .run();
    return before !== granted;
  }

  /**
   * FR1.3, FR1.5: replace the matrix of the four staff roles. The caller must hold `permissions.manage` (read inside
   * this transaction); every role and every permission must be present; SuperAdmin must keep `users.manage` and
   * `permissions.manage`, so nobody can lock themselves out. A change of `kitchen.operate` tells the open boards.
   */
  setMatrix(tx: Tx, actor: Actor, input: Record<string, Record<string, boolean>>): PermissionsView {
    if (actor.kind !== "staff" || !this.allows(tx.db, actor.role, "permissions.manage"))
      throw new DomainError("FORBIDDEN");
    const fields: Record<string, string> = {};
    for (const key of Object.keys(input))
      if (!(ROLES as readonly string[]).includes(key)) fields[key] = "Unknown role";
    for (const role of ROLES) {
      const row = input[role];
      if (!row) {
        fields[role] = "Missing role";
        continue;
      }
      for (const key of Object.keys(row))
        if (!isPermission(key)) fields[`${role}.${key}`] = "Unknown permission";
      for (const permission of PERMISSIONS)
        if (typeof row[permission] !== "boolean") fields[`${role}.${permission}`] = "Missing permission";
    }
    if (Object.keys(fields).length === 0)
      for (const permission of SUPERADMIN_LOCKED_PERMISSIONS)
        if (input.SuperAdmin?.[permission] !== true)
          fields[`SuperAdmin.${permission}`] = "SuperAdmin always keeps this permission";
    if (Object.keys(fields).length > 0) throw new DomainError("VALIDATION_FAILED", { fields });

    let kitchenChanged = false;
    for (const role of ROLES)
      for (const permission of PERMISSIONS) {
        const changed = this.setGrant(tx, role, permission, input[role]?.[permission] === true);
        if (changed && permission === "kitchen.operate") kitchenChanged = true;
      }
    if (kitchenChanged)
      emit(tx, "kitchen.access_changed", ["staff", "kitchen"], { access: this.boardAccess(tx.db) });
    return this.view(tx.db);
  }
}
