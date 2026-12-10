import {
  type Actor,
  BOARD_COLUMNS,
  type BoardAccess,
  type BoardColumn,
  type CancelItemFn,
  type CancelOutcome,
  type CancelRequestView,
  type DecideCancelFn,
  DomainError,
  ITEM_STATUS_ORDER,
  type ItemCommand,
  type ItemStatus,
  type KitchenTicket,
  type OrderItemView,
  type PendingCancelInfo,
  type RequestCancelFn,
  ROLES,
  sessionChannel,
} from "@app/contracts";
import type { Db, Tx } from "@app/db";
import { cancelRequest, itemProgress, kitchenBoardAccess } from "@app/db/schema/kitchen-workflow";
import { and, asc, eq, gte, inArray, isNull, ne, or } from "drizzle-orm";
import { type Clock, vnDayStart } from "../clock.ts";
import { emit } from "../context.ts";
import { ulid } from "../ids.ts";
import { actorLabel, deviceLabels } from "../labels.ts";

type ProgressRow = typeof itemProgress.$inferSelect;

export interface NewItem {
  orderItemId: string;
  sessionId: string;
  ticketLabel: string;
  dishName: string;
  quantity: number;
  note: string | null;
  placedByLabel: string;
  orderedAt: string;
}

/** Order-side facts the kitchen does not own (provided by Ordering through the core composition). */
export interface ItemMeta {
  orderId: string;
  unitPrice: number;
  /** Small copy of the dish photo (FR2.7); null when the dish has no image. */
  imageUrl: string | null;
}
export type DescribeItems = (db: Db, orderItemIds: string[]) => Map<string, ItemMeta>;

/** BR6.1: allowed forward step per status. Who may take it is the kitchen board switch (FR4.4), not this table. */
const NEXT: Partial<Record<ItemStatus, { to: ItemStatus }>> = {
  New: { to: "Cooking" },
  Cooking: { to: "Ready" },
  Ready: { to: "Served" },
};

/** BR23.1: the one step back per status (U5). New and Cancelled have none. */
const BACK: Partial<Record<ItemStatus, { to: ItemStatus }>> = {
  Served: { to: "Ready" },
  Ready: { to: "Cooking" },
  Cooking: { to: "New" },
};

/**
 * FR7.2: the cooking-start and ready stamps after a move to `to`.
 * - Cooking from New, or by remake: cooking started now, ready cleared. Back from Ready to Cooking: ready cleared.
 * - Ready from Cooking: ready now, only when a cooking start exists (rows older than the stamps stay blank).
 *   Back from Served to Ready keeps the stamp the item already has.
 * - New (back): both cleared. Served and Cancelled: unchanged.
 */
export function stampsFor(
  row: Pick<ProgressRow, "status" | "cookingStartedAt">,
  to: ItemStatus,
  now: string,
  remake: boolean,
): { cookingStartedAt?: string | null; readyAt?: string | null } {
  if (to === "Cooking")
    return row.status === "New" || remake ? { cookingStartedAt: now, readyAt: null } : { readyAt: null };
  // A row older than the stamps (Cooking without a start time) still records when it became Ready.
  if (to === "Ready") return row.status === "Cooking" ? { readyAt: now } : {};
  if (to === "New") return { cookingStartedAt: null, readyAt: null };
  return {};
}

export function nextStatus(status: ItemStatus): ItemStatus | null {
  return NEXT[status]?.to ?? null;
}

/** BR6.3: ticket column = lowest status among non-cancelled items; null when everything is cancelled. */
export function ticketColumn(statuses: ItemStatus[]): BoardColumn | null {
  const live = statuses.filter((s): s is BoardColumn => s !== "Cancelled");
  if (live.length === 0) return null;
  return live.reduce((min, s) => (ITEM_STATUS_ORDER[s] < ITEM_STATUS_ORDER[min] ? s : min));
}

export class KitchenWorkflow {
  describeItems: DescribeItems = () => new Map();
  /** Session-open check provided by TableSessions (C10) via the core composition. */
  assertSessionOpen: (db: Db, sessionId: string) => void = () => {};

