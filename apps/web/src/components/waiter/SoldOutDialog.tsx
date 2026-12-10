import type { Dish, Menu } from "@app/contracts";
import { Banner, Button, Dialog, Input } from "@app/ui";
import { useState } from "react";
import { api, errorText } from "../../lib/api.ts";
import { useAsync } from "../../lib/hooks.ts";
import { matchesQuery } from "../../lib/search.ts";

export interface SoldOutViewProps {
  dishes: Dish[] | null;
  query: string;
  busyId: string | null;
  error: string | null;
  onQuery: (query: string) => void;
  onToggle: (dish: Dish, soldOut: boolean) => void;
  onClose: () => void;
}

/** The dishes with a switch each, found by a search that ignores accents and case (BR22.1, BR26.8). */
export function SoldOutView(p: SoldOutViewProps) {
  const shown = p.dishes?.filter((d) => matchesQuery(d.name, p.query)) ?? [];
  return (
    <Dialog open title="Mark sold out" className="w-[min(32rem,94vw)]" data-testid="w1-soldout-dialog">
      {p.error ? (
        <Banner tone="error" data-testid="w1-soldout-error">
          {p.error}
        </Banner>
      ) : null}
      <Input
        type="search"
        value={p.query}
        onChange={(e) => p.onQuery(e.target.value)}
        placeholder="Search dishes"
        aria-label="Search dishes"
        data-testid="w1-soldout-search"
      />
      {!p.dishes ? <p className="mt-2">Loading...</p> : null}
      <ul className="mt-2 flex max-h-80 flex-col gap-1 overflow-y-auto">
        {shown.map((dish) => (
          <li key={dish.dishId} className="flex items-center gap-3 rounded-lg px-1 py-1">
            <span className="min-w-0 flex-1">{dish.name}</span>
            <label className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold">
              <input
                type="checkbox"
                role="switch"
                aria-checked={dish.soldOut}
                checked={dish.soldOut}
                disabled={p.busyId === dish.dishId}
                onChange={(e) => p.onToggle(dish, e.target.checked)}
                className="size-5"
                data-testid={`w1-soldout-switch-${dish.dishId}`}
              />
              {dish.soldOut ? "Sold out" : "Available"}
            </label>
          </li>
        ))}
      </ul>
      {p.dishes && shown.length === 0 ? <p data-testid="w1-soldout-none">No dishes match.</p> : null}
      <div className="mt-3 flex justify-end">
        <Button variant="outline" onClick={p.onClose} data-testid="w1-soldout-close">
          Close
        </Button>
      </div>
    </Dialog>
  );
}

/** BR26.8: Sold out from W1 with `PATCH /dishes/{id}/availability`; Kitchen is refused by the server. */
export function SoldOutDialog({ onClose }: { onClose: () => void }) {
  const menu = useAsync(() => api<Menu>("GET", "/menu"), "w1-menu");
  const [query, setQuery] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [flags, setFlags] = useState<Record<string, boolean>>({});

  const dishes =
    menu.data?.dishes.map((d) => (d.dishId in flags ? { ...d, soldOut: flags[d.dishId] ?? d.soldOut } : d)) ??
    null;

  async function toggle(dish: Dish, soldOut: boolean) {
    setBusyId(dish.dishId);
    setError(null);
    try {
      await api("PATCH", `/dishes/${dish.dishId}/availability`, { body: { soldOut }, key: null });
      setFlags((f) => ({ ...f, [dish.dishId]: soldOut }));
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <SoldOutView
      dishes={dishes}
      query={query}
      busyId={busyId}
      error={error ?? (menu.error ? errorText(menu.error) : null)}
      onQuery={setQuery}
      onToggle={(d, v) => void toggle(d, v)}
      onClose={onClose}
    />
  );
}
