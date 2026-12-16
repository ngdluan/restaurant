import {
  type Actor,
  CHANNEL_ROLES,
  type Channel,
  channelKind,
  DomainError,
  JOIN_CODE_TTL_MS,
  type JoinInfo,
  type Session,
  sessionChannel,
} from "@app/contracts";
import type { Db, Tx } from "@app/db";
import { guestDevice, joinCode, tableSession } from "@app/db/schema/table-sessions";
import { and, asc, eq, isNull } from "drizzle-orm";
import type { Clock } from "../clock.ts";
import { emit } from "../context.ts";
import * as floorPlan from "../floor-plan/index.ts";
import {
  newShortCode,
  newToken,
  normalizeShortCode,
  type RandomBytes,
  SHORT_CODE_MAX_INPUT,
  secureRandomBytes,
  sha256,
  ulid,
} from "../ids.ts";
import { deviceLabels } from "../labels.ts";
import { getShop } from "../shop-profile/index.ts";

export type DeviceActor = Extract<Actor, { kind: "device" }>;

type SessionRow = typeof tableSession.$inferSelect;

export function toSession(row: SessionRow): Session {
  return {
    sessionId: row.sessionId,
    tableId: row.tableId,
    label: row.label,
    status: row.status,
    openedAt: row.openedAt,
  };
}

/** BR3.2: A, B, …, Z, AA, AB, … */
export function letterFor(index: number): string {
  let n = index + 1;
  let out = "";
  while (n > 0) {
    const rem = (n - 1) % 26;
    out = String.fromCharCode(65 + rem) + out;
    n = Math.floor((n - 1) / 26);
  }
  return out;
}

export function smallestFreeLetter(used: Set<string>): string {
  for (let i = 0; ; i++) {
    const letter = letterFor(i);
    if (!used.has(letter)) return letter;
  }
}

export interface IssuedJoinCode {
  code: string;
  /** Six easy-to-type characters for the same one-time code. */
  shortCode: string;
  expiresAt: string;
}

export interface JoinOutcome {
  sessionId: string;
  label: string;
  guestDeviceId: string;
  /** New raw device token (cookie); null when the device was already in this session. */
  deviceToken: string | null;
  /** BR20.7: this device's "Guest N" label in the session. */
  deviceLabel: string;
}

/** BR19.8: a lost join response may be answered with a fresh cookie only this long after the join. */
export const JOIN_REPLAY_WINDOW_MS = 60_000;

/** Hooks for cart creation without importing SharedCart (avoids a block cycle). */
export interface TableSessionsHooks {
  onSessionOpened?: (tx: Tx, sessionId: string) => void;
  /** Called inside the closing tx, before the status changes (BR22.6: close pending cancel requests). */
  onSessionClosing?: (tx: Tx, sessionId: string) => void;
}

export class TableSessions {
  private readonly random: RandomBytes;
  hooks: TableSessionsHooks = {};

  constructor(private readonly deps: { clock: Clock; random?: RandomBytes }) {
    this.random = deps.random ?? secureRandomBytes;
  }

  private now(): Date {
    return this.deps.clock.now();
  }

  // ---------- reads ----------

  getSession(db: Db, sessionId: string): SessionRow {
    const row = db.select().from(tableSession).where(eq(tableSession.sessionId, sessionId)).get();
    if (!row) throw new DomainError("NOT_FOUND");
    return row;
  }

  /** C10 assertSessionOpen: read inside the write tx (NFR5.1). */
  assertSessionOpen(db: Db, sessionId: string): SessionRow {
    const row = this.getSession(db, sessionId);
    if (row.status !== "open") throw new DomainError("SESSION_CLOSED");
    return row;
  }

  listOpenSessions(db: Db): SessionRow[] {
    return db
      .select()
      .from(tableSession)
      .where(eq(tableSession.status, "open"))
      .orderBy(asc(tableSession.openedAt))
      .all();
  }