  constructor(private readonly deps: { clock: Clock }) {}

  /**
   * Derived cancel data per item (BR21.5, BR21.9) from ONE query over the items' CancelRequest rows:
   * the pending request (as a label-only PendingCancelInfo), the outcome of the latest request when it was
   * rejected or withdrawn, and cancelRevision = requests created + requests closed.
   */
  private cancelData(
    db: Db,
    rows: ProgressRow[],
  ): Map<string, { pending?: PendingCancelInfo; last: "rejected" | "withdrawn" | null; revision: number }> {
    const out = new Map<
      string,
      { pending?: PendingCancelInfo; last: "rejected" | "withdrawn" | null; revision: number }
    >();
    if (rows.length === 0) return out;
    const sessionOf = new Map(rows.map((r) => [r.orderItemId, r.sessionId]));
    const all = db
      .select()
      .from(cancelRequest)
      .where(
        inArray(
          cancelRequest.orderItemId,
          rows.map((r) => r.orderItemId),
        ),
      )
      .orderBy(asc(cancelRequest.requestedAt), asc(cancelRequest.cancelRequestId))
      .all();
    const devices = new Map<string, Map<string, string>>();
    for (const req of all) {
      const entry = out.get(req.orderItemId) ?? { last: null, revision: 0 };
      entry.revision += req.decision ? 2 : 1; // created, plus closed
      // The list is oldest first, so the last row seen is the latest request.
      entry.last = req.decision === "rejected" || req.decision === "withdrawn" ? req.decision : null;
      delete entry.pending;
      if (!req.decision) {
        const sessionId = sessionOf.get(req.orderItemId) ?? "";
        let map = devices.get(sessionId);
        if (!map) {
          map = deviceLabels(db, sessionId);
          devices.set(sessionId, map);
        }
        entry.pending = {
          cancelRequestId: req.cancelRequestId,
          requestedByLabel: actorLabel(
            db,
            sessionId,
            { kind: req.requestedByKind, id: req.requestedById },
            { devices: map },
          ),
          requestedAt: req.requestedAt,
          ...(req.note ? { note: req.note } : {}),
        };
      }
      out.set(req.orderItemId, entry);
    }
    return out;
  }

  toView(db: Db, rows: ProgressRow[]): OrderItemView[] {
    const meta = this.describeItems(
      db,
      rows.map((r) => r.orderItemId),
    );
    const cancel = this.cancelData(db, rows);
    return rows.map((r) => {
      const c = cancel.get(r.orderItemId);
      return {
        orderItemId: r.orderItemId,
        orderId: meta.get(r.orderItemId)?.orderId ?? "",
        sessionId: r.sessionId,
        dishName: r.dishName,
        unitPrice: meta.get(r.orderItemId)?.unitPrice ?? 0,
        imageUrl: meta.get(r.orderItemId)?.imageUrl ?? null,
        quantity: r.quantity,
        note: r.note ?? "",
        status: r.status,
        version: r.version,
        cancelRequested: r.cancelRequested,
        takeAway: r.takeAway,
        remakeCount: r.remakeCount,
        placedByLabel: r.placedByLabel,
        ticketLabel: r.ticketLabel,
        orderedAt: r.orderedAt,
        statusChangedAt: r.statusChangedAt,
        cookingStartedAt: r.cookingStartedAt,
        readyAt: r.readyAt,
        ...(r.cancelRequested && c?.pending ? { cancelRequest: c.pending } : {}),
        lastCancelDecision: c?.last ?? null,
        cancelRevision: c?.revision ?? 0,
      };
    });
  }

  /** BR21.10: pending requests per session (all sessions when `sessionIds` is empty-free list). */
  pendingCounts(db: Db, sessionIds: string[]): Map<string, number> {
    const counts = new Map<string, number>();
    if (sessionIds.length === 0) return counts;
    const rows = db
      .select({ sessionId: itemProgress.sessionId })
      .from(cancelRequest)
      .innerJoin(itemProgress, eq(itemProgress.orderItemId, cancelRequest.orderItemId))
      .where(and(isNull(cancelRequest.decision), inArray(itemProgress.sessionId, sessionIds)))
      .all();
    for (const r of rows) counts.set(r.sessionId, (counts.get(r.sessionId) ?? 0) + 1);
    return counts;
  }

