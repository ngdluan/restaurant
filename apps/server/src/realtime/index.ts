import {
  type Actor,
  type Channel,
  DomainError,
  type DomainEvent,
  type Envelope,
  PING_EVENT,
  PING_INTERVAL_MS,
  parseChannel,
  type Role,
  type Snapshot,
} from "@app/contracts";
import type { Clock, Core } from "@app/core";
import { newToken, sha256 } from "@app/core/ids";
import type { AppDatabase } from "@app/db";
import { staffAccount, staffSession } from "@app/db/schema/staff-access";
import { eq, inArray } from "drizzle-orm";
import type { Logger } from "../api/logger.ts";

/** Starts a repeating timer and returns its stop function. Tests pass a manual scheduler (fake clock). */
export type Scheduler = (fn: () => void, everyMs: number) => () => void;

export const intervalScheduler: Scheduler = (fn, everyMs) => {
  const timer = setInterval(fn, everyMs);
  timer.unref?.();
  return () => clearInterval(timer);
};

interface Subscriber {
  id: number;
  actor: Actor;
  channels: Channel[];
  /** SHA-256 of the staff cookie token (the stored form), kept to re-check the StaffSession (NFR6.9, NFR5.2). */
  tokenHash: string | undefined;
  send(chunk: string): boolean;
  close(): void;
}

export interface RealtimeDeps {
  database: AppDatabase;
  clock: Clock;
  logger: Logger;
  core: Pick<Core, "views" | "tableSessions">;
  scheduler?: Scheduler;
  /** Fixed epoch for tests; a fresh random one is generated on every process start otherwise (NFR3.2). */
  epoch?: string;
}

/** Why a staff stream was closed by an access re-check (NFR14.10). */
type AccessCloseReason = "locked" | "role-changed" | "session-ended";

interface AccessRow {
  tokenHash: string;
  expiresAt: string;
  revokedAt: string | null;
  accountId: string;
  status: "active" | "locked";
  role: Role | "Customer";
  displayName: string;
}

const MAX_CHANNELS = 8;
const encoder = new TextEncoder();

/**
 * Realtime bus + SSE (BR7.1-BR7.3). The bus publishes AFTER the outermost commit (the database calls
 * `publish` from `writeTx` once the transaction has committed; a rollback never reaches it).
 * `seq` is per channel and restarts at 0 on every start; `epoch` is new on every start.
 */
export class Realtime {
  readonly epoch: string;
  private readonly seqs = new Map<Channel, number>();
  private readonly byChannel = new Map<Channel, Set<Subscriber>>();
  private readonly all = new Set<Subscriber>();
  private nextId = 1;
  private stopTimer: (() => void) | null = null;
  private readonly startedAt: number;

  constructor(private readonly deps: RealtimeDeps) {
    this.epoch = deps.epoch ?? newToken(9);
    this.startedAt = deps.clock.now().getTime();
  }

  /** Start the 15 s heartbeat. */
  start(): void {
    if (this.stopTimer) return;
    this.stopTimer = (this.deps.scheduler ?? intervalScheduler)(() => this.heartbeat(), PING_INTERVAL_MS);
  }

  stop(): void {
    this.stopTimer?.();
    this.stopTimer = null;
    for (const sub of [...this.all]) this.drop(sub, "shutdown");
  }

  get connections(): number {
    return this.all.size;
  }

  get uptimeSeconds(): number {
    return Math.max(0, Math.floor((this.deps.clock.now().getTime() - this.startedAt) / 1000));
  }

  seqOf(channel: Channel): number {
    return this.seqs.get(channel) ?? 0;
  }

