// Realtime client: owns the whole reconnect policy (performance-design.md). Browser APIs are injected so the
// policy can be tested with fakes. The browser's own EventSource auto-reconnect is switched off by close().
import { CLIENT_HEARTBEAT_TIMEOUT_MS, type Envelope, PING_EVENT, type Snapshot } from "@app/contracts";
import { applyEvent, applySnapshot, EMPTY_MODEL, type RealtimeModel } from "./merge.ts";

/** Wait before reconnect attempt n (0-based): 1, 2, 4, 8, then 10 seconds (Q2 A). */
export const BACKOFF_MS = [1000, 2000, 4000, 8000, 10000] as const;
export function backoffMs(attempt: number): number {
  return BACKOFF_MS[Math.min(Math.max(attempt, 0), BACKOFF_MS.length - 1)] ?? 10000;
}

/** 401/403 (signed out / not allowed) and 409 SESSION_CLOSED mean: stop, do not retry. */
export function shouldStopReconnecting(status: number): boolean {
  return status === 401 || status === 403 || status === 409;
}

export type RealtimeStatus = "connecting" | "live" | "reconnecting" | "stopped";
export type StopReason = "unauthenticated" | "forbidden" | "session-closed";

export interface EventSourceLike {
  onopen: (() => void) | null;
  onerror: (() => void) | null;
  addEventListener(type: string, listener: (event: { data: string }) => void): void;
  close(): void;
}

export interface SnapshotResult {
  status: number;
  snapshot?: Snapshot;
}

export interface ClientDeps {
  channels: string[];
  createEventSource: (channels: string[]) => EventSourceLike;
  /** GET /api/realtime/snapshot for the same channels. A network failure resolves with status 0. */
  fetchSnapshot: (channels: string[]) => Promise<SnapshotResult>;
  setTimer: (fn: () => void, ms: number) => unknown;
  clearTimer: (handle: unknown) => void;
  onModel: (model: RealtimeModel) => void;
  onStatus: (status: RealtimeStatus, stopReason?: StopReason) => void;
  heartbeatTimeoutMs?: number;
}

const EVENT_TYPES = [
  "session.opened",
  "session.closed",
  "cart.changed",
  "order.placed",
  "item.changed",
  "cancel.requested",
  "cancel.decided",
  "dish.availability_changed",
  "kitchen.access_changed",
] as const;

function stopReasonFor(status: number): StopReason {
  return status === 409 ? "session-closed" : status === 403 ? "forbidden" : "unauthenticated";
}

export class RealtimeClient {
  private model: RealtimeModel = EMPTY_MODEL;
  private status: RealtimeStatus = "connecting";
  private source: EventSourceLike | null = null;
  private retryTimer: unknown = null;
  private heartbeatTimer: unknown = null;
  private attempt = 0;
  private buffer: Envelope[] = [];
  private ready = false;
  private stopped = false;
  private generation = 0;

  constructor(private readonly deps: ClientDeps) {}

  getStatus(): RealtimeStatus {
    return this.status;
  }

  getModel(): RealtimeModel {
    return this.model;
  }

  start(): void {
    this.stopped = false;
    this.connect();
  }

  stop(reason?: StopReason): void {
    this.stopped = true;
    this.teardown();
    this.setStatus("stopped", reason);
  }

  /** Browser `online` event: reconnect now instead of waiting for the backoff. */
  notifyOnline(): void {
    this.reconnectNow();
  }

  /** `visibilitychange`: when the page becomes visible again after a drop, reconnect now. */
  notifyVisible(visible: boolean): void {
    if (visible) this.reconnectNow();
  }

  private reconnectNow(): void {
    if (this.stopped || this.status !== "reconnecting") return;
    if (this.retryTimer !== null) this.deps.clearTimer(this.retryTimer);
    this.retryTimer = null;
    this.connect();
  }

  private setStatus(status: RealtimeStatus, reason?: StopReason): void {
    this.status = status;
    this.deps.onStatus(status, reason);
  }

  private teardown(): void {
    this.generation++;
    if (this.retryTimer !== null) this.deps.clearTimer(this.retryTimer);
    if (this.heartbeatTimer !== null) this.deps.clearTimer(this.heartbeatTimer);
    this.retryTimer = null;
    this.heartbeatTimer = null;
    this.source?.close(); // also disables the browser's own reconnect
    this.source = null;
  }

