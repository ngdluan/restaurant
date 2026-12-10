// Pure logic of K1 and W1 (U5): what may be done with an item (BR23, BR25), the flat item lists per column (FR1), the
// drag rules (BR26.2), the Vietnam-time cut of the Served column (BR26.3) and the in-place error text (BR26.4).
// Whether the signed-in role may operate the board comes from the server (`GET /kitchen/access`), never from the role.
import {
  BOARD_COLUMNS,
  type BoardColumn,
  type ItemStatus,
  type KitchenTicket,
  type OrderItemView,
} from "@app/contracts";
import { ApiError, api, errorText } from "./api.ts";

/**
 * The columns K1 shows: the four board columns of the contract plus the read-only "Rejected today" column (FR6). The
 * last one exists only in the web; items are never in it by status, and no contract enum changes.
 */
export type KitchenColumn = BoardColumn | "Rejected";
export const KITCHEN_COLUMNS: readonly KitchenColumn[] = [...BOARD_COLUMNS, "Rejected"];

export const NEXT_COLUMN: Record<BoardColumn, BoardColumn | null> = {
  New: "Cooking",
  Cooking: "Ready",
  Ready: "Served",
  Served: null,
};

/** The label of the next-step button of an item (K1 and W1 use the same words). */
export const ADVANCE_LABEL: Partial<Record<ItemStatus, string>> = {
  New: "-> cooking",
  Cooking: "-> Ready",
  Ready: "-> Served",
};

export type MenuEntry = { kind: "revert"; label: string } | { kind: "remake"; label: string };

const BACK_LABEL: Partial<Record<ItemStatus, string>> = {
  Served: "Ready <-",
  Ready: "Cooking <-",
  Cooking: "New <-",
};

/**
 * BR23.1, BR23.3, FR3.1: the `..` menu of an item, by status alone: one step back from Cooking, Ready, Served and
 * Remake from Ready, Served. Who may use it is `canOperate` (FR4.2), decided by the caller.
 */
export function itemMenuFor(status: ItemStatus): MenuEntry[] {
  const out: MenuEntry[] = [];
  const back = BACK_LABEL[status];
  if (back) out.push({ kind: "revert", label: back });
  if (status === "Ready" || status === "Served") out.push({ kind: "remake", label: "Remake" });
  return out;
}

/** The column one step back from a status (the target of the revert button). */
export const BACK_COLUMN: Partial<Record<ItemStatus, BoardColumn>> = {
  Served: "Ready",
  Ready: "Cooking",
  Cooking: "New",
};

/** Accessible name and tooltip of the icon-only advance button on a K1 card, e.g. "Move to Ready"; null when there is no next step. */
export function advanceAriaLabel(status: ItemStatus): string | null {
  if (status === "Cancelled") return null;
  const target = NEXT_COLUMN[status];
  return target ? `Move to ${target}` : null;
}

/** Accessible name and tooltip of the icon-only revert button on a K1 card, e.g. "Back to New"; null when there is no step back. */
export function revertAriaLabel(status: ItemStatus): string | null {
  const target = BACK_COLUMN[status];
  return target ? `Back to ${target}` : null;
}

/** Accessible name and tooltip of the icon-only remake button on a K1 card. */
export const REMAKE_ARIA_LABEL = "Remake";

/** A remade item goes back to Cooking (BR23.3), so the remake button wears that status's colour. */
export const REMAKE_TARGET = "Cooking" as const;

/** BR25.1: what the cancel part of the W1 menu offers for an item (Waiter, Manager, SuperAdmin). */
export type CancelAction = "cancel" | "request" | "withdraw" | "requested-label" | null;
export function cancelActionFor(item: OrderItemView): CancelAction {
  if (item.status === "New") return "cancel";
  if (item.status === "Cooking" || item.status === "Ready")
    return item.cancelRequested ? "withdraw" : "request";
  return null;
}

/**
 * FR4.2, FR4.5: the buttons, the drag handle and the menu exist only when the server says this role may operate the
 * board. `null` (not loaded yet) and `false` both give the read-only view.
 */
export function canOperateBoard(canOperate: boolean | null | undefined): boolean {
  return canOperate === true;
}

/** FR4.6: Approve and Reject follow the same switch as every other board action. */
export function canDecideCancel(canOperate: boolean | null | undefined): boolean {
  return canOperate === true;
}

export interface DragPayload {
  kind: "item";
  orderItemId: string;
  fromColumn: BoardColumn;
}

export const columnDropId = (column: BoardColumn) => `col:${column}`;
export function columnOfDropId(id: unknown): BoardColumn | null {
  if (typeof id !== "string" || !id.startsWith("col:")) return null;
  const column = id.slice(4);
  return column === "New" || column === "Cooking" || column === "Ready" || column === "Served"
    ? (column as BoardColumn)
    : null;
}

/** BR26.2: only the column right after the one being dragged from accepts a drop; anything else snaps back. */
export function dropAccepted(payload: DragPayload, overColumn: BoardColumn | null): boolean {
  return overColumn !== null && NEXT_COLUMN[payload.fromColumn] === overColumn;
}

