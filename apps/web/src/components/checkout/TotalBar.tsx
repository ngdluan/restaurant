import { Card, formatMoney } from "@app/ui";

/** The total, announced politely when it changes with the choices (NFR10), and the payment method. */
export function TotalBar({ total }: { total: number }) {
  return (
    <>
      <Card className="flex items-center justify-between text-xl font-bold">
        <span>Total</span>
        <span className="tabular-nums" data-testid="m3-total" role="status" aria-live="polite">
          {formatMoney(total)}
        </span>
      </Card>
      <p className="text-sm text-slate-600">Payment: Cash at counter</p>
    </>
  );
}
