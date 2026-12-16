import type { Cart, CartLine } from "@app/contracts";
import { ACTION_ICONS, Banner, Button, Card, Dialog, formatMoney, IconButton, Input } from "@app/ui";
import { type ReactNode, useState } from "react";

export interface CartViewProps {
  cart: Cart | undefined;
  /** This device's own label ("Guest 2"); a line added by it reads "You". */
  myLabel: string | null;
  /** Dish ids the server (or the availability stream) says cannot be ordered now. */
  unavailable: ReadonlySet<string>;
  /** Short message shown on one line ("This item was removed by another device"). */
  lineNotice: Readonly<Record<string, string>>;
  flashed: ReadonlySet<string>;
  error: string | null;
  /** "Cart changed, please review", shown right above the Send button. */
  warning: string | null;
  sending: boolean;
  /** The confirm box of "Send": its item count is frozen when it was opened (BR22.3). */
  confirming: { count: number } | null;
  /** The line a "-" on quantity 1 asks to remove. */
  removing: CartLine | null;
  onMinus: (line: CartLine) => void;
  onPlus: (line: CartLine) => void;
  onNote: (line: CartLine, note: string) => void;
  onRemove: (line: CartLine) => void;
  onRemoveUnavailable: () => void;
  onAskSend: () => void;
  onConfirmSend: () => void;
  onCloseConfirm: () => void;
  onConfirmRemove: () => void;
  onCloseRemove: () => void;
  /** U7: the "Often ordered together" block, drawn above the total; the panel decides whether there is one. */
  suggestions?: ReactNode;
}

/** BR22.3: "Added by Guest 2", "You" for this device's own lines, "Added by Waiter" for staff. */
export function addedByText(line: CartLine, myLabel: string | null): string {
  if (line.addedBy.kind === "device" && myLabel !== null && line.addedBy.label === myLabel) return "You";
  return `Added by ${line.addedBy.label}`;
}

interface CartLineCardProps {
  line: CartLine;
  /** The cart version: a new one (another device edited the line) resets the note box. */
  version: number;
  myLabel: string | null;
  gone: boolean;
  notice: string | undefined;
  flashed: boolean;
  onMinus: (line: CartLine) => void;
  onPlus: (line: CartLine) => void;
  onNote: (line: CartLine, note: string) => void;
  onRemove: (line: CartLine) => void;
}

/**
 * One cart line. Top row: the dish name and the trash icon. Middle: who added it and the note. Bottom: the
 * quantity stepper on the left and the line price on the right, which never wraps (FR2). The note box stays
 * hidden until "Add note" (or "Edit") is pressed (FR2.4, FR2.5).
 */
function CartLineCard({
  line,
  version,
  myLabel,
  gone,
  notice,
  flashed,
  onMinus,
  onPlus,
  onNote,
  onRemove,
}: CartLineCardProps) {
  const [editingNote, setEditingNote] = useState(false);
  const id = line.cartLineId;
  return (
    <Card
      className={["flex flex-col gap-3", gone ? "border-danger" : "", flashed ? "bg-amber-50" : ""].join(" ")}
      data-testid={`c3-line-${id}`}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="min-w-0 break-words text-base font-bold">{line.dishName}</span>
        <IconButton
          icon={ACTION_ICONS.delete.icon}
          label={`Remove ${line.dishName}`}
          onClick={() => onRemove(line)}
          className="-mr-2 -mt-2 shrink-0 text-slate-600"
          data-testid={`c3-remove-${id}`}
        />
      </div>
      <p className="-mt-2 text-sm text-slate-600" data-testid={`c3-added-${id}`}>
        {addedByText(line, myLabel)}
      </p>
      {gone ? (
        <p className="text-sm font-semibold text-danger" data-testid={`c3-gone-${id}`}>
          No longer available — remove to send
        </p>
      ) : null}
      {notice ? (
        <p className="text-sm font-semibold" role="status" data-testid={`c3-notice-${id}`}>
          {notice}
        </p>
      ) : null}
      {editingNote ? (
        <Input
          key={`${id}-${version}`}
          autoFocus
          defaultValue={line.note}
          maxLength={200}
          placeholder="Note for the kitchen"
          aria-label={`Note for ${line.dishName}`}
          onBlur={(e) => {
            if (e.target.value !== line.note) onNote(line, e.target.value);
            setEditingNote(false);
          }}
          data-testid={`c3-note-${id}`}
        />
      ) : line.note ? (
        <p className="flex items-start gap-2 text-sm" data-testid={`c3-note-text-${id}`}>
          <span className="min-w-0 flex-1 break-words text-slate-700">Note: {line.note}</span>
          <Button
            variant="ghost"
            className="-my-2 min-h-11 shrink-0 px-2 text-primary"
            aria-label={`Edit note for ${line.dishName}`}
            onClick={() => setEditingNote(true)}
            data-testid={`c3-edit-note-${id}`}
          >
            Edit
          </Button>
        </p>
      ) : (
        <Button
          variant="ghost"
          className="-ml-3 self-start text-slate-600"
          aria-label={`Add note for ${line.dishName}`}
          onClick={() => setEditingNote(true)}
          data-testid={`c3-add-note-${id}`}
        >
          Add note
        </Button>
      )}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="icon"
            className="rounded-full text-lg"
            aria-label={`Fewer ${line.dishName}`}
            onClick={() => onMinus(line)}
            data-testid={`c3-minus-${id}`}
          >
            -
          </Button>
          <span className="min-w-8 text-center text-lg font-bold tabular-nums" data-testid={`c3-qty-${id}`}>
            {line.quantity}
          </span>
          <Button
            variant="outline"
            size="icon"
            className="rounded-full text-lg"
            aria-label={`More ${line.dishName}`}
            disabled={line.quantity >= 20}
            onClick={() => onPlus(line)}
            data-testid={`c3-plus-${id}`}
          >
            +
          </Button>
        </div>
        <span
          className="shrink-0 whitespace-nowrap text-lg font-extrabold tabular-nums text-primary"
          data-testid={`c3-price-${id}`}
        >
          {formatMoney(line.unitPrice * line.quantity)}
        </span>
      </div>
    </Card>
  );
}