  /**
   * Guest device authentication (BR3.5, BR3.6). Throws UNAUTHENTICATED for unknown/left devices and
   * SESSION_CLOSED when the device's session is closed. Inside a write tx it also updates lastSeenAt.
   */
  authenticateDevice(token: string | undefined, db: Db, inTx = false): DeviceActor {
    if (!token) throw new DomainError("UNAUTHENTICATED");
    const device = db
      .select()
      .from(guestDevice)
      .where(eq(guestDevice.deviceTokenHash, sha256(token)))
      .get();
    if (!device || device.leftAt) throw new DomainError("UNAUTHENTICATED");
    const session = this.getSession(db, device.sessionId);
    if (session.status !== "open") throw new DomainError("SESSION_CLOSED");
    if (inTx) {
      db.update(guestDevice)
        .set({ lastSeenAt: this.now().toISOString() })
        .where(eq(guestDevice.guestDeviceId, device.guestDeviceId))
        .run();
    }
    return { kind: "device", id: device.guestDeviceId, role: "Guest", sessionId: device.sessionId };
  }

  /** Device's current (not left) membership, without throwing; used by the join page. */
  findDevice(
    db: Db,
    token: string | undefined,
  ): { device: typeof guestDevice.$inferSelect; session: SessionRow } | null {
    if (!token) return null;
    const device = db
      .select()
      .from(guestDevice)
      .where(eq(guestDevice.deviceTokenHash, sha256(token)))
      .get();
    if (!device || device.leftAt) return null;
    return { device, session: this.getSession(db, device.sessionId) };
  }

  /** C10 canSubscribe (BR7.2). */
  canSubscribe(actor: Actor, channel: Channel): boolean {
    const kind = channelKind(channel);
    if (kind === "session" && actor.kind === "device")
      return actor.sessionId === channel.slice("session:".length);
    // Same table as the heartbeat re-check (BR11.5).
    return actor.kind === "staff" && CHANNEL_ROLES[kind].includes(actor.role);
  }

  // ---------- writes ----------

  /** BR3.1, BR3.2, UC3: open a session with the smallest free letter, cart and first QR code. */
  openSession(tx: Tx, actor: Actor, tableId: string): { session: Session; joinCode: IssuedJoinCode } {
    if (actor.kind !== "staff" || !["Manager", "SuperAdmin"].includes(actor.role))
      throw new DomainError("FORBIDDEN");
    const table = floorPlan.getTable(tx.db, tableId);
    if (table.archived) throw new DomainError("NOT_FOUND");
    const used = new Set(
      tx.db
        .select({ label: tableSession.label })
        .from(tableSession)
        .where(and(eq(tableSession.tableId, tableId), eq(tableSession.status, "open")))
        .all()
        // The letter after the last "-": the table may have been renamed since an open session got its label (U2).
        .map((r) => r.label.slice(r.label.lastIndexOf("-") + 1)),
    );
    const now = this.now();
    const sessionId = ulid(now.getTime());
    const label = `${table.name}-${smallestFreeLetter(used)}`;
    tx.db
      .insert(tableSession)
      .values({
        sessionId,
        tableId,
        tableNameSnapshot: table.name,
        label,
        openedAt: now.toISOString(),
        openedBy: actor.id,
      })
      .run();
    floorPlan.registerSessionOpened(tx, tableId);
    this.hooks.onSessionOpened?.(tx, sessionId);
    const code = this.issueJoinCode(tx, actor, sessionId);
    emit(tx, "session.opened", ["staff"], { sessionId, tableId, label });
    return { session: toSession(this.getSession(tx.db, sessionId)), joinCode: code };
  }

  /** BR3.3: ≥128-bit code, only its hash stored, 15-minute expiry. Old unused codes stay valid (UC3.4). */
  createJoinCode(tx: Tx, actor: Actor, sessionId: string): IssuedJoinCode {
    this.assertSessionOpen(tx.db, sessionId);
    if (actor.kind === "device" && actor.sessionId !== sessionId) throw new DomainError("FORBIDDEN");
    return this.issueJoinCode(tx, actor, sessionId);
  }

  private issueJoinCode(tx: Tx, actor: Actor, sessionId: string): IssuedJoinCode {
    const now = this.now();
    const code = newToken(16, this.random);
    let shortCode = newShortCode(this.random);
    // The unique index is the last word; checking first keeps a collision (rare) from failing the request.
    for (let tries = 0; tries < 10 && this.shortCodeTaken(tx.db, shortCode); tries += 1)
      shortCode = newShortCode(this.random);
    const expiresAt = new Date(now.getTime() + JOIN_CODE_TTL_MS).toISOString();
    tx.db
      .insert(joinCode)
      .values({
        joinCodeId: ulid(now.getTime()),
        sessionId,
        tokenHash: sha256(code),
        shortCode,
        createdByKind: actor.kind === "device" ? "device" : "staff",
        createdById: actor.id,
        createdAt: now.toISOString(),
        expiresAt,
      })
      .run();
    return { code, shortCode, expiresAt };
  }

