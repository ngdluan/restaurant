import type { OrderItemView } from "@app/contracts";
import { Badge, Button } from "@app/ui";
import { useDraggable } from "@dnd-kit/core";
import { ArrowLeft, ArrowRight, RotateCcw } from "lucide-react";
import {
  ADVANCE_LABEL,
  advanceAriaLabel,
  BACK_COLUMN,
  canDecideCancel,
  canOperateBoard,
  type DragPayload,
  type ItemMessage,
  itemMenuFor,
  NEXT_COLUMN,
  REMAKE_ARIA_LABEL,
  REMAKE_TARGET,
  revertAriaLabel,
  timeChips,
  vnClock,
} from "../../lib/kitchen.ts";
import { decisionText } from "../orders-view.tsx";
import { StatusIconBadge, statusButtonClass, statusChipClass } from "./StatusIconBadge.tsx";

export interface KitchenItemCardProps {
  item: OrderItemView;
  /** The server's answer for the signed-in role (FR4.2); `null` while it is loading. */
  canOperate: boolean | null;
  busy: boolean;
  message?: ItemMessage;
  /** True for 5 seconds after the item arrived (glow ring; the text is announced elsewhere). */
  fresh?: boolean;
  /** The "Rejected today" column: the same card, muted, with no grip and no buttons (FR6.1). */
  readOnly?: boolean;
  onAdvance: (item: OrderItemView) => void;
  onRevert: (item: OrderItemView) => void;
  onRemake: (item: OrderItemView) => void;
  onDecide: (item: OrderItemView, decision: "approved" | "rejected") => void;
}

const CHIP_STATUS = {
  ordered: "New",
  cooking: "Cooking",
  ready: "Ready",
  served: "Served",
  cancelled: "Cancelled",
} as const;

/** FR7.1: ordered, cooking-started and ready times as bare HH:MM chips in the colour of their status; no words on screen. */
function TimeChips({ item }: { item: OrderItemView }) {
  const chips = timeChips(item);
  if (chips.length === 0) return null;
  return (
    <div className="flex flex-wrap items-center gap-1" data-testid={`k1-times-${item.orderItemId}`}>
      {chips.map((chip) => (
        <span
          key={chip.kind}
          title={chip.label}
          aria-label={chip.label}
          role="img"
          className={`rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums ${statusChipClass(CHIP_STATUS[chip.kind])}`}
          data-testid={`k1-time-${chip.kind}-${item.orderItemId}`}
        >
          {chip.time}
        </span>
      ))}
    </div>
  );
}

/** Shown when the dish has no photo (FR2.5); the status badge stays on its corner. */
function PhotoPlaceholder({ itemId }: { itemId: string }) {
  return (
    <div
      className="flex h-full w-full items-center justify-center rounded-lg bg-muted text-slate-500"
      data-testid={`k1-photo-placeholder-${itemId}`}
    >
      <svg
        viewBox="0 0 24 24"
        width="32"
        height="32"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M4 14h16a8 8 0 0 1-16 0zM2 14h20M9 6c0 1.5 1 1.5 1 3M14 6c0 1.5 1 1.5 1 3" />
      </svg>
    </div>
  );
}

/**
 * One item on K1 (FR2.1-FR2.6): the table label absolute in the top left corner of the card; the drag grip on the far left, outside the photo; then the
 * photo with its status badge; on the right the name and quantity with TAKE AWAY and Remade, the time chips, then note and cancel request, then
 * every button that applies (FR5.2). The grip is the keyboard-focusable drag handle; the buttons are the full alternative (NFR10.5). While a cancel
 * request is pending the card is locked: no drag, no grip, only Approve and Reject (FR5.3).
 */
