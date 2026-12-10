import type { Cart, CartLine } from "@app/contracts";
import { Banner, Button, Card, Dialog, formatMoney, Input } from "@app/ui";
import type { ReactNode } from "react";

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
              <Card
                className={[
                  "flex flex-col gap-2",
                  gone ? "border-danger" : "",
                  p.flashed.has(line.cartLineId) ? "bg-amber-50" : "",
                ].join(" ")}
                data-testid={`c3-line-${line.cartLineId}`}
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-bold">{line.dishName}</span>
                  <span className="tabular-nums">{formatMoney(line.unitPrice * line.quantity)}</span>
                </div>
                <p className="text-sm text-slate-600" data-testid={`c3-added-${line.cartLineId}`}>
                  {addedByText(line, p.myLabel)}
                </p>
                {gone ? (
                  <p className="text-sm font-semibold text-danger" data-testid={`c3-gone-${line.cartLineId}`}>
                    No longer available — remove to send
                  </p>
                ) : null}
                {notice ? (
                  <p
                    className="text-sm font-semibold"
                    role="status"
                    data-testid={`c3-notice-${line.cartLineId}`}
                  >
                    {notice}
                  </p>
                ) : null}
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="icon"
                    aria-label={`Fewer ${line.dishName}`}
                    onClick={() => p.onMinus(line)}
                    data-testid={`c3-minus-${line.cartLineId}`}
                  >
                    -
                  </Button>
                  <span
                    className="w-8 text-center font-bold tabular-nums"
                    data-testid={`c3-qty-${line.cartLineId}`}
                  >
                    {line.quantity}
                  </span>
                  <Button
                    variant="outline"
                    size="icon"
                    aria-label={`More ${line.dishName}`}
                    disabled={line.quantity >= 20}
                    onClick={() => p.onPlus(line)}
                    data-testid={`c3-plus-${line.cartLineId}`}
                  >
                    +
                  </Button>
                  <Input
                    key={`${line.cartLineId}-${cart.version}`}
                    defaultValue={line.note}
                    maxLength={200}
                    placeholder="Note"
                    aria-label={`Note for ${line.dishName}`}
                    onBlur={(e) => {
                      if (e.target.value !== line.note) p.onNote(line, e.target.value);
                    }}
                    data-testid={`c3-note-${line.cartLineId}`}
                  />
                  <Button
                    variant="ghost"
                    aria-label={`Remove ${line.dishName}`}
                    onClick={() => p.onRemove(line)}
                    data-testid={`c3-remove-${line.cartLineId}`}
                  >
                    Remove
                  </Button>
                </div>
              </Card>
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
        <Dialog open title={`Send ${p.confirming.count} items to the kitchen?`} data-testid="c3-confirm">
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
        <Dialog open title={`Remove ${p.removing.dishName}?`} data-testid="c3-remove-confirm">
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