  private armHeartbeat(generation: number): void {
    if (this.heartbeatTimer !== null) this.deps.clearTimer(this.heartbeatTimer);
    this.heartbeatTimer = this.deps.setTimer(() => {
      if (generation === this.generation) this.fail();
    }, this.deps.heartbeatTimeoutMs ?? CLIENT_HEARTBEAT_TIMEOUT_MS);
  }

  private connect(): void {
    if (this.stopped) return;
    this.teardown();
    const generation = this.generation;
    this.buffer = [];
    this.ready = false;
    if (this.status !== "reconnecting") this.setStatus("connecting");
    const source = this.deps.createEventSource(this.deps.channels);
    this.source = source;
    source.onopen = () => {
      if (generation !== this.generation) return;
      this.armHeartbeat(generation);
      void this.loadSnapshot(generation);
    };
    source.onerror = () => {
      if (generation === this.generation) this.fail();
    };
    source.addEventListener(PING_EVENT, () => {
      if (generation === this.generation) this.armHeartbeat(generation);
    });
    for (const type of EVENT_TYPES) {
      source.addEventListener(type, (event) => {
        if (generation !== this.generation) return;
        this.armHeartbeat(generation);
        this.onEnvelope(JSON.parse(event.data) as Envelope, generation);
      });
    }
  }

  /** After the stream is open: buffer events, fetch the snapshot, drop buffered events it already covers. */
  private async loadSnapshot(generation: number): Promise<void> {
    this.ready = false;
    const result = await this.deps.fetchSnapshot(this.deps.channels);
    if (generation !== this.generation) return;
    if (shouldStopReconnecting(result.status)) return this.giveUp(result.status);
    if (result.status !== 200 || !result.snapshot) return this.fail();
    const pending = this.buffer;
    this.buffer = [];
    const previous = this.model;
    // Availability is not part of a snapshot, and the stream may have missed changes while it was down: flags
    // seen before this snapshot are dropped, only events buffered since count. The menu screens read the menu
    // again on every snapshot (`loads`), so what they load replaces the old flags; later events overlay it.
    this.model = { ...applySnapshot(result.snapshot, pending), loads: (previous.loads ?? 0) + 1 };
    this.ready = true;
    this.attempt = 0;
    this.deps.onModel(this.model);
    this.setStatus("live");
    if (pending.some((e) => e.type === "session.closed")) this.stop("session-closed");
  }

  private onEnvelope(envelope: Envelope, generation: number): void {
    if (!this.ready) {
      this.buffer.push(envelope);
      return;
    }
    const { model, outcome } = applyEvent(this.model, envelope);
    if (outcome === "ignored") return;
    this.model = model;
    if (outcome === "reload") {
      this.buffer = [];
      void this.loadSnapshot(generation); // the server keeps no history: the snapshot is the only recovery
      return;
    }
    this.deps.onModel(model);
    // The guest moves to the closed-session screen; a staff viewer of that session keeps its page.
    if (envelope.type === "session.closed" && envelope.channel.startsWith("session:"))
      this.stop("session-closed");
  }

  /** Stream error, heartbeat timeout or bad snapshot: close, then probe/retry on the backoff schedule. */
  private fail(): void {
    if (this.stopped) return;
    const generation = this.generation;
    this.teardown();
    this.setStatus("reconnecting");
    void this.probeThenRetry(generation + 1);
  }

  /**
   * EventSource hides the HTTP status of a failed open, so a failed stream is followed by a snapshot probe:
   * 401/403/409 stops for good; anything else waits for the backoff and reconnects.
   */
  private async probeThenRetry(expectedGeneration: number): Promise<void> {
    const result = await this.deps.fetchSnapshot(this.deps.channels);
    if (this.stopped || this.generation !== expectedGeneration) return;
    if (shouldStopReconnecting(result.status)) return this.giveUp(result.status);
    const wait = backoffMs(this.attempt++);
    this.retryTimer = this.deps.setTimer(() => {
      this.retryTimer = null;
      this.connect();
    }, wait);
  }

  private giveUp(status: number): void {
    this.stopped = true;
    this.teardown();
    this.setStatus("stopped", stopReasonFor(status));
  }
}
