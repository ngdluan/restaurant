import {
  type Actor,
  policyAllows as contractPolicyAllows,
  DomainError,
  type HomeScreen,
  type Me,
  type OperationId,
  type Role,
  STAFF_SESSION_HOURS,
} from "@app/contracts";
import type { AppDatabase, Db } from "@app/db";
import { staffAccount, staffSession } from "@app/db/schema/staff-access";
import { and, eq, isNull } from "drizzle-orm";
import { type Clock, iso } from "../clock.ts";
import { newToken, type RandomBytes, secureRandomBytes, sha256, ulid } from "../ids.ts";
import { LoginLimiter } from "./login-limiter.ts";

export { LoginLimiter } from "./login-limiter.ts";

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
}

// Used to keep timing similar when the username does not exist (BR1.1).
let dummyHash: Promise<string> | null = null;
function getDummyHash(): Promise<string> {
  dummyHash ??= Bun.password.hash("dummy-password-for-timing", { algorithm: "argon2id" });
  return dummyHash;
}

export class StaffAccess {
  readonly limiter: LoginLimiter;
  private readonly random: RandomBytes;

  constructor(private readonly deps: StaffAccessDeps) {
    this.limiter = deps.limiter ?? new LoginLimiter(deps.clock);
    this.random = deps.random ?? secureRandomBytes;
  }

  /**
   * BR1.1: every failure (unknown user, wrong password, locked account, rate-limited) is the same
   * WRONG_CREDENTIALS. BR1.2: session of exactly 12 h; only the SHA-256 of the 32-byte token is stored.
   */
  async login(username: string, password: string): Promise<LoginResult> {
    const name = username.trim().toLowerCase();
    if (this.limiter.isLocked(name)) throw new DomainError("WRONG_CREDENTIALS");
    const account = this.deps.database.db
      .select()
      .from(staffAccount)
      .where(eq(staffAccount.username, name))
      .get();
    // Unknown username: still verify against a dummy hash so timing does not reveal it, then fail.
    const hash = account?.passwordHash ?? (await getDummyHash());
    const verified = await Bun.password.verify(password, hash);
    const ok = account !== undefined && verified;
    if (!account || !ok || account.status !== "active") {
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
      me: {
        staffAccountId: account.staffAccountId,
        displayName: account.displayName,
        role: account.role,
        home: homeFor(account.role),
      },
    };
  }

  /**
   * C10 authenticate: token → staff Actor. Role and status are re-read on every call (BR1.5).
   * Pass `db` from an open transaction to re-check inside the write transaction (NFR5.1).
   */
  authenticate(token: string | undefined, db: Db = this.deps.database.db): Actor & { kind: "staff" } {
    if (!token) throw new DomainError("UNAUTHENTICATED");
    const row = db
      .select({ session: staffSession, account: staffAccount })
      .from(staffSession)
      .innerJoin(staffAccount, eq(staffAccount.staffAccountId, staffSession.staffAccountId))
      .where(eq(staffSession.tokenHash, sha256(token)))
      .get();
    if (!row || row.session.revokedAt) throw new DomainError("UNAUTHENTICATED");
    if (this.deps.clock.now().getTime() >= new Date(row.session.expiresAt).getTime()) {
      throw new DomainError("SESSION_EXPIRED");
    }
    if (row.account.status !== "active") throw new DomainError("UNAUTHENTICATED");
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

  me(actor: Actor & { kind: "staff" }): Me {
    return {
      staffAccountId: actor.id,
      displayName: actor.displayName,
      role: actor.role,
      home: homeFor(actor.role),
    };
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
}