  /** C11 registerItems: every item starts New (called by Ordering in the order tx). */
  registerItems(tx: Tx, items: NewItem[]): void {
    for (const item of items) {
      tx.db
        .insert(itemProgress)
        .values({ ...item, status: "New", version: 1, statusChangedAt: item.orderedAt })
        .run();
    }
  }

  getItems(db: Db, orderItemIds: string[]): ProgressRow[] {
    if (orderItemIds.length === 0) return [];
    return db.select().from(itemProgress).where(inArray(itemProgress.orderItemId, orderItemIds)).all();
  }

  listSessionItems(db: Db, sessionId: string): ProgressRow[] {
    return db.select().from(itemProgress).where(eq(itemProgress.sessionId, sessionId)).all();
  }

  private getOne(db: Db, orderItemId: string): ProgressRow {
    const row = db.select().from(itemProgress).where(eq(itemProgress.orderItemId, orderItemId)).get();
    if (!row) throw new DomainError("NOT_FOUND");
    return row;
  }

  private conflict(db: Db, row: ProgressRow): never {
    const [view] = this.toView(db, [row]);
    const message =
      row.status === "Cancelled" ? "This item was cancelled" : `This item is already ${row.status}`;
    throw new DomainError("STATUS_CONFLICT", { item: view }, message);
  }

  /** BR6.2: conditional update on (status, version); success bumps version and statusChangedAt. */
  private transition(
    tx: Tx,
    row: ProgressRow,
    cmd: ItemCommand,
    to: ItemStatus,
    extra: { remakeCount?: number } = {},
  ): OrderItemView {
    if (row.status !== cmd.expectedStatus || row.version !== cmd.version) this.conflict(tx.db, row);
    const now = this.deps.clock.now().toISOString();
    tx.db
      .update(itemProgress)
      .set({
        status: to,
        version: row.version + 1,
        statusChangedAt: now,
        ...stampsFor(row, to, now, extra.remakeCount !== undefined),
        ...extra,
      })
      .where(
        and(
          eq(itemProgress.orderItemId, row.orderItemId),
          eq(itemProgress.status, cmd.expectedStatus),
          eq(itemProgress.version, cmd.version),
        ),
      )
      .run();
    // BR21.9: an item that is served can no longer be cancelled, so its pending request expires in the same tx.
    // BR23.6: going back to New leaves nothing a request could apply to (BR21.2), so it expires too.
    if ((to === "Served" || to === "New") && row.cancelRequested) {
      const pending = this.pendingRequestOf(tx.db, row.orderItemId);
      if (pending) this.closeCancelRequest(tx, pending.cancelRequestId, "expired", null);
    }
    const updated = this.getOne(tx.db, row.orderItemId);
    if (updated.version !== row.version + 1) this.conflict(tx.db, updated);
    const [view] = this.toView(tx.db, [updated]);
    if (!view) throw new DomainError("NOT_FOUND");
    emit(tx, "item.changed", ["kitchen", "staff", sessionChannel(updated.sessionId)], { item: view });
    return view;
  }

  /**
   * FR4.2: the per-role switches for operating the kitchen board. A role without a row is allowed (default on), so
   * a fresh database needs no seed.
   */
  getBoardAccess(db: Db): BoardAccess {
    const access: BoardAccess = { Waiter: true, Kitchen: true, Manager: true, SuperAdmin: true };
    for (const row of db.select().from(kitchenBoardAccess).all()) access[row.role] = row.allowed;
    return access;
  }

  /** FR4.4, FR4.6, NFR3: the one server-side check behind every item move and cancel decision. */
  private assertCanOperate(db: Db, actor: Actor): void {
    if (actor.kind !== "staff" || !this.getBoardAccess(db)[actor.role]) throw new DomainError("FORBIDDEN");
  }

