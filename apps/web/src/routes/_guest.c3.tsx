import { createFileRoute } from "@tanstack/react-router";
import { CartPanel } from "../components/cart-panel.tsx";
import { useLiveMenu } from "../lib/menu-view.ts";

export const Route = createFileRoute("/_guest/c3")({ component: CartScreen });

/** C3: the table's shared cart (live) and "Send order" (US3.2, US3.3). The behaviour lives in CartPanel (also used by C1w). */
function CartScreen() {
  // U7: the menu names the dishes of "Often ordered together"; a menu that failed to load only hides that block.
  const menu = useLiveMenu();
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-3 p-4">
      <h1 className="text-2xl font-bold">Cart</h1>
      <CartPanel {...(menu.data ? { menuDishes: menu.data.dishes } : {})} />
    </main>
  );
}
