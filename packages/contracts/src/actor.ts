import type { ItemCommand, ItemStatus, OrderItemView, Role } from "./schemas.ts";

/** Authenticated caller passed by ApiLayer into blocks (C10 shared-schema `Actor`). */
export type Actor =
  | { kind: "staff"; id: string; role: Role; displayName: string }
  | { kind: "device"; id: string; role: "Guest"; sessionId: string }
  | { kind: "system"; id: string; role: "SuperAdmin"; displayName: string };

export type ActorRole = Actor["role"];

/** Item progress returned by C11/C12 commands. */
export type ItemProgressView = OrderItemView;

export interface CancelRequestView {
  cancelRequestId: string;
  orderItemId: string;
  requestedByKind: "device" | "staff";
  requestedById: string;
  requestedAt: string;
  /** U4 (BR21.7): optional note, trimmed; null when none. */
  note: string | null;
}

export type CancelDecision = "approved" | "rejected";
/** Every value a closed CancelRequest can hold (U4 adds "withdrawn"). */
export type CancelOutcome = CancelDecision | "expired" | "superseded" | "withdrawn" | "closed";

/**
 * C12 signatures (owner U1). Bodies: cancelItem (U1), requestCancel (U4), decideCancel (U5).
 * `TTx` is the opaque transaction handle (`Tx` in @app/db), kept generic so contracts stay DB-free.
 */
export type CancelItemFn<TTx> = (
  tx: TTx,
  actor: Actor,
  orderItemId: string,
  cmd: ItemCommand,
) => ItemProgressView;

export type RequestCancelFn<TTx> = (
  tx: TTx,
  actor: Actor,
  orderItemId: string,
  cmd: ItemCommand,
) => CancelRequestView;

export type DecideCancelFn<TTx> = (
  tx: TTx,
  actor: Actor,
  cancelRequestId: string,
  decision: { decision: CancelDecision; version: number },
) => { decision: CancelDecision | "expired"; item: ItemProgressView };

export const ITEM_STATUS_ORDER: Record<Exclude<ItemStatus, "Cancelled">, number> = {
  New: 0,
  Cooking: 1,
  Ready: 2,
  Served: 3,
};
