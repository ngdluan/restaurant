import {
  type Actor,
  policyAllows as contractPolicyAllows,
  DomainError,
  type HomeScreen,
  type Me,
  type OperationId,
  ROLES,
  type Role,
  STAFF_SESSION_HOURS,
} from "@app/contracts";
import type { AppDatabase, Db, Tx } from "@app/db";
import { staffSession, user } from "@app/db/schema/staff-access";
import { and, eq, isNull } from "drizzle-orm";
import { type Clock, iso } from "../clock.ts";
import { emit } from "../context.ts";
import { newToken, type RandomBytes, secureRandomBytes, sha256, ulid } from "../ids.ts";
import { avatarDisplayUrl } from "./avatar.ts";
import { resolveDisplayName, resolveEmail } from "./email.ts";
import { LoginLimiter } from "./login-limiter.ts";
import { PermissionStore } from "./permissions.ts";
import { revokeSessions } from "./sessions.ts";

export { LoginLimiter } from "./login-limiter.ts";
export { PermissionStore } from "./permissions.ts";

export const SESSION_TTL_MS = STAFF_SESSION_HOURS * 60 * 60 * 1000;

/** BR1.3: home screen per role. */
export const HOME_BY_ROLE: Record<Role, HomeScreen> = {
  Kitchen: "K1",
  Manager: "M1",
  Waiter: "W1",
  SuperAdmin: "A1",
};

export function homeFor(role: Role): HomeScreen {
  return HOME_BY_ROLE[role];
}

/** True for the four staff roles; a `Customer` row is a user but never a staff sign-in. */
export const isStaffRole = (role: string): role is Role => (ROLES as readonly string[]).includes(role);

/** BR1.4 / C10 policyAllows: reads the contract `x-roles` table. */
export function policyAllows(role: Role | "Guest", operationId: OperationId): boolean {
  return contractPolicyAllows(role, operationId);
}

export interface LoginResult {
  token: string;
  expiresAt: string;
  me: Me;
}

export interface StaffAccessDeps {
  database: AppDatabase;
  clock: Clock;
  limiter?: LoginLimiter;
  random?: RandomBytes;
  /** The role x permission matrix; one store is shared with the kitchen block by `createCore`. */
  permissions?: PermissionStore;
}

/** What `prepareChangePassword` leaves for the write step: the new hash and the hash it was checked against. */
export interface PreparedPasswordChange {
  userId: string;
  oldHash: string;
  newHash: string;
}

// Used to keep timing similar when the username does not exist (BR1.1).
let dummyHash: Promise<string> | null = null;
function getDummyHash(): Promise<string> {
  dummyHash ??= Bun.password.hash("dummy-password-for-timing", { algorithm: "argon2id" });
  return dummyHash;
}

const WRONG_CURRENT = { fields: { currentPassword: "The current password is incorrect." } };

export class StaffAccess {
  readonly limiter: LoginLimiter;
  /** Throttle of wrong current passwords on the change-password route (NFR1), keyed by user id. */
  readonly passwordLimiter: LoginLimiter;
  readonly permissions: PermissionStore;
  private readonly random: RandomBytes;

  constructor(private readonly deps: StaffAccessDeps) {
    this.limiter = deps.limiter ?? new LoginLimiter(deps.clock);
    this.passwordLimiter = new LoginLimiter(deps.clock);
    this.permissions = deps.permissions ?? new PermissionStore({ clock: deps.clock });
    this.random = deps.random ?? secureRandomBytes;
  }

  /** The caller's own profile data: identity, home, avatar and the permissions of the role right now (FR5.2). */
  private meOf(db: Db, row: typeof user.$inferSelect & { role: Role }): Me {
    return {
      staffAccountId: row.staffAccountId,
      displayName: row.displayName,
      username: row.username ?? "",
      email: row.email,
      role: row.role,
      home: homeFor(row.role),
      avatarSource: row.avatarUrl ? row.avatarSource : null,
      avatarUrl: avatarDisplayUrl(row.avatarSource, row.avatarUrl),
      permissions: this.permissions.permissionsOf(db, row.role),
    };
  }

