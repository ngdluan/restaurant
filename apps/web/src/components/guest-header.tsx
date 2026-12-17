import { useEffect, useState } from "react";
import { ShopMark, useShop } from "../lib/shop.tsx";
import { Popover, PopoverContent, PopoverTrigger } from "./popover.tsx";
import { InviteQrDialog } from "./waiter/InviteQrDialog.tsx";

const labelClass = "shrink-0 rounded-full bg-muted px-3 py-1 text-sm font-semibold";

/**
 * FR1.2, FR1.3: the menu behind the table label. One item, "Share this session"; choosing it calls `onShare`.
 * Split out so it can be rendered in its open state.
 */
export function GuestHeaderMenu({ onShare }: { onShare: () => void }) {
  return (
    <PopoverContent align="end" role="menu" className="w-52 max-w-[calc(100vw-2rem)] p-1">
      <button
        type="button"
        role="menuitem"
        data-testid="guest-menu-share"
        onClick={onShare}
        className="flex min-h-10 w-full items-center rounded-md px-3 text-left text-sm font-semibold hover:bg-muted"
      >
        Share this session
      </button>
    </PopoverContent>
  );
}

/**
 * FR1: the shop's logo and name on the left, this table's label on the right. Also sets the tab title.
 * With `sessionId` (FR1.1) the label is a button with a menu (FR1.2); "Share this session" opens the invite
 * popup (FR2.1). The popup is rendered after the sticky `<header>` (FR3.1: a fixed dialog inside a sticky,
 * z-10 header is trapped in its stacking context and sits under the bottom bars), and outside the Popover,
 * which closes on any mousedown outside its own DOM. Without `sessionId` the label is plain text.
 */
export function GuestHeader({ tableLabel, sessionId }: { tableLabel: string; sessionId?: string }) {
  const { shop } = useShop();
  const [menuOpen, setMenuOpen] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  useEffect(() => {
    document.title = shop.name;
  }, [shop.name]);
  return (
    <>
      <header className="sticky top-0 z-10 border-b border-border bg-card px-4 py-2">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2">
            <ShopMark shop={shop} size={32} />
            <span className="truncate text-lg font-bold text-primary" data-testid="guest-shop-name">
              {shop.name}
            </span>
          </div>
          {sessionId ? (
            <Popover open={menuOpen} onOpenChange={setMenuOpen} className="shrink-0">
              <PopoverTrigger>
                <button
                  type="button"
                  aria-haspopup="menu"
                  data-testid="guest-label"
                  className={`${labelClass} min-h-10 cursor-pointer hover:bg-muted/70`}
                >
                  {tableLabel} <span aria-hidden="true">▾</span>
                </button>
              </PopoverTrigger>
              <GuestHeaderMenu
                onShare={() => {
                  setMenuOpen(false);
                  setInviteOpen(true);
                }}
              />
            </Popover>
          ) : (
            <span className={labelClass} data-testid="guest-label">
              {tableLabel}
            </span>
          )}
        </div>
      </header>
      {sessionId && inviteOpen ? (
        <InviteQrDialog sessionId={sessionId} label={tableLabel} onClose={() => setInviteOpen(false)} />
      ) : null}
    </>
  );
}
