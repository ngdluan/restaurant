import { useEffect } from "react";
import { ShopMark, useShop } from "../lib/shop.tsx";

/** FR1: the shop's logo and name on the left, this table's label on the right. Also sets the tab title. */
export function GuestHeader({ tableLabel }: { tableLabel: string }) {
  const { shop } = useShop();
  useEffect(() => {
    document.title = shop.name;
  }, [shop.name]);
  return (
    <header className="sticky top-0 z-10 border-b border-border bg-card px-4 py-2">
      <div className="mx-auto flex max-w-2xl items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <ShopMark shop={shop} size={32} />
          <span className="truncate text-lg font-bold text-primary" data-testid="guest-shop-name">
            {shop.name}
          </span>
        </div>
        <span
          className="shrink-0 rounded-full bg-muted px-3 py-1 text-sm font-semibold"
          data-testid="guest-label"
        >
          {tableLabel}
        </span>
      </div>
    </header>
  );
}