  /**
   * BR1.1: every failure (unknown user, wrong password, locked account, rate-limited) is the same
   * WRONG_CREDENTIALS. BR1.2: session of exactly 12 h; only the SHA-256 of the 32-byte token is stored.
   * A user without a password (a customer, a later SSO-only user) can never sign in this way (FR3.4).
   */
  async login(username: string, password: string): Promise<LoginResult> {
    const name = username.trim().toLowerCase();
    if (this.limiter.isLocked(name)) throw new DomainError("WRONG_CREDENTIALS");
    const account = this.deps.database.db.select().from(user).where(eq(user.username, name)).get();
    // Unknown username: still verify against a dummy hash so timing does not reveal it, then fail.
    const hash = account?.passwordHash ?? (await getDummyHash());
    const verified = await Bun.password.verify(password, hash);
    const ok = account !== undefined && account.passwordHash !== null && verified;
    if (!account || !ok || account.status !== "active" || !isStaffRole(account.role)) {
      this.limiter.recordFailure(name);
      throw new DomainError("WRONG_CREDENTIALS");
    }
    this.limiter.recordSuccess(name);
    const token = newToken(32, this.random);
    const now = this.deps.clock.now();
    const expiresAt = iso(new Date(now.getTime() + SESSION_TTL_MS));
    this.deps.database.writeTx(({ db }) => {
      db.insert(staffSession)
        .values({
          staffSessionId: ulid(now.getTime()),
          tokenHash: sha256(token),
          staffAccountId: account.staffAccountId,
          createdAt: iso(now),
          expiresAt,
        })
        .run();
    });
    return {
      token,
      expiresAt,
      me: this.meOf(this.deps.database.db, { ...account, role: account.role }),
    };
  }

  /**
   * C10 authenticate: token → staff Actor. Role and status are re-read on every call (BR1.5).
   * Pass `db` from an open transaction to re-check inside the write transaction (NFR5.1).
   */
  authenticate(token: string | undefined, db: Db = this.deps.database.db): Actor & { kind: "staff" } {
    if (!token) throw new DomainError("UNAUTHENTICATED");
    const row = db
      .select({ session: staffSession, account: user })
      .from(staffSession)
      .innerJoin(user, eq(user.staffAccountId, staffSession.staffAccountId))
      .where(eq(staffSession.tokenHash, sha256(token)))
      .get();
    if (!row || row.session.revokedAt) throw new DomainError("UNAUTHENTICATED");
    if (this.deps.clock.now().getTime() >= new Date(row.session.expiresAt).getTime()) {
      throw new DomainError("SESSION_EXPIRED");
    }
    if (row.account.status !== "active") throw new DomainError("UNAUTHENTICATED");
    // A customer has no staff session: there is no customer sign-in flow yet (FR6.1).
    if (!isStaffRole(row.account.role)) throw new DomainError("UNAUTHENTICATED");
    return {
      kind: "staff",
      id: row.account.staffAccountId,
      role: row.account.role,
      displayName: row.account.displayName,
    };
  }

  /** True while the session behind `token` is still valid (SSE heartbeat re-check, NFR6.9). */
  isSessionValid(token: string): boolean {
    try {
      this.authenticate(token);
      return true;
    } catch {
      return false;
    }
  }

  /** GET /auth/me (FR5.2): read from the database, so a new avatar or permission shows at once. */
  me(actor: Actor & { kind: "staff" }, db: Db = this.deps.database.db): Me {
    const row = db.select().from(user).where(eq(user.staffAccountId, actor.id)).get();
    if (!row || !isStaffRole(row.role)) throw new DomainError("UNAUTHENTICATED");
    return this.meOf(db, { ...row, role: row.role });
  }

