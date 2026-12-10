import type { ItemStatus } from "@app/contracts";
import { Button } from "@app/ui";
import { itemMenuFor } from "../../lib/kitchen.ts";

export interface ItemMenuProps {
  itemId: string;
  dishName: string;
  status: ItemStatus;
  /** The server's answer for the signed-in role (FR4.2); without it there is no menu. */
  canOperate: boolean;
  disabled?: boolean;
  onRevert: () => void;
  onRemake: () => void;
}

/** The `..` menu of an item on W1 (K1 shows these buttons inline on the card, FR5.2): Back one step and Remake, by status, for a role that may operate (BR23). */
export function ItemMenu(p: ItemMenuProps) {
  const entries = p.canOperate ? itemMenuFor(p.status) : [];
  if (entries.length === 0) return null;
  return (
    <details className="relative" data-testid={`item-menu-${p.itemId}`}>
      <summary
        aria-label={`More actions for ${p.dishName}`}
        className="inline-flex min-h-11 min-w-11 cursor-pointer list-none items-center justify-center rounded-lg border border-border px-3 text-lg font-bold hover:bg-muted"
      >
        ..
      </summary>
      <ul className="absolute right-0 z-10 mt-1 flex w-44 flex-col gap-1 rounded-lg border border-border bg-card p-2 shadow-lg">
        {entries.map((entry) => (
          <li key={entry.kind}>
            <Button
              variant="ghost"
              className="w-full justify-start"
              disabled={p.disabled}
              onClick={entry.kind === "revert" ? p.onRevert : p.onRemake}
              data-testid={`item-${entry.kind}-${p.itemId}`}
            >
              {entry.label}
            </Button>
          </li>
        ))}
      </ul>
    </details>
  );
}
