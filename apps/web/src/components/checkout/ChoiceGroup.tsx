import type { CheckoutChoice } from "@app/contracts";
import { cn } from "@app/ui";

const OPTIONS: { choice: CheckoutChoice; label: string }[] = [
  { choice: "takeAway", label: "Take away" },
  { choice: "cancel", label: "Cancel" },
  { choice: "wait", label: "Wait" },
];

export interface ChoiceGroupProps {
  orderItemId: string;
  dishName: string;
  /** undefined: nothing is chosen yet (BR38.2: there is never a default). */
  value: CheckoutChoice | undefined;
  disabled?: boolean;
  onChange: (choice: CheckoutChoice) => void;
}

/**
 * Take away / Cancel / Wait for one unserved item. Native radio inputs inside labels give arrow-key movement and a
 * text label for every state (NFR10); each option is at least 44 px high (NFR9.8). No option is checked at first.
 */
export function ChoiceGroup({ orderItemId, dishName, value, disabled, onChange }: ChoiceGroupProps) {
  const name = `choice-${orderItemId}`;
  return (
    <div role="radiogroup" aria-label={`Choice for ${dishName}`} className="flex flex-wrap gap-2">
      {OPTIONS.map((o) => (
        <label
          key={o.choice}
          className={cn(
            "inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-border px-4 text-sm font-semibold",
            "focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-primary",
            value === o.choice ? "border-primary bg-primary text-primary-foreground" : "bg-background",
            disabled ? "cursor-not-allowed opacity-50" : "",
          )}
        >
          <input
            type="radio"
            className="sr-only"
            name={name}
            value={o.choice}
            checked={value === o.choice}
            disabled={disabled}
            onChange={() => onChange(o.choice)}
            data-testid={`m3-choice-${orderItemId}-${o.choice}`}
          />
          {o.label}
        </label>
      ))}
    </div>
  );
}