  /**
   * FR4.3, FR4.7: Manager and SuperAdmin set the four switches. Upserts one row per role in the caller's write
   * transaction and tells the open kitchen and staff screens after the commit.
   */
  setBoardAccess(tx: Tx, actor: Actor, access: BoardAccess): BoardAccess {
    if (actor.kind !== "staff" || !["Manager", "SuperAdmin"].includes(actor.role))
      throw new DomainError("FORBIDDEN");
    const updatedAt = this.deps.clock.now().toISOString();
    for (const role of ROLES) {
      tx.db
        .insert(kitchenBoardAccess)
        .values({ role, allowed: access[role], updatedAt })
        .onConflictDoUpdate({ target: kitchenBoardAccess.role, set: { allowed: access[role], updatedAt } })
        .run();
    }
    const saved = this.getBoardAccess(tx.db);
    emit(tx, "kitchen.access_changed", ["staff", "kitchen"], { access: saved });
    return saved;
  }

  /** C11 advance (BR6.1, BR6.2). Allowed for any staff role whose board switch is on (FR4.4). */
  advance(tx: Tx, actor: Actor, orderItemId: string, cmd: ItemCommand): OrderItemView {
    this.assertCanOperate(tx.db, actor);
    const row = this.getOne(tx.db, orderItemId);
    const step = NEXT[cmd.expectedStatus];
    // Served/Cancelled have no forward step; going back is U5 (revert).
    if (!step) this.conflict(tx.db, row);
    return this.transition(tx, row, cmd, step.to);
  }

  /**
   * U5 revert (BR23.1, BR23.2, BR23.5): one step back. The board switch first (FR4.4), then (status, version), then
   * the table of back-steps. Does NOT check that the session is open (FR5.7).
   */
  revert(tx: Tx, actor: Actor, orderItemId: string, cmd: ItemCommand): OrderItemView {
    this.assertCanOperate(tx.db, actor);
    const row = this.getOne(tx.db, orderItemId);
    if (row.status !== cmd.expectedStatus || row.version !== cmd.version) this.conflict(tx.db, row);
    const step = BACK[row.status];
    if (!step) {
      if (row.status === "Cancelled") this.conflict(tx.db, row);
      throw new DomainError("VALIDATION_FAILED", { fields: { expectedStatus: "Nothing to go back to" } });
    }
    return this.transition(tx, row, cmd, step.to);
  }

  /**
   * U5 remake (BR23.3): a Ready or Served item goes back to Cooking, remakeCount + 1, money unchanged. A pending
   * cancel request stays (BR23.6). Any staff role whose board switch is on; no session-open check (BR23.5).
   */
  remake(tx: Tx, actor: Actor, orderItemId: string, cmd: ItemCommand): OrderItemView {
    this.assertCanOperate(tx.db, actor);
    const row = this.getOne(tx.db, orderItemId);
    if (row.status !== cmd.expectedStatus || row.version !== cmd.version) this.conflict(tx.db, row);
    if (row.status === "Cancelled") this.conflict(tx.db, row);
    if (row.status !== "Ready" && row.status !== "Served")
      throw new DomainError("VALIDATION_FAILED", {
        fields: { expectedStatus: "Only Ready or Served items can be remade" },
      });
    return this.transition(tx, row, cmd, "Cooking", { remakeCount: row.remakeCount + 1 });
  }

  /**
   * C12 cancelItem (BR6.6): New items only; the session's own guest, Waiter, Manager or SuperAdmin.
   * The session must still be open (BR8.5).
   */
  cancelItem: CancelItemFn<Tx> = (tx, actor, orderItemId, cmd) => {
    const row = this.getOne(tx.db, orderItemId);
    if (actor.kind === "device") {
      if (actor.sessionId !== row.sessionId) throw new DomainError("FORBIDDEN");
    } else if (actor.kind !== "staff" || !["Waiter", "Manager", "SuperAdmin"].includes(actor.role)) {
      throw new DomainError("FORBIDDEN");
    }
    this.assertSessionOpen(tx.db, row.sessionId);
    if (cmd.expectedStatus !== "New") this.conflict(tx.db, row);
    return this.transition(tx, row, cmd, "Cancelled");
  };