/** FR3.2: the item a drop moves, only while it is still in the column it was dragged from. */
export function dropItems(payload: DragPayload, items: OrderItemView[]): OrderItemView[] {
  return items.filter((i) => i.orderItemId === payload.orderItemId && i.status === payload.fromColumn);
}

/** BR26.4: the in-place message of a refused command, and the current item when the server sent it. */
export function actionError(error: unknown): {
  text: string;
  item?: OrderItemView;
} {
  if (error instanceof ApiError) {
    const item = (error.details as { item?: OrderItemView } | undefined)?.item;
    switch (error.code) {
      case "STATUS_CONFLICT":
        return { text: error.message, ...(item ? { item } : {}) };
      case "CANCEL_REQUEST_CLOSED": {
        const decision = (error.details as { decision?: string } | undefined)?.decision ?? "closed";
        return {
          text: `Request already ${decision}`,
          ...(item ? { item } : {}),
        };
      }
      case "FORBIDDEN":
        return { text: "You don't have access" };
      case "RATE_LIMITED":
        return { text: "Too many actions, please wait" };
      case "SESSION_CLOSED":
        return { text: "This session is closed" };
      default:
        return { text: errorText(error), ...(item ? { item } : {}) };
    }
  }
  return { text: errorText(error) };
}

// ---- ItemActionState (frontend-components): in-place messages that clear themselves after 5 seconds ----

export interface ItemMessage {
  tone: "error" | "info";
  text: string;
}
export interface ItemActionState {
  busyItemId: string | null;
  messages: Record<string, ItemMessage>;
}
export const INITIAL_ACTIONS: ItemActionState = {
  busyItemId: null,
  messages: {},
};
export const MESSAGE_MS = 5000;

export type ItemActionEvent =
  | { type: "busy"; id: string | null }
  | { type: "message"; id: string; message: ItemMessage }
  | { type: "clear"; id: string };

export function itemActionReducer(state: ItemActionState, event: ItemActionEvent): ItemActionState {
  switch (event.type) {
    case "busy":
      return { ...state, busyItemId: event.id };
    case "message":
      return {
        ...state,
        messages: { ...state.messages, [event.id]: event.message },
      };
    case "clear": {
      const { [event.id]: _gone, ...rest } = state.messages;
      return { ...state, messages: rest };
    }
  }
}

// ---- Served column: today in Vietnam time (BR26.3) ----

const VN_OFFSET_MS = 7 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/** 00:00 of the Vietnam day (UTC+7, no daylight saving) that contains `nowMs`, as a UTC millisecond value. */
export function vnDayStartMs(nowMs: number): number {
  return Math.floor((nowMs + VN_OFFSET_MS) / DAY_MS) * DAY_MS - VN_OFFSET_MS;
}

/**
 * FR1.1-FR1.3, FR6.1: the flat list of items per column. An item sits in the column of its own status. New, Cooking and
 * Ready: oldest order first, then `orderItemId` so one order keeps a stable order. Served: only items served today
 * (Vietnam time), latest change first. Rejected: the cancelled items of today (from `cancelled`, plus any cancelled
 * item a ticket still carries), latest change first; a cancelled item is in no other column.
 */
export function boardItems(
  tickets: KitchenTicket[],
  nowMs: number,
  cancelled: readonly OrderItemView[] = [],
): Record<KitchenColumn, OrderItemView[]> {
  const dayStart = vnDayStartMs(nowMs);
  const out: Record<KitchenColumn, OrderItemView[]> = {
    New: [],
    Cooking: [],
    Ready: [],
    Served: [],
    Rejected: [],
  };
  const rejected = new Map<string, OrderItemView>();
  for (const item of cancelled) rejected.set(item.orderItemId, item);
  for (const ticket of tickets) {
    for (const item of ticket.items) {
      if (item.status === "Cancelled") {
        if (!rejected.has(item.orderItemId)) rejected.set(item.orderItemId, item);
        continue;
      }
      if (item.status === "Served" && !(Date.parse(item.statusChangedAt) >= dayStart)) continue;
      out[item.status].push(item);
    }
  }
  for (const item of rejected.values())
    if (item.status === "Cancelled" && Date.parse(item.statusChangedAt) >= dayStart) out.Rejected.push(item);
  const latestFirst = (a: OrderItemView, b: OrderItemView) =>
    b.statusChangedAt.localeCompare(a.statusChangedAt) || a.orderItemId.localeCompare(b.orderItemId);
  for (const column of BOARD_COLUMNS)
    out[column].sort(
      column === "Served"
        ? latestFirst
        : (a, b) => a.orderedAt.localeCompare(b.orderedAt) || a.orderItemId.localeCompare(b.orderItemId),
    );
  out.Rejected.sort(latestFirst);
  return out;
}

