import { Banner, Button, Input } from "@app/ui";
import { Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { ApiError, api, errorText } from "../lib/api.ts";
import { assistantEnabled } from "../lib/assistant.ts";
import { useGuest } from "../lib/guest.ts";
import { useLiveMenu } from "../lib/menu-view.ts";
import { carouselColumns, pageCount, pageSizeFor, pageSlice, swipeDirection } from "../lib/paging.ts";
import { suggestedForYou, useMostOrdered } from "../lib/recommendations.ts";
import { visibleDishes } from "../lib/search.ts";
import { AssistantFab } from "./assistant/AssistantFab.tsx";
import { CartPanel } from "./cart-panel.tsx";
import { DishCard, dishGridClass } from "./dish-card.tsx";
import { OrdersPanel } from "./orders-panel.tsx";
import { SuggestedStrip } from "./suggestions.tsx";

function useWidth(): number {
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const read = () => setWidth(window.innerWidth);
    read();
    window.addEventListener("resize", read);
    return () => window.removeEventListener("resize", read);
  }, []);
  return width;
}

/** The query that reaches the filter lags the keystrokes by 150 ms (BR22.1). */
function useDebounced(value: string, ms = 150): string {
  const [out, setOut] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setOut(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return out;
}

/**
 * Staff mode (U5, BR26.9): a Waiter or Manager orders for the guests of one session from the same C1 screen. The
 * dish title is plain text (the dish page belongs to the guest layout), "View cart" is a button that opens the staff
 * cart, and a session that closed meanwhile is told in place instead of sending the person to C6.
 */
export interface StaffOrderingProps {
  onViewCart: () => void;
  onSessionClosed: () => void;
  onSent: () => void;
}

/** C1 / C1w: the menu (US3.1). From 768 px: menu carousel on the left, cart and history on the right (BR22.2). */
export function MenuScreen({ staff }: { staff?: StaffOrderingProps }) {
  const guest = useGuest();
  const navigate = useNavigate();
  const menu = useLiveMenu();
  const mostOrderedIds = useMostOrdered();
  const mostOrderedSet = new Set(mostOrderedIds);
  const width = useWidth();
  const columns = carouselColumns(width);
  const [category, setCategory] = useState<string | null>(null);
  const [text, setText] = useState("");
  const query = useDebounced(text);
  const [page, setPage] = useState(1);
  const [message, setMessage] = useState<{ tone: "info" | "error"; text: string } | null>(null);
  const [adding, setAdding] = useState<string | null>(null);
  const touchX = useRef<number | null>(null);

  // biome-ignore lint/correctness/useExhaustiveDependencies: a new filter starts at page 1.
  useEffect(() => setPage(1), [category, query]);

  async function add(dishId: string, name: string) {
    setAdding(dishId);
    setMessage(null);
    try {
      await api("POST", `/sessions/${guest.sessionId}/cart/lines`, { body: { dishId, quantity: 1 } });
      setMessage({ tone: "info", text: `Added ${name} to the cart` });
    } catch (e) {
      if (staff && e instanceof ApiError && e.code === "SESSION_CLOSED") staff.onSessionClosed();
      else setMessage({ tone: "error", text: errorText(e) });
    } finally {
      setAdding(null);
    }
  }

  const data = menu.data;
  const dishes = data ? visibleDishes(data.dishes, category, query) : [];
  const lines = guest.state?.cart.lines.reduce((n, l) => n + l.quantity, 0) ?? 0;
  const wide = columns !== 0;
  const size = wide ? pageSizeFor(columns) : dishes.length || 1;
  const shown = wide ? pageSlice(dishes, page, size) : dishes;
  const pages = wide ? pageCount(dishes.length, size) : 1;
  const cartProps = {
    ...(staff ? { onSent: staff.onSent, onSessionClosed: staff.onSessionClosed } : {}),
    ...(data ? { menuDishes: data.dishes } : {}),
  };
  // BR29.1: only when nobody is searching and the group is "All"; hidden when there is nothing to suggest.
  const suggested = suggestedForYou(data, mostOrderedIds);
  const showSuggested = text.trim() === "" && category === null && suggested.length > 0;

  // U8 (BR36.1): the guest's assistant button; not in staff ordering mode, and gone when the switch is off.
  const assistant =
    !staff && assistantEnabled() ? (
      <AssistantFab
        sessionId={guest.sessionId}
        menuDishes={data?.dishes ?? []}
        onSessionClosed={() => void navigate({ to: "/c6", search: { reason: "closed" } })}
      />
    ) : null;

  const list = (
    <ul className={dishGridClass(columns)} data-testid="c1-dishes">
      {shown.map((dish) => (
        <li key={dish.dishId}>
          <DishCard
            dish={dish}
            mostOrdered={mostOrderedSet.has(dish.dishId)}
            adding={adding === dish.dishId}
            onAdd={() => add(dish.dishId, dish.name)}
            title={
              staff ? (
                <span
                  className="block text-base font-bold leading-snug"
                  data-testid={`c1-open-${dish.dishId}`}
                >
                  {dish.name}
                </span>
              ) : (
                <Link
                  to="/c2/$dishId"
                  params={{ dishId: dish.dishId }}
                  className="block text-base font-bold leading-snug hover:underline"
                  data-testid={`c1-open-${dish.dishId}`}
                >
                  {dish.name}
                </Link>
              )
            }
          />
        </li>
      ))}
    </ul>
  );

  const menuColumn = (
    <div className="flex min-w-0 flex-col gap-3">
      <h1 className="text-2xl font-bold">Menu</h1>
      {menu.loading ? <p>Loading...</p> : null}
      {menu.error ? <Banner tone="error">{errorText(menu.error)}</Banner> : null}
      {message ? (
        <Banner tone={message.tone} data-testid="c1-message">
          {message.text}
        </Banner>
      ) : null}
      <Input
        type="search"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Search dishes"
        aria-label="Search dishes"
        data-testid="c1-search"
      />
      {data ? (
        <nav aria-label="Categories" className="flex gap-2 overflow-x-auto pb-1">
          {[{ categoryId: null, name: "All" }, ...data.categories].map((c) => (
            <Button
              key={c.categoryId ?? "all"}
              variant={category === c.categoryId ? "default" : "outline"}
              onClick={() => setCategory(c.categoryId)}
              data-testid={`c1-cat-${c.name}`}
            >
              {c.name}
            </Button>
          ))}
        </nav>
      ) : null}
      {showSuggested ? (
        <SuggestedStrip dishes={suggested} addingId={adding} onAdd={(d) => void add(d.dishId, d.name)} />
      ) : null}
      {data && dishes.length === 0 ? <p data-testid="c1-no-results">No dishes match.</p> : null}
      {wide ? (
        <section
          aria-label="Dishes"
          onTouchStart={(e) => {
            touchX.current = e.touches[0]?.clientX ?? null;
          }}
          onTouchEnd={(e) => {
            const start = touchX.current;
            touchX.current = null;
            if (start === null) return;
            const dir = swipeDirection((e.changedTouches[0]?.clientX ?? start) - start);
            if (dir !== 0) setPage((p) => Math.min(Math.max(1, p + dir), pages));
          }}
          data-testid="c1-carousel"
        >
          {list}
          {pages > 1 ? (
            <div className="mt-3 flex items-center justify-center gap-3">
              <Button
                variant="outline"
                disabled={page <= 1}
                onClick={() => setPage(page - 1)}
                data-testid="c1-prev"
              >
                Previous
              </Button>
              <span className="tabular-nums" data-testid="c1-page">
                {Math.min(page, pages)} / {pages}
              </span>
              <Button
                variant="outline"
                disabled={page >= pages}
                onClick={() => setPage(page + 1)}
                data-testid="c1-next"
              >
                Next
              </Button>
            </div>
          ) : null}
        </section>
      ) : (
        list
      )}
    </div>
  );

  if (wide) {
    return (
      <main className="mx-auto grid max-w-6xl grid-cols-[3fr_2fr] gap-6 p-4" data-testid="c1w">
        {menuColumn}
        {assistant}
        <aside className="flex min-w-0 flex-col gap-6" aria-label="Cart and history">
          <div>
            <h2 className="mb-2 text-xl font-bold">Cart</h2>
            <CartPanel {...cartProps} />
          </div>
          <div>
            <h2 className="mb-2 text-xl font-bold">History</h2>
            <OrdersPanel {...(staff ? { onSessionClosed: staff.onSessionClosed } : {})} />
          </div>
        </aside>
      </main>
    );
  }
  const viewCartClass =
    "fixed inset-x-4 bottom-16 z-10 mx-auto flex min-h-12 max-w-2xl items-center justify-center rounded-xl bg-primary px-4 text-base font-bold text-primary-foreground shadow-lg";
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-3 p-4">
      {menuColumn}
      {assistant}
      {lines > 0 ? (
        staff ? (
          <button
            type="button"
            onClick={staff.onViewCart}
            className={viewCartClass}
            data-testid="c1-view-cart"
          >
            View cart ({lines})
          </button>
        ) : (
          <Link to="/c3" className={viewCartClass} data-testid="c1-view-cart">
            View cart ({lines})
          </Link>
        )
      ) : null}
    </main>
  );
}