  private shortCodeTaken(db: Db, shortCode: string): boolean {
    return Boolean(
      db.select({ id: joinCode.joinCodeId }).from(joinCode).where(eq(joinCode.shortCode, shortCode)).get(),
    );
  }

  /** The link code, or the short code a person typed (short input), finds the same row. */
  private findCode(db: Db, code: string) {
    const where =
      code.length <= SHORT_CODE_MAX_INPUT
        ? eq(joinCode.shortCode, normalizeShortCode(code))
        : eq(joinCode.tokenHash, sha256(code));
    return db.select().from(joinCode).where(where).get();
  }

  /** GET /join/{code}: never consumes the code (BR3.4). */
  getJoinInfo(db: Db, code: string, deviceToken: string | undefined): JoinInfo {
    const row = this.findCode(db, code);
    if (!row) throw new DomainError("NOT_FOUND");
    const session = this.getSession(db, row.sessionId);
    const now = this.now().getTime();
    const codeState: JoinInfo["codeState"] =
      row.invalidatedAt || session.status !== "open"
        ? "invalidated"
        : row.usedAt
          ? "used"
          : now >= new Date(row.expiresAt).getTime()
            ? "expired"
            : "valid";
    const current = this.findDevice(db, deviceToken);
    const inOtherOpen =
      current && current.session.status === "open" && current.session.sessionId !== session.sessionId;
    return {
      shopName: getShop(db).name,
      sessionId: session.sessionId,
      label: session.label,
      codeState,
      currentSessionLabel: inOtherOpen ? current.session.label : null,
      alreadyInSession: Boolean(
        current && current.session.sessionId === session.sessionId && current.session.status === "open",
      ),
      ...(current && current.session.sessionId === session.sessionId && current.session.status === "open"
        ? { deviceLabel: this.labelOf(db, session.sessionId, current.device.guestDeviceId) }
        : {}),
    };
  }

  /** BR20.7: "Guest N", N = position of the device in the session by (joinedAt, guestDeviceId). */
  labelOf(db: Db, sessionId: string, guestDeviceId: string): string {
    return deviceLabels(db, sessionId).get(guestDeviceId) ?? "Guest";
  }

  /**
   * POST /join/{code} (BR3.3, BR3.4, BR3.7). Session closed → SESSION_CLOSED first.
   * Conditional use (usedAt IS NULL): exactly one device wins.
   */
  join(tx: Tx, code: string, deviceToken: string | undefined, leaveCurrent: boolean): JoinOutcome {
    const row = this.findCode(tx.db, code);
    if (!row) throw new DomainError("NOT_FOUND");
    const session = this.getSession(tx.db, row.sessionId);
    if (session.status !== "open") throw new DomainError("SESSION_CLOSED");
    const current = this.findDevice(tx.db, deviceToken);
    // Already a member of this open session: go straight in, code untouched.
    if (current && current.session.sessionId === session.sessionId) {
      return {
        sessionId: session.sessionId,
        label: session.label,
        guestDeviceId: current.device.guestDeviceId,
        deviceToken: null,
        deviceLabel: this.labelOf(tx.db, session.sessionId, current.device.guestDeviceId),
      };
    }
    if (row.invalidatedAt) throw new DomainError("JOIN_CODE_EXPIRED");
    if (row.usedAt) throw new DomainError("JOIN_CODE_USED");
    const now = this.now();
    if (now.getTime() >= new Date(row.expiresAt).getTime()) throw new DomainError("JOIN_CODE_EXPIRED");
    if (current && current.session.status === "open" && !leaveCurrent) {
      throw new DomainError("SESSION_SWITCH_REQUIRED", { currentSessionLabel: current.session.label });
    }
    const guestDeviceId = ulid(now.getTime());
    const token = newToken(32, this.random);
    tx.db
      .insert(guestDevice)
      .values({
        guestDeviceId,
        sessionId: session.sessionId,
        deviceTokenHash: sha256(token),
        joinedAt: now.toISOString(),
        lastSeenAt: now.toISOString(),
      })
      .run();
    tx.db
      .update(joinCode)
      .set({ usedAt: now.toISOString(), usedByDeviceId: guestDeviceId })
      .where(and(eq(joinCode.joinCodeId, row.joinCodeId), isNull(joinCode.usedAt)))
      .run();
    const after = tx.db.select().from(joinCode).where(eq(joinCode.joinCodeId, row.joinCodeId)).get();
    if (after?.usedByDeviceId !== guestDeviceId) throw new DomainError("JOIN_CODE_USED");
    if (current && current.session.status === "open") {
      tx.db
        .update(guestDevice)
        .set({ leftAt: now.toISOString() })
        .where(eq(guestDevice.guestDeviceId, current.device.guestDeviceId))
        .run();
    }
    return {
      sessionId: session.sessionId,
      label: session.label,
      guestDeviceId,
      deviceToken: token,
      deviceLabel: this.labelOf(tx.db, session.sessionId, guestDeviceId),
    };
  }

