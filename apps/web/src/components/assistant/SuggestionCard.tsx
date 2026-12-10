// U8 (BR36.2): one suggested dish. Name and price come from the menu in the browser (formatMoney), the text from the
// model is shown as plain text only. The cart changes only when the customer presses "Confirm & add".
import { Button, Card, formatMoney } from "@app/ui";
import type { CardStatus, Card as SuggestionData } from "../../lib/assistant.ts";

export function SuggestionCard({
  card,
  status,
  onConfirm,
}: {
  card: SuggestionData;
  status: CardStatus | undefined;
  onConfirm: () => void;
}) {
  const adding = status?.status === "adding";
  const added = status?.status === "added";
  return (
    <Card className="flex flex-col gap-2 p-3" data-testid={`assistant-card-${card.dish.dishId}`}>
      <div className="flex items-baseline justify-between gap-2">
        <span className="font-bold">{card.dish.name}</span>
        <span className="tabular-nums text-sm" data-testid="assistant-card-price">
          {formatMoney(card.dish.sellingPrice)}
        </span>
      </div>
      <p className="text-sm">
        Quantity: <span className="tabular-nums">{card.quantity}</span>
      </p>
      {card.reason ? <p className="whitespace-pre-wrap text-sm text-slate-700">{card.reason}</p> : null}
      <Button
        onClick={onConfirm}
        disabled={adding || added}
        aria-label={`Confirm and add ${card.quantity} ${card.dish.name} to the cart`}
        data-testid={`assistant-confirm-${card.dish.dishId}`}
      >
        {added ? "Added" : adding ? "Adding..." : "Confirm & add"}
      </Button>
      {status?.status === "error" ? (
        <p role="alert" className="text-sm text-rose-800" data-testid="assistant-card-error">
          {status.text}
        </p>
      ) : null}
    </Card>
  );
}
