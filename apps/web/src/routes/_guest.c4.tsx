import { createFileRoute } from "@tanstack/react-router";
import { OrdersPanel } from "../components/orders-panel.tsx";

export const Route = createFileRoute("/_guest/c4")({ component: OrdersScreen });

/** C4: what the table ordered, the status of each item, the subtotal, and the cancel actions (US3.4). */
function OrdersScreen() {
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-3 p-4">
      <h1 className="text-2xl font-bold">Your orders</h1>
      <OrdersPanel />
    </main>
  );
}