  private pendingRequestOf(db: Db, orderItemId: string) {
    return db
      .select()
      .from(cancelRequest)
      .where(and(eq(cancelRequest.orderItemId, orderItemId), isNull(cancelRequest.decision)))
      .get();
  }

  private viewOf(db: Db, orderItemId: string): OrderItemView {
    const [view] = this.toView(db, [this.getOne(db, orderItemId)]);
    if (!view) throw new DomainError("NOT_FOUND");
    return view;
  }

  private emitCancel(tx: Tx, type: "cancel.requested" | "cancel.decided", item: OrderItemView, data: object) {
    emit(tx, type, ["kitchen", "staff", sessionChannel(item.sessionId)], { ...data, item } as never);
  }

  /**
   * C12 requestCancel (BR21.1-BR21.7): a Cooking or Ready item gets at most one pending request. The item's status,
   * version and statusChangedAt do not change; only the flag turns on and cancel.requested is emitted.
   * Order of checks: item exists -> role/session ownership -> session open -> expectedStatus -> status+version ->
   * note -> one pending request.
   */
  requestCancel: RequestCancelFn<Tx> = (tx, actor, orderItemId, cmd): CancelRequestView => {
    const row = this.getOne(tx.db, orderItemId);
    if (actor.kind === "device") {
      if (actor.sessionId !== row.sessionId) throw new DomainError("NOT_FOUND"); // hides the item (BR21.1)
    } else if (actor.kind !== "staff" || !["Waiter", "Manager", "SuperAdmin"].includes(actor.role)) {
      throw new DomainError("FORBIDDEN");
    }
    this.assertSessionOpen(tx.db, row.sessionId);
    if (cmd.expectedStatus !== "Cooking" && cmd.expectedStatus !== "Ready")
      throw new DomainError("VALIDATION_FAILED", {
        fields: { expectedStatus: "Only Cooking or Ready items can get a cancel request" },
      });
    if (row.status !== cmd.expectedStatus || row.version !== cmd.version) this.conflict(tx.db, row);
    const note = cmd.note?.trim() ? cmd.note.trim() : null;
    if (note !== null && note.length > 200)
      throw new DomainError("VALIDATION_FAILED", { fields: { note: "Note must be at most 200 characters" } });
    if (this.pendingRequestOf(tx.db, orderItemId))
      throw new DomainError("CANCEL_ALREADY_REQUESTED", { item: this.viewOf(tx.db, orderItemId) });
    const cancelRequestId = ulid(this.deps.clock.now().getTime());
    const requestedAt = this.deps.clock.now().toISOString();
    const requestedByKind = actor.kind === "device" ? "device" : "staff";
    try {
      tx.db
        .insert(cancelRequest)
        .values({ cancelRequestId, orderItemId, requestedByKind, requestedById: actor.id, requestedAt, note })
        .run();
    } catch (error) {
      // The partial unique index is the last guard (BR21.3): never a 500.
      if (error instanceof Error && /UNIQUE/i.test(error.message))
        throw new DomainError("CANCEL_ALREADY_REQUESTED", { item: this.viewOf(tx.db, orderItemId) });
      throw error;
    }
    tx.db
      .update(itemProgress)
      .set({ cancelRequested: true })
      .where(eq(itemProgress.orderItemId, orderItemId))
      .run();
    this.emitCancel(tx, "cancel.requested", this.viewOf(tx.db, orderItemId), { cancelRequestId });
    return { cancelRequestId, orderItemId, requestedByKind, requestedById: actor.id, requestedAt, note };
  };

  /**
   * BR21.9: the ONE place a pending request is closed (withdrawn here; approved/rejected by U5; superseded by U6;
   * expired by `transition`). Conditional on `decision IS NULL`, turns the flag off in the same tx, emits
   * cancel.decided. A request that is already closed gives CANCEL_REQUEST_CLOSED with the decision and the item.
   */
  closeCancelRequest(
    tx: Tx,
    cancelRequestId: string,
    decision: CancelOutcome,
    actor: Actor | null,
  ): { decision: CancelOutcome; item: OrderItemView } {
    return this.closeRequest(tx, cancelRequestId, decision, actor, true);
  }