/** C3 (presentational): every line editable and removable, the adder, the unavailable marks and the send box. */
export function CartView(p: CartViewProps) {
  const cart = p.cart;
  const total = cart?.lines.reduce((sum, l) => sum + l.unitPrice * l.quantity, 0) ?? 0;
  const count = cart?.lines.reduce((n, l) => n + l.quantity, 0) ?? 0;
  const blocked = cart?.lines.some((l) => p.unavailable.has(l.dishId)) ?? false;
  return (
    <section aria-label="Cart" className="flex flex-col gap-3" data-testid="cart-view">
      {!cart ? <p>Loading...</p> : null}
      {cart && cart.lines.length === 0 ? (
        <p data-testid="c3-empty">The cart is empty. Add something from the menu.</p>
      ) : null}
      {p.error ? (
        <Banner tone="error" data-testid="c3-error">
          {p.error}
        </Banner>
      ) : null}
      <ul className="flex flex-col gap-3" data-testid="c3-lines">
        {cart?.lines.map((line) => {
          const gone = p.unavailable.has(line.dishId);
          const notice = p.lineNotice[line.cartLineId];
          return (
            <li key={line.cartLineId}>
              <CartLineCard
                line={line}
                version={cart.version}
                myLabel={p.myLabel}
                gone={gone}
                notice={notice}
                flashed={p.flashed.has(line.cartLineId)}
                onMinus={p.onMinus}
                onPlus={p.onPlus}
                onNote={p.onNote}
                onRemove={p.onRemove}
              />
            </li>
          );
        })}
      </ul>
      {cart && cart.lines.length > 0 ? p.suggestions : null}
      {cart && cart.lines.length > 0 ? (
        <Card className="flex flex-col gap-3">
          <div className="flex justify-between text-lg font-bold">
            <span>Total</span>
            <span className="tabular-nums" data-testid="c3-total">
              {formatMoney(total)}
            </span>
          </div>
          {p.warning ? (
            <Banner tone="warning" data-testid="c3-warning">
              {p.warning}
            </Banner>
          ) : null}
          {blocked ? (
            <Button variant="outline" onClick={p.onRemoveUnavailable} data-testid="c3-remove-unavailable">
              Remove unavailable items
            </Button>
          ) : null}
          <Button size="lg" onClick={p.onAskSend} disabled={p.sending || blocked} data-testid="c3-send">
            {p.sending ? "Sending..." : "Send order"}
          </Button>
        </Card>
      ) : null}
      {p.confirming ? (
        <Dialog
          open
          title={`Send ${p.confirming.count} items to the kitchen?`}
          onDismiss={p.onCloseConfirm}
          data-testid="c3-confirm"
        >
          <div className="flex flex-col gap-2">
            <Button size="lg" onClick={p.onConfirmSend} disabled={p.sending} data-testid="c3-confirm-send">
              {p.sending ? "Sending..." : "Send"}
            </Button>
            <Button variant="outline" onClick={p.onCloseConfirm} data-testid="c3-confirm-back">
              Back
            </Button>
          </div>
        </Dialog>
      ) : null}
      {p.removing ? (
        <Dialog
          open
          title={`Remove ${p.removing.dishName}?`}
          onDismiss={p.onCloseRemove}
          data-testid="c3-remove-confirm"
        >
          <div className="flex flex-col gap-2">
            <Button variant="danger" onClick={p.onConfirmRemove} data-testid="c3-remove-yes">
              Remove
            </Button>
            <Button variant="outline" onClick={p.onCloseRemove} data-testid="c3-remove-no">
              Keep
            </Button>
          </div>
        </Dialog>
      ) : null}
      <span className="sr-only" data-testid="c3-count">
        {count}
      </span>
    </section>
  );
}
