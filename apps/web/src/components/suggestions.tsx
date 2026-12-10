// U7: the "Suggested for you" row of C1 and the "Often ordered together" block of C3. Presentational: the screens
// own the data (lib/recommendations.ts) and the Add call (the same POST as a dish card, BR29.2).
import type { Dish, TogetherSuggestion } from "@app/contracts";
import { Button, Card, formatMoney } from "@app/ui";

/** A small card: name, price, Add. The name is plain text (React escapes it). */
export function SuggestionCard({
  dish,
  adding,
  onAdd,
  testidPrefix,
}: {
  dish: Dish;
  adding: boolean;
  onAdd: (dish: Dish) => void;
  testidPrefix: string;
}) {
  return (
    <Card className="flex min-w-44 flex-col gap-2" data-testid={`${testidPrefix}-${dish.dishId}`}>
      <span className="line-clamp-2 font-bold">{dish.name}</span>
      <span className="tabular-nums text-sm" data-testid="suggestion-price">
        {formatMoney(dish.sellingPrice)}
      </span>
      <Button
        onClick={() => onAdd(dish)}
        disabled={adding}
        aria-label={`Add ${dish.name}`}
        data-testid={`${testidPrefix}-add-${dish.dishId}`}
      >
        Add
      </Button>
    </Card>
  );
}

/** C1 row above the dish list. Nothing is drawn when there is nothing to suggest (BR29.1). */
export function SuggestedStrip({
  dishes,
  addingId,
  onAdd,
}: {
  dishes: Dish[];
  addingId: string | null;
  onAdd: (dish: Dish) => void;
}) {
  if (dishes.length === 0) return null;
  return (
    <section aria-label="Suggested for you" data-testid="c1-suggested">
      <h2 className="mb-2 text-lg font-bold">Suggested for you</h2>
      {/* The Add buttons are focusable, so the row scrolls with the keyboard (NFR9, NFR10). */}
      <ul className="flex gap-3 overflow-x-auto pb-1" aria-label="Suggested dishes">
        {dishes.map((dish) => (
          <li key={dish.dishId}>
            <SuggestionCard
              dish={dish}
              adding={addingId === dish.dishId}
              onAdd={onAdd}
              testidPrefix="c1-suggested"
            />
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The heading of the C3 block follows where the suggestions came from (frontend-components). */
export function togetherTitle(source: TogetherSuggestion["source"]): string {
  return source === "history" ? "Often ordered together" : "Suggested for you";
}

/** C3 block above the total. Nothing is drawn when the cart gave no suggestion that is still on the menu. */
export function TogetherBlock({
  source,
  dishes,
  addingId,
  onAdd,
}: {
  source: TogetherSuggestion["source"];
  dishes: Dish[];
  addingId: string | null;
  onAdd: (dish: Dish) => void;
}) {
  if (dishes.length === 0) return null;
  const title = togetherTitle(source);
  return (
    <section aria-label={title} data-testid="c3-together">
      <h2 className="mb-2 text-lg font-bold">{title}</h2>
      <ul className="flex gap-3 overflow-x-auto pb-1" aria-label={`${title}: dishes`}>
        {dishes.map((dish) => (
          <li key={dish.dishId}>
            <SuggestionCard
              dish={dish}
              adding={addingId === dish.dishId}
              onAdd={onAdd}
              testidPrefix="c3-together"
            />
          </li>
        ))}
      </ul>
    </section>
  );
}