  /** Fan events out to the channels' subscribers. Never throws: a broken stream must not fail a commit. */
  publish(events: DomainEvent[]): void {
    const at = this.deps.clock.now().toISOString();
    for (const event of events) {
      if (event.type === "AccountAccessChanged") {
        // Internal event (names no channel): re-check that account's open streams right after the commit.
        this.recheckAccount((event.data as { staffAccountId: string }).staffAccountId);
        continue;
      }
      for (const channel of event.channels) {
        const seq = this.seqOf(channel) + 1;
        this.seqs.set(channel, seq);
        const envelope: Envelope = {
          epoch: this.epoch,
          seq,
          channel,
          type: event.type,
          at,
          data: event.data,
        };
        const chunk = `id: ${seq}\nevent: ${event.type}\ndata: ${JSON.stringify(envelope)}\n\n`;
        for (const sub of [...(this.byChannel.get(channel) ?? [])]) {
          if (!sub.send(chunk)) this.drop(sub, "write-failed");
        }
      }
      if (event.type === "session.closed") {
        const sessionId = (event.data as { sessionId: string }).sessionId;
        // BR8.5 / NFR6.9: guest streams of a closed session are closed after the closing event is sent.
        let listeners = 0;
        for (const sub of [...this.all]) {
          if (sub.actor.kind === "device" && sub.actor.sessionId === sessionId) {
            this.drop(sub, "session-closed");
            listeners += 1;
          }
        }
        // NFR14.37: ids and a number only, no customer data.
        const reason = (event.data as { reason?: string }).reason ?? "checkout";
        this.deps.logger.info("session.closed", { sessionId, reason, listeners });
      }
    }
  }

  /**
   * Heartbeat: ONE query for every open staff connection (join staff_session with staff_account by token hash),
   * closing each stream whose session ended, whose account is locked or whose role no longer opens its channels
   * (BR11.5, NFR5.2); then the named `ping` event (EventSource ignores comments).
   */
  heartbeat(): void {
    const chunk = `event: ${PING_EVENT}\ndata: {}\n\n`;
    const staffSubs = [...this.all].filter((s) => s.actor.kind === "staff");
    const access = this.lookupAccess(staffSubs.map((s) => s.tokenHash));
    for (const sub of staffSubs) {
      const reason = this.revokeReason(sub, sub.tokenHash ? access.get(sub.tokenHash) : undefined);
      if (reason) this.closeForAccess(sub, reason);
    }
    for (const sub of [...this.all]) {
      if (!sub.send(chunk)) this.drop(sub, "write-failed");
    }
  }

  /** `AccountAccessChanged`: re-read that account and its sessions, close streams that are no longer allowed. */
  private recheckAccount(staffAccountId: string): void {
    const subs = [...this.all].filter((s) => s.actor.kind === "staff" && s.actor.id === staffAccountId);
    if (subs.length === 0) return;
    const access = this.lookupAccess(subs.map((s) => s.tokenHash));
    for (const sub of subs) {
      const reason = this.revokeReason(sub, sub.tokenHash ? access.get(sub.tokenHash) : undefined);
      if (reason) this.closeForAccess(sub, reason);
    }
  }

  private lookupAccess(hashes: (string | undefined)[]): Map<string, AccessRow> {
    const wanted = [...new Set(hashes.filter((h): h is string => h !== undefined))];
    if (wanted.length === 0) return new Map();
    const rows = this.deps.database.db
      .select({
        tokenHash: staffSession.tokenHash,
        expiresAt: staffSession.expiresAt,
        revokedAt: staffSession.revokedAt,
        accountId: staffAccount.staffAccountId,
        status: staffAccount.status,
        role: staffAccount.role,
        displayName: staffAccount.displayName,
      })
      .from(staffSession)
      .innerJoin(staffAccount, eq(staffAccount.staffAccountId, staffSession.staffAccountId))
      .where(inArray(staffSession.tokenHash, wanted))
      .all();
    return new Map(rows.map((r) => [r.tokenHash, r]));
  }

  private revokeReason(sub: Subscriber, row: AccessRow | undefined): AccessCloseReason | null {
    if (sub.actor.kind !== "staff") return null;
    if (!row) return "session-ended";
    if (row.status !== "active") return "locked";
    if (row.revokedAt || this.deps.clock.now().getTime() >= new Date(row.expiresAt).getTime())
      return "session-ended";
    // A customer row has no staff channels at all.
    if (row.role === "Customer") return "role-changed";
    // The role is read fresh: the channels must still be open to it (same table as when they were opened).
    const fresh: Actor = { kind: "staff", id: row.accountId, role: row.role, displayName: row.displayName };
    if (!sub.channels.every((c) => this.deps.core.tableSessions.canSubscribe(fresh, c)))
      return "role-changed";
    return null;
  }