  /**
   * PUT /me/profile (FR1.2): the caller edits their own display name and email, inside the write transaction.
   * Only ever touches the caller's own row (NFR1). Returns the fresh `Me` and the changed field names for the log.
   */
  updateOwnProfile(
    tx: Tx,
    actor: Actor,
    input: { displayName: string; email: string },
  ): { me: Me; fields: string[] } {
    if (actor.kind !== "staff") throw new DomainError("FORBIDDEN");
    const row = tx.db.select().from(user).where(eq(user.staffAccountId, actor.id)).get();
    if (!row || !isStaffRole(row.role)) throw new DomainError("UNAUTHENTICATED");
    const displayName = resolveDisplayName(input.displayName);
    const email = resolveEmail(tx, input.email, actor.id);
    const fields: string[] = [];
    if (displayName !== row.displayName) fields.push("displayName");
    if (email !== row.email) fields.push("email");
    if (fields.length > 0) {
      tx.db
        .update(user)
        .set({ displayName, email, updatedAt: iso(this.deps.clock.now()) })
        .where(eq(user.staffAccountId, actor.id))
        .run();
      emit(tx, "AccountAccessChanged", [], { staffAccountId: actor.id });
    }
    return { me: this.me({ ...actor }, tx.db), fields };
  }

  /** Log out: sets revokedAt. */
  logout(token: string): void {
    const now = iso(this.deps.clock.now());
    this.deps.database.writeTx(({ db }) => {
      db.update(staffSession)
        .set({ revokedAt: now })
        .where(and(eq(staffSession.tokenHash, sha256(token)), isNull(staffSession.revokedAt)))
        .run();
    });
  }

  /**
   * FR3.2, NFR1: the slow half of a password change, run BEFORE the write transaction (argon2 cannot run inside
   * it). Five wrong current passwords in a minute lock further attempts (the same limiter as sign-in). Every
   * failure, including an account without a password, is the same message and never says which part was wrong.
   */
  async prepareChangePassword(
    actor: Actor,
    currentPassword: string,
    newPassword: string,
  ): Promise<PreparedPasswordChange> {
    if (actor.kind !== "staff") throw new DomainError("FORBIDDEN");
    const key = `pwd:${actor.id}`;
    if (this.passwordLimiter.isLocked(key)) throw new DomainError("RATE_LIMITED", { retryAfterSeconds: 60 });
    const row = this.deps.database.db.select().from(user).where(eq(user.staffAccountId, actor.id)).get();
    const hash = row?.passwordHash ?? (await getDummyHash());
    const verified = await Bun.password.verify(currentPassword, hash);
    if (!row || row.passwordHash === null || !verified) {
      this.passwordLimiter.recordFailure(key);
      throw new DomainError("VALIDATION_FAILED", WRONG_CURRENT);
    }
    this.passwordLimiter.recordSuccess(key);
    const newHash = await Bun.password.hash(newPassword, { algorithm: "argon2id" });
    return { userId: row.staffAccountId, oldHash: row.passwordHash, newHash };
  }

  /**
   * FR3.3: inside the write transaction: store the new hash and revoke every other session of the user; the session
   * of `currentToken` stays. The stored hash is compared with the one `prepareChangePassword` checked, so a change
   * made in between (an administrator reset) is refused instead of silently overwritten.
   */
  applyChangePassword(
    tx: Tx,
    actor: Actor,
    prepared: PreparedPasswordChange,
    currentToken: string | undefined,
  ): void {
    if (actor.kind !== "staff" || actor.id !== prepared.userId) throw new DomainError("FORBIDDEN");
    const row = tx.db.select().from(user).where(eq(user.staffAccountId, actor.id)).get();
    if (!row || row.passwordHash !== prepared.oldHash)
      throw new DomainError("VALIDATION_FAILED", WRONG_CURRENT);
    tx.db
      .update(user)
      .set({ passwordHash: prepared.newHash, updatedAt: iso(this.deps.clock.now()) })
      .where(eq(user.staffAccountId, actor.id))
      .run();
    revokeSessions(tx, this.deps.clock, actor.id, currentToken ? sha256(currentToken) : undefined);
    emit(tx, "AccountAccessChanged", [], { staffAccountId: actor.id });
  }
}