/** The items that appeared since `seen` (null on the first render: nothing is "new" yet). */
export function newItems(
  items: OrderItemView[],
  seen: ReadonlySet<string> | null,
): { fresh: OrderItemView[]; all: Set<string> } {
  const all = new Set(items.map((i) => i.orderItemId));
  if (!seen) return { fresh: [], all };
  return { fresh: items.filter((i) => !seen.has(i.orderItemId)), all };
}

// ---- Times on the card (FR7.1) ----

/** HH:MM in Vietnam time (UTC+7) of an ISO instant; an empty string for a missing or unreadable one. Used everywhere K1 shows a clock time. */
export function vnClock(iso: string | null | undefined): string {
  if (!iso) return "";
  const ms = Date.parse(iso);
  return Number.isNaN(ms) ? "" : new Date(ms + VN_OFFSET_MS).toISOString().slice(11, 16);
}

export interface TimeChip {
  kind: "ordered" | "cooking" | "ready" | "served" | "cancelled";
  /** HH:MM, Vietnam time. */
  time: string;
  /** Screen readers and the tooltip only; the chip itself shows no words. */
  label: string;
}

/** FR7.1: the chips of a card, in order: ordered, cooking started, ready; a moment that has not happened (or is unreadable) has none. */
export function timeChips(item: OrderItemView): TimeChip[] {
  const out: TimeChip[] = [];
  const add = (kind: TimeChip["kind"], word: string, iso: string | null | undefined) => {
    const time = vnClock(iso);
    if (time) out.push({ kind, time, label: `${word} ${time}` });
  };
  add("ordered", "Ordered", item.orderedAt);
  add("cooking", "Cooking started", item.cookingStartedAt);
  add("ready", "Ready", item.readyAt);
  // Served and Cancelled have no stamp of their own: for an item in that status, the last status change is that moment.
  if (item.status === "Served") add("served", "Served", item.statusChangedAt);
  if (item.status === "Cancelled") add("cancelled", "Cancelled", item.statusChangedAt);
  return out;
}

// ---- Commands (FR5.1) ----

export type ItemCommandKind = "advance" | "revert" | "remake";

/** The request each card button sends: path and body of `POST /items/{id}/<kind>` (BR6.2: the status and version the card showed). */
export function itemCommandRequest(
  kind: ItemCommandKind,
  item: Pick<OrderItemView, "orderItemId" | "status" | "version">,
): { path: string; body: { expectedStatus: ItemStatus; version: number } } {
  return {
    path: `/items/${item.orderItemId}/${kind}`,
    body: { expectedStatus: item.status, version: item.version },
  };
}

type Send = <T>(method: string, path: string, options?: { body?: unknown }) => Promise<T>;

/** Send one card command to the server (what a button press and a drop both do). `send` is injectable for tests. */
export function sendItemCommand(
  kind: ItemCommandKind,
  item: Pick<OrderItemView, "orderItemId" | "status" | "version">,
  send: Send = api,
): Promise<OrderItemView> {
  const { path, body } = itemCommandRequest(kind, item);
  return send<OrderItemView>("POST", path, { body });
}

/** FR5.1: the Approve / Reject call; `version` is kept for the trace (BR24.7). Null when the item has no pending request. */
export function sendDecision(
  item: Pick<OrderItemView, "version" | "cancelRequest">,
  decision: "approved" | "rejected",
  send: Send = api,
): Promise<unknown> | null {
  const id = item.cancelRequest?.cancelRequestId;
  if (!id) return null;
  return send("POST", `/cancel-requests/${id}/decision`, {
    body: { decision, version: item.version },
  });
}

/**
 * Run one command and then its follow-up with the result. The command is awaited FIRST and unconditionally: the first
 * build wrote `onDone?.(await call())`, and optional chaining skips the arguments when `onDone` is undefined, so
 * Advance and Remake (which pass no follow-up) never sent anything.
 */
export async function runCommand<T>(call: () => Promise<T>, onDone?: (result: T) => void): Promise<T> {
  const result = await call();
  onDone?.(result);
  return result;
}

// ---- "Rejected today" column: show or hide, remembered on this device (FR6.2) ----

export const REJECTED_COLUMN_KEY = "kitchen.rejectedColumn.visible";

type StorageLike = Pick<Storage, "getItem" | "setItem">;
function storageOrNull(): StorageLike | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null; // SSR, or a browser that blocks storage
  }
}

/** The remembered choice; shown unless the device said "0". Safe without storage. */
export function readRejectedVisible(storage: StorageLike | null = storageOrNull()): boolean {
  try {
    return storage?.getItem(REJECTED_COLUMN_KEY) !== "0";
  } catch {
    return true;
  }
}

/** Remember the choice; a missing or full storage is ignored (the choice then lasts until the page closes). */
export function writeRejectedVisible(visible: boolean, storage: StorageLike | null = storageOrNull()): void {
  try {
    storage?.setItem(REJECTED_COLUMN_KEY, visible ? "1" : "0");
  } catch {
    // nothing to do
  }
}
