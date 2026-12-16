import type { OrderItemView } from "@app/contracts";
import {
  ACTION_ICONS,
  Banner,
  Button,
  Card,
  Dialog,
  formatMoney,
  IconButton,
  StatusBadge,
  Textarea,
} from "@app/ui";
import { subtotalOf } from "../realtime/merge.ts";

export interface OrdersViewProps {
  items: OrderItemView[] | null;
  /** This device's own label, to tell whether a pending request is its own (BR22.4). */
  myLabel: string | null;
  /** A message on one item ("This item is already Ready"). */
  itemNotice: Readonly<Record<string, string>>;
  flashed: ReadonlySet<string>;
  busy: string | null;
  error: string | null;
  flash: string | null;
  /** The open dialog, if any: confirm a plain cancel of a New item, or write a cancel request. */
  dialog: { kind: "cancel" | "request"; item: OrderItemView } | null;
  note: string;
  onNote: (note: string) => void;
  onAskCancel: (item: OrderItemView) => void;
  onAskRequest: (item: OrderItemView) => void;
  onWithdraw: (item: OrderItemView) => void;
  onConfirmCancel: () => void;
  onConfirmRequest: () => void;
  onCloseDialog: () => void;
}

/** BR5.3: not-served items oldest first, Served items last. */
export function sortHistory(items: OrderItemView[]): OrderItemView[] {
  const rank = (i: OrderItemView) => (i.status === "Served" ? 1 : 0);
  return [...items].sort(
    (a, b) =>
      rank(a) - rank(b) ||
      a.orderedAt.localeCompare(b.orderedAt) ||
      a.orderItemId.localeCompare(b.orderItemId),
  );
}

/** What the item shows after a decision of the kitchen or a withdrawal (AC3.4.6). */
export function decisionText(item: OrderItemView): string | null {
  if (item.cancelRequested) return null;
  if (item.lastCancelDecision === "rejected") return "Cancel rejected by kitchen";
  if (item.lastCancelDecision === "withdrawn") return "Cancel request withdrawn";
  return null;
}

