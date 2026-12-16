// StaffAccess administration (U2, screen A1): list, create, and change role / lock / display name / email (FR2, FR5).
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
import { user } from "@app/db/schema/staff-access";
import { asc, eq, inArray } from "drizzle-orm";
import { type Clock, iso } from "../clock.ts";
import { emit } from "../context.ts";
import { ulid } from "../ids.ts";
import { resolveDisplayName, resolveEmail } from "./email.ts";
import { isStaffRole } from "./index.ts";
import { revokeSessions } from "./sessions.ts";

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
  | { kind: "profile" };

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
  // An administrator may correct the display name and email of anyone in view, the owner included (FR5.1);
  // passwords are never changed by someone else (FR4.2), so there is no such change kind any more.
  if (change.kind === "profile") return "allow";
  if (target.id === operator.id) return "FORBIDDEN"; // nobody changes their own role or status (BR11.4)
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

type AccountRow = typeof user.$inferSelect;
/** A user row of one of the four staff roles (a `Customer` row never reaches the staff screens). */
type StaffRow = AccountRow & { role: Role };

/** Only the allowed fields ever leave the block (NFR6.12): never the hash. */
export function toAccountView(row: StaffRow): StaffAccountView {
  return {
    staffAccountId: row.staffAccountId,
    username: row.username ?? "",
    displayName: row.displayName,
    email: row.email,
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
  email: string;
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
      .from(user)
      .where(inArray(user.role, [...roles]))
      .orderBy(asc(user.username))
      .all()
      .filter((row): row is StaffRow => isStaffRole(row.role))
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
    if (tx.db.select().from(user).where(eq(user.username, username)).get())
      throw new DomainError("USERNAME_TAKEN", { fields: { username: "This username is taken." } });
    const email = resolveEmail(tx, input.email);
    const row: StaffRow = {
      staffAccountId: ulid(clock.now().getTime()),
      username,
      displayName,
      passwordHash: input.passwordHash,
      email,
      role: input.role,
      status: "active",
      isOwner: false,
      avatarSource: null,
      avatarUrl: null,
      createdAt: iso(clock.now()),
      updatedAt: null,
    };
    tx.db.insert(user).values(row).run();
    return {
      account: toAccountView(row),
      info: { action: "account.create", targetId: row.staffAccountId, role: row.role },
    };
  }

  /**
   * PATCH /admin/accounts/{id}: exactly one of role, status, or a profile edit (displayName and/or email)
   * (BR11.10, FR5). There is no password branch: an administrator never changes another person's password (FR4.2).
   * Role changes need no session revocation (BR11.5: the role is read on every request); lock revokes every
   * session in this transaction (BR11.6). A profile edit never logs a value, only the changed field names (NFR3).
   */
  function patchAccount(
    tx: Tx,
    actor: Actor,
    targetId: string,
    change: PatchAccountBody,
  ): { account: StaffAccountView; info: AdminActionInfo } {
    const operator = operatorOf(actor);
    const found = tx.db.select().from(user).where(eq(user.staffAccountId, targetId)).get();
    // A customer is not a staff account: it is as good as not found here.
    const target = found && isStaffRole(found.role) ? { ...found, role: found.role } : undefined;
    const manage: Change =
      "role" in change
        ? { kind: "role", role: change.role }
        : "status" in change
          ? { kind: "status", status: change.status }
          : { kind: "profile" };
    assertCanManage(
      operator,
      target ? { id: target.staffAccountId, role: target.role, isOwner: target.isOwner } : null,
      manage,
    );
    if (!target) throw new DomainError("NOT_FOUND"); // unreachable: assertCanManage already threw

    let info: AdminActionInfo;
    if ("role" in change) {
      tx.db.update(user).set({ role: change.role }).where(eq(user.staffAccountId, targetId)).run();
      info = { action: "account.role-change", targetId, before: target.role, after: change.role };
      emit(tx, "AccountAccessChanged", [], { staffAccountId: targetId });
    } else if ("status" in change) {
      tx.db.update(user).set({ status: change.status }).where(eq(user.staffAccountId, targetId)).run();
      if (change.status === "locked") {
        revokeSessions(tx, clock, targetId);
        emit(tx, "AccountAccessChanged", [], { staffAccountId: targetId });
        info = { action: "account.lock", targetId };
      } else {
        info = { action: "account.unlock", targetId };
      }
    } else {
      const set: { displayName?: string; email?: string; updatedAt: string } = {
        updatedAt: iso(clock.now()),
      };
      const fields: string[] = [];
      if (change.displayName !== undefined) {
        set.displayName = resolveDisplayName(change.displayName);
        fields.push("displayName");
      }
      if (change.email !== undefined) {
        set.email = resolveEmail(tx, change.email, targetId);
        fields.push("email");
      }
      tx.db.update(user).set(set).where(eq(user.staffAccountId, targetId)).run();
      emit(tx, "AccountAccessChanged", [], { staffAccountId: targetId });
      info = { action: "account.profile-updated", targetId, fields };
    }
    const updated = tx.db.select().from(user).where(eq(user.staffAccountId, targetId)).get();
    if (!updated || !isStaffRole(updated.role)) throw new DomainError("NOT_FOUND");
    return { account: toAccountView({ ...updated, role: updated.role }), info };
  }

  return { listAccounts, createAccount, patchAccount };
}

export type StaffAdmin = ReturnType<typeof createStaffAdmin>;