  /**
   * Replay of a successful join with the same Idempotency-Key (BR19.8, R-10). The device that holds the matching
   * cookie gets its stored answer back and its token is NOT rotated. Without a matching cookie a new token is issued
   * only if all three hold: the device never called the API since joining, it joined at most 60 s ago, and the
   * request carries no cookie of another session; otherwise JOIN_CODE_USED (the loser of a race never gets the
   * winner's token). `reissued` tells the caller to write a security log line (the token is never logged).
   */
  replayJoin(
    tx: Tx,
    guestDeviceId: string,
    deviceToken: string | undefined,
  ): { token: string | null; sessionId: string; label: string; deviceLabel: string; reissued: boolean } {
    const device = tx.db.select().from(guestDevice).where(eq(guestDevice.guestDeviceId, guestDeviceId)).get();
    if (!device) throw new DomainError("NOT_FOUND");
    const session = this.assertSessionOpen(tx.db, device.sessionId);
    if (device.leftAt) throw new DomainError("JOIN_CODE_USED");
    const deviceLabel = this.labelOf(tx.db, session.sessionId, guestDeviceId);
    const base = { sessionId: session.sessionId, label: session.label, deviceLabel };
    if (deviceToken && sha256(deviceToken) === device.deviceTokenHash)
      return { ...base, token: null, reissued: false };
    const carried = this.findDevice(tx.db, deviceToken);
    const foreignCookie = carried !== null && carried.device.guestDeviceId !== guestDeviceId;
    const fresh = this.now().getTime() - new Date(device.joinedAt).getTime() <= JOIN_REPLAY_WINDOW_MS;
    if (foreignCookie || !fresh || device.lastSeenAt !== device.joinedAt)
      throw new DomainError("JOIN_CODE_USED");
    const token = newToken(32, this.random);
    tx.db
      .update(guestDevice)
      .set({ deviceTokenHash: sha256(token) })
      .where(eq(guestDevice.guestDeviceId, guestDeviceId))
      .run();
    return { ...base, token, reissued: true };
  }

  /** C10 closeSession (BR8.4): close, invalidate unused codes, decrement the table counter, emit session.closed. */
  closeSession(tx: Tx, _actor: Actor, sessionId: string): void {
    const session = this.assertSessionOpen(tx.db, sessionId);
    this.hooks.onSessionClosing?.(tx, sessionId);
    const now = this.now().toISOString();
    tx.db
      .update(tableSession)
      .set({ status: "closed", closedAt: now })
      .where(eq(tableSession.sessionId, sessionId))
      .run();
    tx.db
      .update(joinCode)
      .set({ invalidatedAt: now })
      .where(and(eq(joinCode.sessionId, sessionId), isNull(joinCode.usedAt), isNull(joinCode.invalidatedAt)))
      .run();
    floorPlan.registerSessionClosed(tx, session.tableId);
    emit(tx, "session.closed", [sessionChannel(sessionId), "staff", "kitchen"], {
      sessionId,
      reason: "checkout",
    });
  }
}
