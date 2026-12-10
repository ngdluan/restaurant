import type { CheckoutChoice, OrderItemView } from "@app/contracts";
import { Badge, Card, formatMoney, StatusBadge } from "@app/ui";
import type { ChoiceMap } from "../../lib/checkout.ts";
import { ChoiceGroup } from "./ChoiceGroup.tsx";

export interface UnservedChoicesProps {
  items: OrderItemView[];
  choices: ChoiceMap;
  disabled: boolean;
  onChoice: (orderItemId: string, choice: CheckoutChoice) => void;
}

/** M3 step 2 (BR38.2): one group of three buttons per item that is not served yet. */
export function UnservedChoices({ items, choices, disabled, onChoice }: UnservedChoicesProps) {
  return (
    <ul className="flex flex-col gap-2" data-testid="m3-unserved">
      {items.map((item) => (
        <li key={item.orderItemId}>
          <Card className="flex flex-col gap-3" data-testid={`m3-unserved-${item.orderItemId}`}>
            <div className="flex flex-wrap items-center gap-3">
              <span className="min-w-0 flex-1 font-semibold">
                {item.quantity} × {item.dishName}
              </span>
              <StatusBadge status={item.status} />
              {choices[item.orderItemId] === "takeAway" ? <Badge>TAKE AWAY</Badge> : null}
              <span
                className={
                  choices[item.orderItemId] === "cancel" ? "tabular-nums line-through" : "tabular-nums"
                }
              >
                {formatMoney(item.unitPrice * item.quantity)}
              </span>
            </div>
            <ChoiceGroup
              orderItemId={item.orderItemId}
              dishName={item.dishName}
              value={choices[item.orderItemId]}
              disabled={disabled}
              onChange={(choice) => onChoice(item.orderItemId, choice)}
            />
          </Card>
        </li>
      ))}
    </ul>
  );
}
