// StaffAccess administration (U2, screen A1): list, create, and change role / lock / reset password.
// Every check reads the target row INSIDE the write transaction (BR11.10), and all authority rules live in the
// pure function `canManage` so one data table can test every operator x target x change combination.
import {
  type Actor,
  DomainError,
  type PatchAccountBody,
  type Role,
  type StaffAccountView,
  USERNAME_PATTERN,
} from "@app/contracts";
import type { Db, Tx } from "@app/db";
import { staffAccount, staffSession } from "@app/db/schema/staff-access";
import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import { type Clock, iso } from "../clock.ts";
import { emit } from "../context.ts";
import { ulid } from "../ids.ts";

export type StaffActor = Extract<Actor, { kind: "staff" }>;

export interface ManageTarget {
  id: string;
  role: Role;
  isOwner: boolean;
}

export type Change =
  | { kind: "create"; role: Role }
  | { kind: "role"; role: Role }
  | { kind: "status"; status: "active" | "locked" }
  | { kind: "password" };

export type Verdict = "allow" | "FORBIDDEN" | "NOT_FOUND";

const MANAGER_SCOPE: readonly Role[] = ["Waiter", "Kitchen"];
const ASSIGNABLE_BY_SUPERADMIN: readonly Role[] = ["Manager", "Waiter", "Kitchen"];

/** Roles whose accounts an operator may see and manage (BR11.8). */
export function visibleRoles(role: Role): readonly Role[] {
  if (role === "SuperAdmin") return ["SuperAdmin", "Manager", "Waiter", "Kitchen"];
  if (role === "Manager") return MANAGER_SCOPE;
  return [];
}

/**
 * Pure authority rule (BR11.1, BR11.3, BR11.4, BR11.6, BR11.7, BR11.10).
 * `target` is null for a create. A target outside the operator's view is NOT_FOUND (no existence leak).
 */
export function canManage(
  operator: Pick<StaffActor, "id" | "role">,
  target: ManageTarget | null,
  change: Change,
): Verdict {
  if (operator.role !== "SuperAdmin" && operator.role !== "Manager") return "FORBIDDEN";
  const allowedRoles = operator.role === "SuperAdmin" ? ASSIGNABLE_BY_SUPERADMIN : MANAGER_SCOPE;

  if (change.kind === "create") return allowedRoles.includes(change.role) ? "allow" : "FORBIDDEN";
  if (!target) return "NOT_FOUND";
  if (!visibleRoles(operator.role).includes(target.role)) return "NOT_FOUND";
  if (change.kind === "role" || change.kind === "status") {
    // The owner is protected from every role change and every lock/unlock, even by the owner (BR11.3).
    if (target.isOwner) return "FORBIDDEN";
  }
  if (target.id === operator.id) return "FORBIDDEN"; // nobody changes their own role, status or password (BR11.4)
  if (change.kind === "role") {
    if (!allowedRoles.includes(change.role)) return "FORBIDDEN"; // new role out of scope (and never SuperAdmin)
    if (target.role === "SuperAdmin") return "FORBIDDEN"; // a SuperAdmin keeps the role
  }
  return "allow";
}

export function assertCanManage(
  operator: Pick<StaffActor, "id" | "role">,
  target: ManageTarget | null,
  change: Change,
): void {
  const verdict = canManage(operator, target, change);
  if (verdict !== "allow") throw new DomainError(verdict);
}

type AccountRow = typeof staffAccount.$inferSelect;

/** Only the allowed fields ever leave the block (NFR6.12): never the hash. */
export function toAccountView(row: AccountRow): StaffAccountView {
  return {
    staffAccountId: row.staffAccountId,
    username: row.username,
    displayName: row.displayName,
    role: row.role,
    status: row.status,
    isOwner: row.isOwner,
    createdAt: row.createdAt,
  };
}

/** What happened, for the `admin.action` log line written after the commit (NFR14.8). */
export interface AdminActionInfo {
  action: string;
  targetId?: string;
  role?: string;
  before?: string;
  after?: string;
  fields?: string[];
  logoVersion?: number;
}

/** Argon2id like the login path; run it BEFORE the write transaction (the body cannot await). */
export function hashPassword(password: string): Promise<string> {
  return Bun.password.hash(password, { algorithm: "argon2id" });
}

export interface CreateAccountInput {
  username: string;
  displayName: string;
  role: Role;
  passwordHash: string;
}

