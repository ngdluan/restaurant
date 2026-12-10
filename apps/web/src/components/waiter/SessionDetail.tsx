import type { OrderItemView, Role } from "@app/contracts";
import { Badge, Button, Dialog, StatusBadge, Textarea } from "@app/ui";
import { cancelActionFor, type ItemMessage } from "../../lib/kitchen.ts";
import { CANCEL_NOTE_MAX, canCancelFromW1, canMarkServed, noteCounter } from "../../lib/waiter.ts";
import { ItemMenu } from "../kitchen/ItemMenu.tsx";
import { decisionText, sortHistory } from "../orders-view.tsx";

export type W1Dialog = { kind: "cancel" | "request"; item: OrderItemView } | null;

export interface SessionDetailProps {
  items: OrderItemView[] | null;
  role: Role;
  /** The server's answer for the signed-in role (FR4.2): the `..` menu (Back, Remake) shows only when true. */
  canOperate: boolean | null;
  busyId: string | null;
  messages: Record<string, ItemMessage>;
  dialog: W1Dialog;
  note: string;
  onNote: (note: string) => void;
  onServe: (item: OrderItemView) => void;
  onAskCancel: (item: OrderItemView) => void;
  onAskRequest: (item: OrderItemView) => void;
  onWithdraw: (item: OrderItemView) => void;
  onRevert: (item: OrderItemView) => void;
  onRemake: (item: OrderItemView) => void;
  onConfirmCancel: () => void;
  onConfirmRequest: () => void;
  onCloseDialog: () => void;
}

/**
 * The items of one open session on W1 (BR25.1, BR26.7): the action that fits each item and role. New: Cancel item.
 * Cooking and Ready: Request cancel, or Withdraw while one is pending. Served: Back to Ready and Remake (Waiter).
 * Texts of guests and staff are shown as text only (NFR6.33).
 */
export function SessionDetail(p: SessionDetailProps) {
  const items = p.items ? sortHistory(p.items) : null;
  const cancelAllowed = canCancelFromW1(p.role);
  return (
    <section aria-label="Session items" className="flex flex-col gap-2" data-testid="w1-detail">
      {!items ? <p>Loading...</p> : null}
      {items && items.length === 0 ? <p data-testid="w1-detail-empty">Nothing ordered yet.</p> : null}
      <ul className="flex flex-col gap-2">
        {items?.map((item) => {
          const action = cancelAllowed ? cancelActionFor(item) : null;
          const decided = decisionText(item);
          const message = p.messages[item.orderItemId];
          return (
            <li
              key={item.orderItemId}
              className="flex flex-col gap-1 rounded-lg border border-border bg-background p-2"
              data-testid={`w1-item-${item.orderItemId}`}
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="min-w-0 flex-1 text-lg font-semibold">
                  {item.quantity} × {item.dishName}
                </span>
                <StatusBadge status={item.status} />
                {item.remakeCount > 0 ? <Badge tone="cooking">Remade ×{item.remakeCount}</Badge> : null}
                {item.cancelRequested ? <Badge tone="cancelled">Cancel requested</Badge> : null}
                {item.status === "Ready" && canMarkServed(p.role) ? (
                  <Button
                    onClick={() => p.onServe(item)}
                    disabled={p.busyId === item.orderItemId}
                    data-testid={`w1-item-serve-${item.orderItemId}`}
                  >
                    Mark served
                  </Button>
                ) : null}
                {action === "cancel" ? (
                  <Button
                    variant="outline"
                    onClick={() => p.onAskCancel(item)}
                    disabled={p.busyId === item.orderItemId}
                    data-testid={`w1-cancel-${item.orderItemId}`}
                  >
                    Cancel item
                  </Button>
                ) : null}
                {action === "request" ? (
                  <Button
                    variant="outline"
                    onClick={() => p.onAskRequest(item)}
                    disabled={p.busyId === item.orderItemId}
                    data-testid={`w1-request-${item.orderItemId}`}
                  >
                    Request cancel
                  </Button>
                ) : null}
                {action === "withdraw" ? (
                  <Button
                    variant="outline"
                    onClick={() => p.onWithdraw(item)}
                    disabled={p.busyId === item.orderItemId}
                    data-testid={`w1-withdraw-${item.orderItemId}`}
                  >
                    Withdraw cancel request
                  </Button>
                ) : null}
                <ItemMenu
                  itemId={item.orderItemId}
                  dishName={item.dishName}
                  canOperate={p.canOperate === true}
                  status={item.status}
                  disabled={p.busyId === item.orderItemId}
                  onRevert={() => p.onRevert(item)}
                  onRemake={() => p.onRemake(item)}
                />
              </div>
              {item.note ? <p className="text-sm text-slate-600">Note: {item.note}</p> : null}
              {item.cancelRequest?.note ? (
                <p className="text-sm text-slate-600">Cancel note: {item.cancelRequest.note}</p>
              ) : null}
              {decided ? <p className="text-sm text-slate-600">{decided}</p> : null}
              {message ? (
                <p
                  role={message.tone === "error" ? "alert" : "status"}
                  className={message.tone === "error" ? "text-sm text-rose-800" : "text-sm text-sky-900"}
                  data-testid={`w1-message-${item.orderItemId}`}
                >
                  {message.text}
                </p>
              ) : null}
            </li>
          );
        })}
      </ul>
      {p.dialog?.kind === "cancel" ? (
        <Dialog open title={`Cancel ${p.dialog.item.dishName}?`} data-testid="w1-cancel-dialog">
          <p className="mb-4 text-sm">This item has not been started. It will be removed and not charged.</p>
          <div className="flex justify-end gap-2">
            <Button variant="outline" autoFocus onClick={p.onCloseDialog} data-testid="w1-cancel-keep">
              Keep
            </Button>
            <Button variant="danger" onClick={p.onConfirmCancel} data-testid="w1-cancel-confirm">
              Cancel item
            </Button>
          </div>
        </Dialog>
      ) : null}
      {p.dialog?.kind === "request" ? (
        <Dialog
          open
          title={`Ask the kitchen to cancel ${p.dialog.item.dishName}?`}
          data-testid="w1-request-dialog"
        >
          <label htmlFor="w1-request-note" className="mb-1 block text-sm font-medium">
            Note (optional)
          </label>
          <Textarea
            id="w1-request-note"
            value={p.note}
            maxLength={CANCEL_NOTE_MAX}
            onChange={(e) => p.onNote(e.target.value)}
            data-testid="w1-request-note"
          />
          <p className="mb-4 text-right text-xs text-slate-600" data-testid="w1-request-count">
            {noteCounter(p.note)}
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="outline" autoFocus onClick={p.onCloseDialog} data-testid="w1-request-keep">
              Keep
            </Button>
            <Button onClick={p.onConfirmRequest} data-testid="w1-request-confirm">
              Send request
            </Button>
          </div>
        </Dialog>
      ) : null}
    </section>
  );
}
