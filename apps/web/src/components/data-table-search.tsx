import { Button, cn, Input } from "@app/ui";
import { Search, X } from "lucide-react";

type DataTableSearchProps = {
  value: string;
  onValueChange: (value: string) => void;
  placeholder: string;
  ariaLabel: string;
  clearLabel: string;
  className?: string;
};

/**
 * Controlled search box with a clear button. The parent owns `value` and filters rows itself
 * (see `applyTableQuery`); labels are passed in so the caller picks the language.
 */
function DataTableSearch({
  value,
  onValueChange,
  placeholder,
  ariaLabel,
  clearLabel,
  className,
}: DataTableSearchProps) {
  return (
    <div className={cn("relative w-full sm:max-w-sm", className)}>
      <Search
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
      />
      <Input
        aria-label={ariaLabel}
        className="pr-9 pl-9"
        onChange={(event) => onValueChange(event.target.value)}
        placeholder={placeholder}
        value={value}
      />
      {value ? (
        <Button
          aria-label={clearLabel}
          className="absolute top-1/2 right-1 -translate-y-1/2"
          onClick={() => onValueChange("")}
          size="icon-xs"
          type="button"
          variant="ghost"
        >
          <X aria-hidden="true" />
        </Button>
      ) : null}
    </div>
  );
}

export { DataTableSearch };
