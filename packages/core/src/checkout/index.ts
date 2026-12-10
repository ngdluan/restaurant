import {
  type Actor,
  type CheckoutDecision,
  type CheckoutPreview,
  type CheckoutResult,
  DomainError,
  type OrderItemView,
  PAYMENT_METHOD,
} from "@app/contracts";
import type { Db, Tx } from "@app/db";
import { checkoutRecord } from "@app/db/schema/checkout";
import type { Clock } from "../clock.ts";
import { sha256, ulid } from "../ids.ts";
import { type Ordering, subtotal } from "../ordering/index.ts";
import { type TableSessions, toSession } from "../table-sessions/index.ts";

const NOT_SERVED = new Set(["New", "Cooking", "Ready"]);

/** BR8.3: total = Σ frozen price × quantity of non-cancelled items. */
export function checkoutTotal(items: OrderItemView[]): number {
  return subtotal(items);
}

/** BR8.3: fingerprint over (orderItemId, status, version) + total. */
export function fingerprint(items: OrderItemView[], total: number): string {
  const parts = [...items]
    .sort((a, b) => a.orderItemId.localeCompare(b.orderItemId))
    .map((i) => `${i.orderItemId}:${i.status}:${i.version}`);
  return sha256(`${parts.join("|")}#${total}`);
}

/** BR38.3: the total after the manager's Cancel choices (Take away and Wait items still count). */
export function totalAfterDecisions(items: OrderItemView[], decisions: CheckoutDecision[]): number {
  const cancelled = new Set(decisions.filter((d) => d.choice === "cancel").map((d) => d.orderItemId));
  return checkoutTotal(items.filter((i) => !cancelled.has(i.orderItemId)));
}

/** What `confirm` asks KitchenWorkflow to do (C14); wired in `createCore`, so Checkout never imports its tables. */
export type ApplyCheckoutDecisions = (
  tx: Tx,
  actor: Actor,
  sessionId: string,
  decisions: { orderItemId: string; choice: "takeAway" | "cancel" }[],
) => { takeAway: number; cancel: number; superseded: number };

export type CheckoutStep = "apply" | "record" | "close";

export interface CheckoutBodyInput {
  fingerprint: string;
  expectedTotal?: number | undefined;
  decisions?: CheckoutDecision[] | undefined;
}

export interface CheckoutOutcome {
  result: CheckoutResult;
  /** Numbers only, for the `checkout.confirmed` log line (BR41.4). */
  counts: { total: number; takeAway: number; cancel: number; superseded: number };
}

export class Checkout {
  /** C14, set by the core composition. */
  applyCheckoutDecisions: ApplyCheckoutDecisions = () => ({ takeAway: 0, cancel: 0, superseded: 0 });

  /**
   * Fault-injection points (NFR4.22): `afterStep` runs after each of the three write steps and `onFailed` sees the
   * unexpected error before it becomes CHECKOUT_FAILED. Both do nothing by default.
   */
  hooks: {
    afterStep?: (step: CheckoutStep) => void;
    onFailed?: (error: unknown) => void;
  } = {};

  constructor(
    private readonly deps: { clock: Clock },
    private readonly sessions: TableSessions,
    private readonly ordering: Ordering,
  ) {}

  /** M3 preview (BR38.1, BR38.3): lists the unserved items instead of blocking on them. */
  preview(db: Db, sessionId: string): CheckoutPreview {
    const session = this.sessions.getSession(db, sessionId);
    const items = this.ordering
      .listSessionItems(db, sessionId)
      .sort((a, b) => a.orderedAt.localeCompare(b.orderedAt));
    const total = checkoutTotal(items);
    const open = session.status === "open";
    return {
      session: toSession(session),
      items,
      total,
      fingerprint: fingerprint(items, total),
      canConfirm: open,
      blockedReason: open ? null : "This session is closed",
      unservedItemIds: items.filter((i) => NOT_SERVED.has(i.status)).map((i) => i.orderItemId),
    };
  }

