import type { OrderItemView, Role } from "@app/contracts";
import { Badge, Button, Card } from "@app/ui";
import type { ItemMessage } from "../../lib/kitchen.ts";
import { canMarkServed } from "../../lib/waiter.ts";

export interface ReadyListProps {
  items: OrderItemView[];
  role: Role;
  busyId: string | null;
  messages: Record<string, ItemMessage>;
  onServe: (item: OrderItemView) => void;
}

/** "HH:MM" of the moment the item became Ready. */
function readyAt(item: OrderItemView): string {
  const d = new Date(item.statusChangedAt);
  return Number.isNaN(d.getTime()) ? "" : d.toISOString().slice(11, 16);
}

/** BR26.6: the Ready items of the open sessions, each with "Mark served". Pending cancel requests stay visible. */
export function ReadyList(p: ReadyListProps) {
  if (p.items.length === 0)
    return (
      <p data-testid="w1-ready-empty" className="p-2">
        Nothing is waiting to be served.
      </p>
    );
  return (
    <ul className="flex flex-col gap-3" data-testid="w1-ready">
      {p.items.map((item) => (
        <li key={item.orderItemId}>
          <Card className="flex flex-col gap-2" data-testid={`w1-ready-${item.orderItemId}`}>
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-lg font-bold">{item.ticketLabel}</span>
              <span className="text-sm text-slate-600">{readyAt(item)}</span>
              <span className="min-w-0 flex-1 text-xl font-semibold">
                {item.quantity} × {item.dishName}
              </span>
              {item.cancelRequested ? <Badge tone="cancelled">Cancel requested</Badge> : null}
              {canMarkServed(p.role) ? (
                <Button
                  onClick={() => p.onServe(item)}
                  disabled={p.busyId === item.orderItemId}
                  data-testid={`w1-serve-${item.orderItemId}`}
                >
                  Mark served
                </Button>
              ) : null}
            </div>
            {item.note ? <p className="text-sm text-slate-600">Note: {item.note}</p> : null}
            {p.messages[item.orderItemId] ? (
              <p
                role={p.messages[item.orderItemId]?.tone === "error" ? "alert" : "status"}
                className="text-sm text-rose-800"
                data-testid={`w1-message-${item.orderItemId}`}
              >
                {p.messages[item.orderItemId]?.text}
              </p>
            ) : null}
          </Card>
        </li>
      ))}
    </ul>
  );
}
