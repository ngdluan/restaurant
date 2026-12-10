import { Button, cn } from "@app/ui";
import { MoreHorizontal } from "lucide-react";
import type * as React from "react";
import { useState } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "./popover.tsx";

export interface OverflowItem {
  id: string;
  label: string;
  icon?: React.ComponentType<{ size?: number; "aria-hidden"?: boolean }>;
  onSelect: () => void;
  disabled?: boolean;
  /** Danger styling for destructive items (Delete). */
  danger?: boolean;
  testId?: string;
  pressed?: boolean;
}

/**
 * The "..." button of a table row (FR7.2): a menu that holds the row's actions when there is not enough room for them
 * side by side. Built on the shared Popover (closes on Esc and on a click outside); choosing an item runs it and closes.
 */
export function OverflowMenu({
  label,
  items,
  testId,
  className,
}: {
  /** Accessible name of the button, e.g. "Actions for Beef Pho". */
  label: string;
  items: OverflowItem[];
  testId?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen} className={className}>
      <PopoverTrigger>
        <Button variant="outline" size="icon" aria-label={label} title={label} data-testid={testId}>
          <MoreHorizontal size={18} aria-hidden="true" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" aria-label={label} className="w-52 p-1">
        <ul className="flex flex-col" data-testid={testId ? `${testId}-menu` : undefined}>
          {items.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                disabled={item.disabled}
                aria-pressed={item.pressed}
                data-testid={item.testId}
                onClick={() => {
                  setOpen(false);
                  item.onSelect();
                }}
                className={cn(
                  "flex min-h-11 w-full items-center gap-2 rounded-md px-3 text-left text-sm font-medium hover:bg-muted focus-visible:outline-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50",
                  item.danger ? "text-rose-800" : undefined,
                )}
              >
                {item.icon ? <item.icon size={18} aria-hidden={true} /> : null}
                {item.label}
              </button>
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  );
}