  /** BR40.5: one decision per unserved item, none extra, none repeated, none for a served or foreign item. */
  private checkDecisions(view: CheckoutPreview, decisions: CheckoutDecision[]): void {
    const unserved = new Set(view.unservedItemIds);
    const seen = new Set<string>();
    for (const d of decisions) {
      if (seen.has(d.orderItemId))
        throw new DomainError("VALIDATION_FAILED", {
          fields: { decisions: "Each item needs exactly one choice" },
        });
      seen.add(d.orderItemId);
      if (!unserved.has(d.orderItemId))
        throw new DomainError("VALIDATION_FAILED", {
          fields: { decisions: "A choice points to an item that is not waiting to be served" },
        });
    }
    if (seen.size !== unserved.size)
      throw new DomainError("VALIDATION_FAILED", {
        fields: { decisions: "Choose Take away, Cancel or Wait for every item not served yet" },
      });
  }

  /**
   * Confirm checkout (BR39.2, BR41.1, BR41.2) in ONE write tx. Checks 1-6 only read, so a business error leaves
   * nothing behind; steps 7-9 write and any unexpected error rolls the whole tx back as CHECKOUT_FAILED.
   * Order: role -> session open -> fingerprint -> decisions (400) -> expectedTotal -> wait (422) -> apply.
   */
  confirm(tx: Tx, actor: Actor, sessionId: string, body: CheckoutBodyInput): CheckoutOutcome {
    if (actor.kind !== "staff" || !["Manager", "SuperAdmin"].includes(actor.role))
      throw new DomainError("FORBIDDEN");
    this.sessions.assertSessionOpen(tx.db, sessionId);
    const view = this.preview(tx.db, sessionId);
    const changed = () => new DomainError("ORDER_CHANGED", { ...view });
    if (view.fingerprint !== body.fingerprint) throw changed();
    const decisions = body.decisions ?? [];
    this.checkDecisions(view, decisions);
    const total = totalAfterDecisions(view.items, decisions);
    if (body.expectedTotal !== undefined && body.expectedTotal !== total) throw changed();
    if (decisions.some((d) => d.choice === "wait")) throw new DomainError("CHECKOUT_WAIT");

    const applied = decisions.flatMap((d) =>
      d.choice === "wait" ? [] : [{ orderItemId: d.orderItemId, choice: d.choice }],
    );
    const byId = new Map(view.items.map((i) => [i.orderItemId, i]));
    const checkoutId = ulid(this.deps.clock.now().getTime());
    try {
      const counts = this.applyCheckoutDecisions(tx, actor, sessionId, applied);
      this.hooks.afterStep?.("apply");
      tx.db
        .insert(checkoutRecord)
        .values({
          checkoutId,
          sessionId,
          total,
          paymentMethod: PAYMENT_METHOD,
          checkedOutAt: this.deps.clock.now().toISOString(),
          checkedOutBy: actor.id,
          // BR40.6: a snapshot of the choices, oldest item first (view.items is ordered by orderedAt).
          itemDecisions: view.items.flatMap((i) => {
            const choice = applied.find((a) => a.orderItemId === i.orderItemId)?.choice;
            const item = byId.get(i.orderItemId);
            return choice && item
              ? [
                  {
                    orderItemId: i.orderItemId,
                    choice,
                    statusAtCheckout: item.status,
                    dishName: item.dishName,
                    quantity: item.quantity,
                    unitPrice: item.unitPrice,
                  },
                ]
              : [];
          }),
        })
        .run();
      this.hooks.afterStep?.("record");
      this.sessions.closeSession(tx, actor, sessionId);
      this.hooks.afterStep?.("close");
      return {
        result: { checkoutId, total, paymentMethod: PAYMENT_METHOD },
        counts: { total, ...counts },
      };
    } catch (error) {
      if (error instanceof DomainError) throw error; // BR41.2: business errors pass through; the tx still rolls back
      try {
        this.hooks.onFailed?.(error);
      } catch {
        // A logging hook must never hide the real failure.
      }
      throw new DomainError("CHECKOUT_FAILED");
    }
  }
}