/** C4 (presentational): status per item and the actions that fit it (BR22.4). */
export function OrdersView(p: OrdersViewProps) {
  const items = p.items ? sortHistory(p.items) : null;
  const note = p.note;
  return (
    <section aria-label="Orders" className="flex flex-col gap-3" data-testid="orders-view">
      {p.flash ? (
        <Banner tone="info" data-testid="c4-flash">
          {p.flash}
        </Banner>
      ) : null}
      {!items ? <p>Loading...</p> : null}
      {items && items.length === 0 ? <p data-testid="c4-empty">Nothing ordered yet.</p> : null}
      {p.error ? (
        <Banner tone="error" data-testid="c4-error">
          {p.error}
        </Banner>
      ) : null}
      <ul className="flex flex-col gap-3" data-testid="c4-items" aria-live="polite">
        {items?.map((item) => {
          const cr = item.cancelRequest;
          const mine =
            item.cancelRequested &&
            cr !== undefined &&
            p.myLabel !== null &&
            cr.requestedByLabel === p.myLabel;
          const decision = decisionText(item);
          const notice = p.itemNotice[item.orderItemId];
          const working = p.busy === item.orderItemId;
          return (
            <li key={item.orderItemId}>
              <Card
                className={[
                  "relative flex flex-col gap-3 rounded-2xl p-4 shadow-md",
                  p.flashed.has(item.orderItemId) ? "bg-amber-50" : "",
                ].join(" ")}
                data-testid={`c4-item-${item.orderItemId}`}
              >
                {item.status === "New" ? (
                  <IconButton
                    variant="ghost"
                    icon={ACTION_ICONS.cancel.icon}
                    label={`${ACTION_ICONS.cancel.label} ${item.dishName}`}
                    onClick={() => p.onAskCancel(item)}
                    disabled={working}
                    className="absolute right-2 top-2 min-h-7 w-7 rounded-full bg-muted p-0 text-slate-600 before:absolute before:-inset-2 before:content-['']"
                    data-testid={`c4-cancel-${item.orderItemId}`}
                  />
                ) : null}
                <div className={item.status === "New" ? "min-w-0 pr-9" : "min-w-0"}>
                  <p className="break-words text-base font-bold">
                    {item.quantity} × {item.dishName}
                  </p>
                  {item.note ? <p className="mt-0.5 text-sm text-slate-600">Note: {item.note}</p> : null}
                </div>
                <div className="flex items-center justify-between gap-3">
                  <StatusBadge status={item.status} />
                  <span className="whitespace-nowrap text-lg font-extrabold tabular-nums text-primary">
                    {formatMoney(item.unitPrice * item.quantity)}
                  </span>
                </div>
                {(item.status === "Cooking" || item.status === "Ready") && !item.cancelRequested ? (
                  <IconButton
                    variant="outline"
                    showLabel
                    icon={ACTION_ICONS["request-cancel"].icon}
                    label={ACTION_ICONS["request-cancel"].label}
                    onClick={() => p.onAskRequest(item)}
                    disabled={working}
                    className="self-start"
                    data-testid={`c4-request-${item.orderItemId}`}
                  />
                ) : null}
                {item.cancelRequested ? (
                  <div className="flex flex-col gap-1" data-testid={`c4-pending-${item.orderItemId}`}>
                    <p className="font-semibold">Cancel requested</p>
                    {cr ? <p className="text-sm text-slate-600">Requested by {cr.requestedByLabel}</p> : null}
                    {cr?.note ? <p className="text-sm text-slate-600">Note: {cr.note}</p> : null}
                    {mine ? (
                      <IconButton
                        variant="outline"
                        showLabel
                        icon={ACTION_ICONS.withdraw.icon}
                        label={ACTION_ICONS.withdraw.label}
                        onClick={() => p.onWithdraw(item)}
                        disabled={working}
                        data-testid={`c4-withdraw-${item.orderItemId}`}
                      />
                    ) : null}
                  </div>
                ) : null}
                {decision ? (
                  <p className="text-sm font-semibold" data-testid={`c4-decision-${item.orderItemId}`}>
                    {decision}
                  </p>
                ) : null}
                {notice ? (
                  <p
                    className="text-sm font-semibold"
                    role="status"
                    data-testid={`c4-notice-${item.orderItemId}`}
                  >
                    {notice}
                  </p>
                ) : null}
              </Card>
            </li>
          );
        })}
      </ul>
      {items && items.length > 0 ? (
        <Card className="flex justify-between text-lg font-bold">
          <span>Subtotal</span>
          <span className="tabular-nums" data-testid="c4-subtotal">
            {formatMoney(subtotalOf(items))}
          </span>
        </Card>
      ) : null}
      {p.dialog?.kind === "cancel" ? (
        <Dialog
          open
          title={`Cancel ${p.dialog.item.dishName} x${p.dialog.item.quantity}?`}
          onDismiss={p.onCloseDialog}
          data-testid="c4-cancel-dialog"
        >
          <div className="flex flex-col gap-2">
            <Button
              variant="danger"
              onClick={p.onConfirmCancel}
              disabled={p.busy !== null}
              data-testid="c4-cancel-yes"
            >
              {p.busy !== null ? "Cancelling..." : "Cancel item"}
            </Button>
            <Button variant="outline" onClick={p.onCloseDialog} data-testid="c4-cancel-no">
              Keep item
            </Button>
          </div>
        </Dialog>
      ) : null}
      {p.dialog?.kind === "request" ? (
        <Dialog
          open
          title={`Request cancel: ${p.dialog.item.dishName} x${p.dialog.item.quantity}`}
          onDismiss={p.onCloseDialog}
          data-testid="c4-request-dialog"
        >
          <div className="flex flex-col gap-2">
            <label htmlFor="c4-request-note" className="text-sm font-semibold">
              Note for the kitchen (optional)
            </label>
            <Textarea
              id="c4-request-note"
              value={note}
              maxLength={200}
              onChange={(e) => p.onNote(e.target.value)}
              data-testid="c4-request-note"
            />
            <p className="text-right text-sm tabular-nums" data-testid="c4-request-count">
              {note.length}/200
            </p>
            <Button onClick={p.onConfirmRequest} disabled={p.busy !== null} data-testid="c4-request-send">
              {p.busy !== null ? "Sending..." : "Send request"}
            </Button>
            <Button variant="outline" onClick={p.onCloseDialog} data-testid="c4-request-keep">
              Keep item
            </Button>
          </div>
        </Dialog>
      ) : null}
    </section>
  );
}