  /** The body of `closeCancelRequest`; `announce = false` lets Approve emit item.changed BEFORE cancel.decided. */
  private closeRequest(
    tx: Tx,
    cancelRequestId: string,
    decision: CancelOutcome,
    actor: Actor | null,
    announce: boolean,
  ): { decision: CancelOutcome; item: OrderItemView } {
    const req = tx.db
      .select()
      .from(cancelRequest)
      .where(eq(cancelRequest.cancelRequestId, cancelRequestId))
      .get();
    if (!req) throw new DomainError("NOT_FOUND");
    const closed = tx.db
      .update(cancelRequest)
      .set({
        decision,
        decidedBy: actor && actor.kind !== "system" && decision !== "expired" ? actor.id : null,
        decidedAt: this.deps.clock.now().toISOString(),
      })
      .where(and(eq(cancelRequest.cancelRequestId, cancelRequestId), isNull(cancelRequest.decision)))
      .returning({ id: cancelRequest.cancelRequestId })
      .all();
    if (closed.length === 0) {
      const current = tx.db
        .select()
        .from(cancelRequest)
        .where(eq(cancelRequest.cancelRequestId, cancelRequestId))
        .get();
      throw new DomainError("CANCEL_REQUEST_CLOSED", {
        decision: current?.decision ?? null,
        item: this.viewOf(tx.db, req.orderItemId),
      });
    }
    tx.db
      .update(itemProgress)
      .set({ cancelRequested: false })
      .where(eq(itemProgress.orderItemId, req.orderItemId))
      .run();
    const item = this.viewOf(tx.db, req.orderItemId);
    if (announce) this.emitCancel(tx, "cancel.decided", item, { cancelRequestId, decision });
    return { decision, item };
  }

  /**
   * BR22.6: when a session is closed, every request of it that is still pending is closed with "closed" through the
   * one closing helper (conditional on `decision IS NULL`, revision bump, event after commit). Guards make this rare
   * (checkout waits for Served, which expires the request) but the session must never close with a pending request.
   */
  closePendingForSession(tx: Tx, sessionId: string): number {
    const pending = tx.db
      .select({ id: cancelRequest.cancelRequestId })
      .from(cancelRequest)
      .innerJoin(itemProgress, eq(itemProgress.orderItemId, cancelRequest.orderItemId))
      .where(and(isNull(cancelRequest.decision), eq(itemProgress.sessionId, sessionId)))
      .all();
    for (const { id } of pending) this.closeCancelRequest(tx, id, "closed", null);
    return pending.length;
  }

  /**
   * C12 withdrawCancel (BR21.8): the sender (a guest device) or Waiter/Manager/SuperAdmin takes a pending request
   * back. Kitchen cannot (it uses Reject). Order: request exists -> permission -> still pending.
   */
  withdrawCancel(
    tx: Tx,
    actor: Actor,
    cancelRequestId: string,
  ): { decision: "withdrawn"; item: OrderItemView } {
    const req = tx.db
      .select()
      .from(cancelRequest)
      .where(eq(cancelRequest.cancelRequestId, cancelRequestId))
      .get();
    if (!req) throw new DomainError("NOT_FOUND");
    const row = this.getOne(tx.db, req.orderItemId);
    if (actor.kind === "device") {
      if (actor.sessionId !== row.sessionId) throw new DomainError("NOT_FOUND");
      if (req.requestedByKind !== "device" || req.requestedById !== actor.id)
        throw new DomainError("FORBIDDEN");
    } else if (actor.kind !== "staff" || !["Waiter", "Manager", "SuperAdmin"].includes(actor.role)) {
      throw new DomainError("FORBIDDEN");
    }
    const result = this.closeCancelRequest(tx, cancelRequestId, "withdrawn", actor);
    return { decision: "withdrawn", item: result.item };
  }