export function createStaffAdmin(deps: { clock: Clock }) {
  const { clock } = deps;

  function operatorOf(actor: Actor): StaffActor {
    if (actor.kind !== "staff") throw new DomainError("FORBIDDEN");
    return actor;
  }

  /** GET /admin/accounts: the accounts in the viewer's scope (BR11.8). */
  function listAccounts(db: Db, actor: Actor): StaffAccountView[] {
    const operator = operatorOf(actor);
    const roles = visibleRoles(operator.role);
    if (roles.length === 0) throw new DomainError("FORBIDDEN");
    return db
      .select()
      .from(staffAccount)
      .where(inArray(staffAccount.role, [...roles]))
      .orderBy(asc(staffAccount.username))
      .all()
      .map(toAccountView);
  }

  /** POST /admin/accounts (BR11.1, BR11.2, BR11.9). The hash was made before the transaction. */
  function createAccount(
    tx: Tx,
    actor: Actor,
    input: CreateAccountInput,
  ): { account: StaffAccountView; info: AdminActionInfo } {
    const operator = operatorOf(actor);
    assertCanManage(operator, null, { kind: "create", role: input.role });
    const username = input.username.trim().toLowerCase();
    const displayName = input.displayName.trim();
    const fields: Record<string, string> = {};
    if (!new RegExp(USERNAME_PATTERN).test(username))
      fields.username = "Use 3-40 characters: a-z, 0-9, dot and underscore";
    if (displayName.length < 1 || displayName.length > 60) fields.displayName = "Enter 1-60 characters";
    if (Object.keys(fields).length > 0) throw new DomainError("VALIDATION_FAILED", { fields });
    if (tx.db.select().from(staffAccount).where(eq(staffAccount.username, username)).get())
      throw new DomainError("USERNAME_TAKEN", { fields: { username: "This username is taken." } });
    const row: AccountRow = {
      staffAccountId: ulid(clock.now().getTime()),
      username,
      displayName,
      passwordHash: input.passwordHash,
      role: input.role,
      status: "active",
      isOwner: false,
      createdAt: iso(clock.now()),
    };
    tx.db.insert(staffAccount).values(row).run();
    return {
      account: toAccountView(row),
      info: { action: "account.create", targetId: row.staffAccountId, role: row.role },
    };
  }

  function revokeSessions(tx: Tx, staffAccountId: string): void {
    tx.db
      .update(staffSession)
      .set({ revokedAt: iso(clock.now()) })
      .where(and(eq(staffSession.staffAccountId, staffAccountId), isNull(staffSession.revokedAt)))
      .run();
  }

  /**
   * PATCH /admin/accounts/{id}: exactly one of role, status, newPassword (BR11.10). `passwordHash` is the hash
   * of `newPassword`, made before the transaction. Role changes need no session revocation (BR11.5: the role is
   * read on every request); lock and password reset revoke every session in this transaction (BR11.6, BR11.7).
   */
  function patchAccount(
    tx: Tx,
    actor: Actor,
    targetId: string,
    change: PatchAccountBody,
    passwordHash?: string,
  ): { account: StaffAccountView; info: AdminActionInfo } {
    const operator = operatorOf(actor);
    const target = tx.db.select().from(staffAccount).where(eq(staffAccount.staffAccountId, targetId)).get();
    const manage: Change =
      "role" in change
        ? { kind: "role", role: change.role }
        : "status" in change
          ? { kind: "status", status: change.status }
          : { kind: "password" };
    assertCanManage(
      operator,
      target ? { id: target.staffAccountId, role: target.role, isOwner: target.isOwner } : null,
      manage,
    );
    if (!target) throw new DomainError("NOT_FOUND"); // unreachable: assertCanManage already threw

    let info: AdminActionInfo;
    if ("role" in change) {
      tx.db
        .update(staffAccount)
        .set({ role: change.role })
        .where(eq(staffAccount.staffAccountId, targetId))
        .run();
      info = { action: "account.role-change", targetId, before: target.role, after: change.role };
      emit(tx, "AccountAccessChanged", [], { staffAccountId: targetId });
    } else if ("status" in change) {
      tx.db
        .update(staffAccount)
        .set({ status: change.status })
        .where(eq(staffAccount.staffAccountId, targetId))
        .run();
      if (change.status === "locked") {
        revokeSessions(tx, targetId);
        emit(tx, "AccountAccessChanged", [], { staffAccountId: targetId });
        info = { action: "account.lock", targetId };
      } else {
        info = { action: "account.unlock", targetId };
      }
    } else {
      if (!passwordHash) throw new Error("patchAccount: newPassword needs its hash");
      tx.db.update(staffAccount).set({ passwordHash }).where(eq(staffAccount.staffAccountId, targetId)).run();
      revokeSessions(tx, targetId);
      emit(tx, "AccountAccessChanged", [], { staffAccountId: targetId });
      info = { action: "account.password-reset", targetId };
    }
    const updated = tx.db.select().from(staffAccount).where(eq(staffAccount.staffAccountId, targetId)).get();
    if (!updated) throw new DomainError("NOT_FOUND");
    return { account: toAccountView(updated), info };
  }

  return { listAccounts, createAccount, patchAccount };
}

export type StaffAdmin = ReturnType<typeof createStaffAdmin>;