export function KitchenItemCard(p: KitchenItemCardProps) {
  const { item } = p;
  const readOnly = p.readOnly === true || item.status === "Cancelled";
  const operate = canOperateBoard(p.canOperate) && !readOnly;
  const next = ADVANCE_LABEL[item.status];
  const request = item.cancelRequested ? item.cancelRequest : undefined;
  const locked = request !== undefined; // FR5.3
  const extras = itemMenuFor(item.status);
  const revertLabel = extras.some((e) => e.kind === "revert") ? revertAriaLabel(item.status) : null;
  const canRemake = extras.some((e) => e.kind === "remake");
  const advanceLabel = advanceAriaLabel(item.status);
  // Each button wears the colour of the status it moves the item to.
  const revertTarget = revertLabel ? (BACK_COLUMN[item.status] ?? null) : null;
  const advanceTarget = advanceLabel && item.status !== "Cancelled" ? NEXT_COLUMN[item.status] : null;
  const payload: DragPayload = {
    kind: "item",
    orderItemId: item.orderItemId,
    fromColumn: item.status === "Cancelled" ? "New" : item.status,
  };
  const drag = useDraggable({
    id: `item:${item.orderItemId}`,
    data: payload,
    disabled: !operate || !next || locked,
  });
  const lastDecision = decisionText(item);
  return (
    <li
      ref={drag.setNodeRef}
      style={
        drag.transform
          ? { transform: `translate3d(${drag.transform.x}px, ${drag.transform.y}px, 0)`, zIndex: 20 }
          : undefined
      }
      className={`relative flex gap-3 rounded-lg border border-border bg-background px-2 pb-2 pt-7 ${p.fresh ? "ring-4 ring-primary" : ""} ${readOnly ? "opacity-60" : ""} ${drag.isDragging ? "opacity-70 shadow-lg" : ""}`}
      data-testid={`k1-item-${item.orderItemId}`}
      data-fresh={p.fresh ? "true" : undefined}
      data-locked={locked ? "true" : undefined}
    >
      {operate && next && !locked ? (
        <button
          type="button"
          ref={drag.setActivatorNodeRef}
          {...drag.listeners}
          {...drag.attributes}
          aria-label={`Drag ${item.dishName}`}
          className="-mb-2 -ml-2 flex w-9 shrink-0 cursor-grab touch-none items-center justify-center rounded-l-lg text-xl text-slate-500 hover:bg-muted"
          data-testid={`k1-grip-${item.orderItemId}`}
        >
          ⠿
        </button>
      ) : null}
      <div className="relative h-20 w-20 shrink-0" data-testid={`k1-photo-${item.orderItemId}`}>
        {item.imageUrl ? (
          <img
            src={item.imageUrl}
            alt={item.dishName}
            loading="lazy"
            className="h-full w-full rounded-lg object-cover"
          />
        ) : (
          <PhotoPlaceholder itemId={item.orderItemId} />
        )}
        <StatusIconBadge
          status={item.status}
          cancelRequested={item.cancelRequested}
          className="absolute -right-2 -top-2"
          testId={`k1-status-${item.orderItemId}`}
        />
      </div>
      <span
        className="absolute left-0 top-0 max-w-full truncate rounded-br-lg rounded-tl-lg bg-slate-800 px-2 py-1 text-xs font-bold text-white"
        data-testid={`k1-label-${item.orderItemId}`}
      >
        {item.ticketLabel}
      </span>
      <div className="relative flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex items-start justify-between gap-2">
          <p className="min-w-0 break-words text-xl font-semibold">
            {item.quantity} × {item.dishName}
          </p>
          <div className="flex shrink-0 flex-col items-end gap-1">
            {item.takeAway ? <Badge tone="new">TAKE AWAY</Badge> : null}
            {item.remakeCount > 0 ? <Badge tone="cooking">Remade ×{item.remakeCount}</Badge> : null}
          </div>
        </div>
        <TimeChips item={item} />
        {item.note ? <p className="text-sm text-slate-600">Note: {item.note}</p> : null}
        {request ? (
          <div
            className="rounded-lg bg-amber-50 p-2 text-sm text-amber-900"
            data-testid={`k1-cancel-${item.orderItemId}`}
          >
            <p className="font-bold">Cancel requested</p>
            <p>
              By {request.requestedByLabel} at {vnClock(request.requestedAt)}
            </p>
            {request.note ? <p>Note: {request.note}</p> : null}
          </div>
        ) : lastDecision ? (
          <p className="text-sm text-slate-600" data-testid={`k1-last-${item.orderItemId}`}>
            {lastDecision}
          </p>
        ) : null}
        {operate ? (
          <div
            className="flex w-full flex-wrap items-center justify-end gap-2"
            data-testid={`k1-actions-${item.orderItemId}`}
          >
            {locked ? (
              canDecideCancel(p.canOperate) ? (
                <>
                  <Button
                    variant="danger"
                    disabled={p.busy}
                    onClick={() => p.onDecide(item, "approved")}
                    data-testid={`k1-approve-${item.orderItemId}`}
                  >
                    Approve
                  </Button>
                  <Button
                    variant="outline"
                    disabled={p.busy}
                    onClick={() => p.onDecide(item, "rejected")}
                    data-testid={`k1-reject-${item.orderItemId}`}
                  >
                    Reject
                  </Button>
                </>
              ) : null
            ) : (
              <>
                {revertLabel ? (
                  <Button
                    size="icon"
                    className={revertTarget ? statusButtonClass(revertTarget) : undefined}
                    disabled={p.busy}
                    onClick={() => p.onRevert(item)}
                    aria-label={revertLabel}
                    title={revertLabel}
                    data-testid={`k1-revert-${item.orderItemId}`}
                  >
                    <ArrowLeft aria-hidden="true" className="h-5 w-5" />
                  </Button>
                ) : null}
                {next && advanceLabel ? (
                  <Button
                    size="icon"
                    className={advanceTarget ? statusButtonClass(advanceTarget) : undefined}
                    onClick={() => p.onAdvance(item)}
                    disabled={p.busy}
                    aria-label={advanceLabel}
                    title={advanceLabel}
                    data-testid={`k1-advance-${item.orderItemId}`}
                  >
                    <ArrowRight aria-hidden="true" className="h-5 w-5" />
                  </Button>
                ) : null}
                {canRemake ? (
                  <Button
                    size="icon"
                    className={statusButtonClass(REMAKE_TARGET)}
                    disabled={p.busy}
                    onClick={() => p.onRemake(item)}
                    aria-label={REMAKE_ARIA_LABEL}
                    title={REMAKE_ARIA_LABEL}
                    data-testid={`k1-remake-${item.orderItemId}`}
                  >
                    <RotateCcw aria-hidden="true" className="h-5 w-5" />
                  </Button>
                ) : null}
              </>
            )}
          </div>
        ) : null}
        {p.message ? (
          <p
            role={p.message.tone === "error" ? "alert" : "status"}
            className={p.message.tone === "error" ? "text-sm text-rose-800" : "text-sm text-sky-900"}
            data-testid={`k1-message-${item.orderItemId}`}
          >
            {p.message.text}
          </p>
        ) : null}
      </div>
    </li>
  );
}