  /**
   * C12 decideCancel (BR24.1-BR24.6): any staff role whose board switch is on (FR4.6). Approve turns a Cooking or Ready item into Cancelled whatever its
   * version (the kitchen may have moved it Cooking -> Ready meanwhile); Reject keeps it. An item that is no longer
   * Cooking or Ready expires the request and changes nothing; a request that is already closed gives
   * CANCEL_REQUEST_CLOSED. The `version` of the body is only kept for the trace (BR24.2). No session-open check.
   */
  decideCancel: DecideCancelFn<Tx> = (tx, actor, cancelRequestId, { decision }) => {
    this.assertCanOperate(tx.db, actor);
    const req = tx.db
      .select()
      .from(cancelRequest)
      .where(eq(cancelRequest.cancelRequestId, cancelRequestId))
      .get();
    if (!req) throw new DomainError("NOT_FOUND");
    if (req.decision !== null)
      throw new DomainError("CANCEL_REQUEST_CLOSED", {
        decision: req.decision,
        item: this.viewOf(tx.db, req.orderItemId),
      });
    const row = this.getOne(tx.db, req.orderItemId);
    if (row.status !== "Cooking" && row.status !== "Ready") {
      const expired = this.closeCancelRequest(tx, cancelRequestId, "expired", null);
      return { decision: "expired", item: expired.item };
    }
    if (decision === "rejected") {
      const done = this.closeCancelRequest(tx, cancelRequestId, "rejected", actor);
      return { decision: "rejected", item: done.item };
    }
    const now = this.deps.clock.now().toISOString();
    const changed = tx.db
      .update(itemProgress)
      .set({ status: "Cancelled", version: row.version + 1, statusChangedAt: now })
      .where(
        and(
          eq(itemProgress.orderItemId, row.orderItemId),
          inArray(itemProgress.status, ["Cooking", "Ready"]),
        ),
      )
      .returning({ id: itemProgress.orderItemId })
      .all();
    if (changed.length === 0) this.conflict(tx.db, this.getOne(tx.db, row.orderItemId));
    const closed = this.closeRequest(tx, cancelRequestId, "approved", actor, false);
    emit(tx, "item.changed", ["kitchen", "staff", sessionChannel(closed.item.sessionId)], {
      item: closed.item,
    });
    this.emitCancel(tx, "cancel.decided", closed.item, { cancelRequestId, decision: "approved" });
    return { decision: "approved", item: closed.item };
  };

  /**
   * C14 applyCheckoutDecisions (BR40.1-BR40.3, BR44.1), called by Checkout.confirm inside its write transaction.
   * 1. Every pending cancel request of the session is closed "superseded" (cancel.decided each).
   * 2. takeAway: the flag turns on, status untouched, version + 1. cancel: New/Cooking/Ready -> Cancelled at once,
   *    skipping the kitchen's approval and the "New only" rule of `cancelItem`; no refund (cash at the counter).
   * 3. One batched `toView` over the changed rows, then one item.changed per item.
   * `wait` never reaches here (Checkout answers CHECKOUT_WAIT first, BR40.4). Returns counts for the log (BR41.4).
   */
  applyCheckoutDecisions(
    tx: Tx,
    actor: Actor,
    sessionId: string,
    decisions: { orderItemId: string; choice: "takeAway" | "cancel" }[],
  ): { takeAway: number; cancel: number; superseded: number } {
    if (actor.kind !== "staff" || !["Manager", "SuperAdmin"].includes(actor.role))
      throw new DomainError("FORBIDDEN");
    const pending = tx.db
      .select({ id: cancelRequest.cancelRequestId })
      .from(cancelRequest)
      .innerJoin(itemProgress, eq(itemProgress.orderItemId, cancelRequest.orderItemId))
      .where(and(isNull(cancelRequest.decision), eq(itemProgress.sessionId, sessionId)))
      .orderBy(asc(cancelRequest.requestedAt), asc(cancelRequest.cancelRequestId))
      .all();
    for (const { id } of pending) this.closeCancelRequest(tx, id, "superseded", null);

    const now = this.deps.clock.now().toISOString();
    const counts = { takeAway: 0, cancel: 0, superseded: pending.length };
    const changedIds: string[] = [];
    for (const { orderItemId, choice } of decisions) {
      const row = this.getOne(tx.db, orderItemId);
      if (row.sessionId !== sessionId) throw new DomainError("NOT_FOUND");
      const changed = tx.db
        .update(itemProgress)
        .set(
          choice === "takeAway"
            ? { takeAway: true, version: row.version + 1 }
            : { status: "Cancelled", version: row.version + 1, statusChangedAt: now },
        )
        .where(
          and(
            eq(itemProgress.orderItemId, orderItemId),
            eq(itemProgress.version, row.version),
            inArray(itemProgress.status, ["New", "Cooking", "Ready"]),
          ),
        )
        .returning({ id: itemProgress.orderItemId })
        .all();
      if (changed.length === 0) this.conflict(tx.db, this.getOne(tx.db, orderItemId));
      counts[choice] += 1;
      changedIds.push(orderItemId);
    }
    const views = this.toView(tx.db, this.getItems(tx.db, changedIds));
    const byId = new Map(views.map((v) => [v.orderItemId, v]));
    for (const id of changedIds) {
      const item = byId.get(id);
      if (item) emit(tx, "item.changed", ["kitchen", "staff", sessionChannel(sessionId)], { item });
    }
    return counts;
  }

