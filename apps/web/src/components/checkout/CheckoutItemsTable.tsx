import type { OrderItemView } from "@app/contracts";
import { Badge, Card, formatMoney, StatusBadge } from "@app/ui";
import type { ChoiceMap } from "../../lib/checkout.ts";

export interface CheckoutItemsTableProps {
  items: OrderItemView[];
  choices: ChoiceMap;
  /** Items that turned Served while the manager was choosing (BR44.2). */
  servedJustNow: ReadonlySet<string>;
  /** Shown when there is nothing to list and `emptyText` makes sense (step 1 of a session without orders). */
  emptyText?: string;
}

/** The bill lines of M3: item, status, amount. Read only; a cancelled line is struck through (BR43.2). */
export function CheckoutItemsTable({ items, choices, servedJustNow, emptyText }: CheckoutItemsTableProps) {
  return (
    <ul className="flex flex-col gap-2" data-testid="m3-items">
      {items.map((item) => {
        const struck = item.status === "Cancelled" || choices[item.orderItemId] === "cancel";
        return (
          <li key={item.orderItemId}>
            <Card className="flex flex-wrap items-center gap-3" data-testid={`m3-item-${item.orderItemId}`}>
              <span className="min-w-0 flex-1 font-semibold">
                {item.quantity} × {item.dishName}
              </span>
              <StatusBadge status={item.status} />
              {item.takeAway || choices[item.orderItemId] === "takeAway" ? <Badge>TAKE AWAY</Badge> : null}
              {servedJustNow.has(item.orderItemId) ? (
                <Badge tone="served" data-testid={`m3-served-just-now-${item.orderItemId}`}>
                  Served just now
                </Badge>
              ) : null}
              <span className={struck ? "tabular-nums line-through" : "tabular-nums"}>
                {formatMoney(item.unitPrice * item.quantity)}
              </span>
            </Card>
          </li>
        );
      })}
      {items.length === 0 && emptyText ? <li data-testid="m3-empty">{emptyText}</li> : null}
    </ul>
  );
}
