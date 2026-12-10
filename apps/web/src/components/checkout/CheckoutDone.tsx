import type { CheckoutResult } from "@app/contracts";
import { Card, formatMoney } from "@app/ui";

/** After a successful checkout (BR44.3: the "toast" text, kept on screen until the screen returns to M1). */
export function CheckoutDone({ label, result }: { label: string; result: CheckoutResult }) {
  return (
    <Card className="flex flex-col gap-2" data-testid="m3-done" role="status">
      <p className="text-xl font-bold">Checked out</p>
      <p data-testid="m3-toast">
        Session {label} closed · {formatMoney(result.total)}
      </p>
      <p>
        Total <strong className="tabular-nums">{formatMoney(result.total)}</strong> · {result.paymentMethod}
      </p>
    </Card>
  );
}

/** The session was closed on another screen (BR44.2): read only. */
export function CheckedOutElsewhere() {
  return (
    <Card className="flex flex-col gap-2" data-testid="m3-closed" role="status">
      <p className="text-xl font-bold">Checked out</p>
      <p>This session is closed.</p>
    </Card>
  );
}