  /**
   * FR6.1: the items cancelled today (Vietnam time), newest first, whatever their session. They are not part of any
   * ticket, so New, Cooking and Ready never show them; K1 lists them in its read-only "Rejected today" column.
   */
  cancelledToday(db: Db): OrderItemView[] {
    const dayStart = vnDayStart(this.deps.clock.now()).toISOString();
    const rows = db
      .select()
      .from(itemProgress)
      .where(and(eq(itemProgress.status, "Cancelled"), gte(itemProgress.statusChangedAt, dayStart)))
      .all();
    return this.toView(db, rows).sort(
      (a, b) =>
        b.statusChangedAt.localeCompare(a.statusChangedAt) || a.orderItemId.localeCompare(b.orderItemId),
    );
  }

  /**
   * K1 board (BR6.3, BR6.4): tickets per order in the column of their lowest live status;
   * Served tickets only when their latest Served change is today (Vietnam time).
   */
  board(db: Db, openSessionIds: string[]): KitchenTicket[] {
    const dayStart = vnDayStart(this.deps.clock.now()).toISOString();
    const rows = db
      .select()
      .from(itemProgress)
      .where(
        or(
          openSessionIds.length ? inArray(itemProgress.sessionId, openSessionIds) : undefined,
          and(ne(itemProgress.status, "New"), gte(itemProgress.statusChangedAt, dayStart)),
          // BR23.7: a Take away item sent back to New of a closed session must stay on the board.
          and(eq(itemProgress.takeAway, true), inArray(itemProgress.status, ["New", "Cooking", "Ready"])),
        ),
      )
      .all();
    const views = this.toView(db, rows);
    const byOrder = new Map<string, OrderItemView[]>();
    for (const v of views) {
      const list = byOrder.get(v.orderId) ?? [];
      list.push(v);
      byOrder.set(v.orderId, list);
    }
    const tickets: KitchenTicket[] = [];
    for (const [orderId, items] of byOrder) {
      const column = ticketColumn(items.map((i) => i.status));
      if (!column) continue;
      if (column === "Served") {
        const lastServed = items
          .filter((i) => i.status === "Served")
          .map((i) => i.statusChangedAt)
          .sort()
          .at(-1);
        if (!lastServed || lastServed < dayStart) continue;
      }
      const first = items[0];
      if (!first) continue;
      tickets.push({
        orderId,
        sessionId: first.sessionId,
        ticketLabel: first.ticketLabel,
        placedByLabel: first.placedByLabel,
        orderedAt: first.orderedAt,
        column,
        items: items
          .filter((i) => i.status !== "Cancelled")
          .sort((a, b) => a.orderItemId.localeCompare(b.orderItemId)),
      });
    }
    const colIndex = (c: BoardColumn) => BOARD_COLUMNS.indexOf(c);
    return tickets.sort(
      (a, b) => colIndex(a.column) - colIndex(b.column) || a.orderedAt.localeCompare(b.orderedAt),
    );
  }
}
