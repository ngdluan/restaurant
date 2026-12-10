import type { AdminIngredientView } from "@app/contracts";
import { cn } from "@app/ui";
import { Check } from "lucide-react";

/**
 * FR4: every ingredient as a small card in a grid, its picture filling the whole card (a lettered placeholder without
 * one) with the name on top of it. A card is a checkbox (chosen or not); a chosen card shows a quantity field in the
 * ingredient's own unit, and the quantity must be greater than 0.
 */
export function IngredientGrid({
  ingredients,
  selected,
  quantities,
  errors,
  onToggle,
  onQuantity,
}: {
  ingredients: AdminIngredientView[];
  selected: string[];
  quantities: Record<string, string>;
  /** Per-ingredient problem text, e.g. a missing quantity. */
  errors: Record<string, string>;
  onToggle: (ingredientId: string) => void;
  onQuantity: (ingredientId: string, value: string) => void;
}) {
  if (ingredients.length === 0)
    return (
      <p className="text-sm text-slate-600" data-testid="ingredient-grid-empty">
        No ingredients yet. Add some on the Ingredients page first.
      </p>
    );
  return (
    <ul
      className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6"
      data-testid="ingredient-grid"
    >
      {ingredients.map((i) => {
        const on = selected.includes(i.ingredientId);
        const error = errors[i.ingredientId];
        const qtyId = `ingredient-qty-${i.ingredientId}`;
        return (
          <li
            key={i.ingredientId}
            className="flex flex-col gap-1"
            data-testid={`ingredient-card-${i.ingredientId}`}
          >
            <label
              className={cn(
                "relative block aspect-square cursor-pointer overflow-hidden rounded-xl border-2 bg-muted focus-within:outline-2 focus-within:outline-primary",
                on ? "border-primary ring-2 ring-primary/40" : "border-border",
              )}
            >
              <input
                type="checkbox"
                className="sr-only"
                checked={on}
                onChange={() => onToggle(i.ingredientId)}
                aria-label={`${i.name}${i.unit ? ` (${i.unit})` : ""}`}
                data-testid={`m5-ingredient-${i.ingredientId}`}
              />
              {i.imageUrl ? (
                <img
                  src={i.imageUrl}
                  srcSet={i.imageSrcSet ?? undefined}
                  sizes="(min-width: 1024px) 15vw, 45vw"
                  alt=""
                  loading="lazy"
                  className="absolute inset-0 size-full object-cover"
                />
              ) : (
                <span
                  aria-hidden="true"
                  className="absolute inset-0 flex items-center justify-center text-3xl font-bold text-slate-500"
                >
                  {i.name.slice(0, 1).toUpperCase()}
                </span>
              )}
              <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-2 pb-1.5 pt-6 text-sm font-semibold text-white">
                {i.name}
              </span>
              {on ? (
                <span className="absolute right-1.5 top-1.5 flex size-6 items-center justify-center rounded-full bg-primary text-primary-foreground">
                  <Check size={16} aria-hidden="true" />
                </span>
              ) : null}
            </label>
            {on ? (
              <div className="flex items-center gap-1">
                <input
                  id={qtyId}
                  type="text"
                  inputMode="decimal"
                  value={quantities[i.ingredientId] ?? ""}
                  onChange={(e) => onQuantity(i.ingredientId, e.target.value)}
                  aria-label={`Quantity of ${i.name}${i.unit ? ` in ${i.unit}` : ""}`}
                  aria-invalid={error ? true : undefined}
                  aria-describedby={error ? `${qtyId}-error` : undefined}
                  className="min-h-11 w-full min-w-0 rounded-lg border border-border bg-background px-2 text-base focus-visible:outline-2 focus-visible:outline-primary"
                  data-testid={qtyId}
                />
                {i.unit ? <span className="shrink-0 text-sm text-slate-600">{i.unit}</span> : null}
              </div>
            ) : null}
            {on && error ? (
              <p
                id={`${qtyId}-error`}
                role="alert"
                className="text-xs text-rose-800"
                data-testid={`error-${qtyId}`}
              >
                {error}
              </p>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