  private closeForAccess(sub: Subscriber, reason: AccessCloseReason): void {
    this.deps.logger.info("realtime.channel-closed", {
      reason,
      channel: sub.channels.join(","),
      actorId: sub.actor.id,
    });
    this.drop(sub, reason);
  }

  /** Parse the `channels` query value and authorise every channel (BR7.2); first failure rejects all. */
  authoriseChannels(actor: Actor, raw: string | null): Channel[] {
    const names = (raw ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
    if (names.length === 0 || names.length > MAX_CHANNELS) {
      throw new DomainError("VALIDATION_FAILED", { fields: { channels: `Give 1-${MAX_CHANNELS} channels` } });
    }
    const channels: Channel[] = [];
    for (const name of names) {
      const channel = parseChannel(name);
      if (!channel) throw new DomainError("VALIDATION_FAILED", { fields: { channels: "Unknown channel" } });
      if (!this.deps.core.tableSessions.canSubscribe(actor, channel)) throw new DomainError("FORBIDDEN");
      if (!channels.includes(channel)) channels.push(channel);
    }
    return channels;
  }

  /** GET /realtime/snapshot: every channel's state and seq read in one synchronous read transaction (BR7.3). */
  snapshot(channels: Channel[]): Snapshot {
    const result = this.deps.database.readTx((db) => {
      const out: Snapshot["channels"] = {};
      for (const channel of channels) {
        out[channel] = { seq: this.seqOf(channel), state: this.deps.core.views.channelState(db, channel) };
      }
      return out;
    });
    this.deps.logger.info("sse.snapshot", { channel: channels.join(","), connections: this.connections });
    return { epoch: this.epoch, channels: result };
  }

  /** GET /realtime/stream: the caller has already authenticated and authorised the channels. */
  openStream(
    actor: Actor,
    channels: Channel[],
    staffToken: string | undefined,
    signal?: AbortSignal,
  ): Response {
    let sub: Subscriber | undefined;
    const stream = new ReadableStream<Uint8Array>({
      start: (controller) => {
        const created: Subscriber = {
          id: this.nextId++,
          actor,
          channels,
          tokenHash: actor.kind === "staff" && staffToken ? sha256(staffToken) : undefined,
          send: (chunk) => {
            try {
              controller.enqueue(encoder.encode(chunk));
              return true;
            } catch {
              return false;
            }
          },
          close: () => {
            try {
              controller.close();
            } catch {
              // already closed by the client
            }
          },
        };
        sub = created;
        this.add(created);
        controller.enqueue(encoder.encode(": open\n\n"));
      },
      cancel: () => {
        if (sub) this.drop(sub, "client-closed");
      },
    });
    signal?.addEventListener("abort", () => {
      if (sub) this.drop(sub, "client-closed");
    });
    return new Response(stream, {
      status: 200,
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-store, no-transform",
        Connection: "keep-alive",
        "X-Accel-Buffering": "no",
      },
    });
  }

  private add(sub: Subscriber): void {
    this.all.add(sub);
    for (const channel of sub.channels) {
      const set = this.byChannel.get(channel) ?? new Set<Subscriber>();
      set.add(sub);
      this.byChannel.set(channel, set);
    }
    this.deps.logger.info("sse.open", { channel: sub.channels.join(","), connections: this.all.size });
  }

  private drop(sub: Subscriber, reason: string): void {
    if (!this.all.delete(sub)) return;
    for (const channel of sub.channels) {
      const set = this.byChannel.get(channel);
      set?.delete(sub);
      if (set && set.size === 0) this.byChannel.delete(channel);
    }
    sub.close();
    this.deps.logger.info("sse.close", {
      channel: sub.channels.join(","),
      reason,
      connections: this.all.size,
    });
  }
}
