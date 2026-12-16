import type { Me } from "@app/contracts";
import { Button } from "@app/ui";
import { LogOut, UserRound } from "lucide-react";
import { useState } from "react";
import { Avatar } from "./avatar.tsx";
import { Popover, PopoverContent, PopoverTrigger } from "./popover.tsx";

/** What the open menu shows (FR5.1): name and role, a link to Profile and Log out. Presentational, no router. */
export function UserMenuPanel({
  user,
  onProfile,
  onLogOut,
}: {
  user: Pick<Me, "displayName" | "role" | "avatarUrl">;
  onProfile: () => void;
  onLogOut: () => void;
}) {
  return (
    <div className="flex w-56 flex-col gap-1" data-testid="user-menu-panel">
      <div className="flex items-center gap-3 px-2 py-2">
        <Avatar name={user.displayName} imageUrl={user.avatarUrl} size={40} />
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold" data-testid="user-menu-name">
            {user.displayName}
          </p>
          <p className="text-xs text-slate-600" data-testid="user-menu-role">
            {user.role}
          </p>
        </div>
      </div>
      <button
        type="button"
        onClick={onProfile}
        data-testid="menu-profile"
        className="flex min-h-11 w-full items-center gap-2 rounded-md px-3 text-left text-sm font-medium hover:bg-muted focus-visible:outline-2 focus-visible:outline-primary"
      >
        <UserRound size={16} aria-hidden="true" />
        Profile
      </button>
      <button
        type="button"
        onClick={onLogOut}
        data-testid="logout"
        className="flex min-h-11 w-full items-center gap-2 rounded-md px-3 text-left text-sm font-medium hover:bg-muted focus-visible:outline-2 focus-visible:outline-primary"
      >
        <LogOut size={16} aria-hidden="true" />
        Log out
      </button>
    </div>
  );
}

/** The avatar button at the right of the top menu; it opens the user menu (replaces "name · role" and Log out). */
export function UserMenu({
  user,
  onProfile,
  onLogOut,
}: {
  user: Pick<Me, "displayName" | "role" | "avatarUrl">;
  onProfile: () => void;
  onLogOut: () => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen} className="ml-auto">
      <PopoverTrigger>
        <Button
          variant="outline"
          size="icon"
          className="rounded-full p-0"
          aria-label={`Account menu for ${user.displayName}`}
          title={`${user.displayName} · ${user.role}`}
          data-testid="user-menu-button"
        >
          <Avatar name={user.displayName} imageUrl={user.avatarUrl} size={36} testId="user-avatar" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" aria-label="Account menu" className="p-2">
        <UserMenuPanel
          user={user}
          onProfile={() => {
            setOpen(false);
            onProfile();
          }}
          onLogOut={() => {
            setOpen(false);
            onLogOut();
          }}
        />
      </PopoverContent>
    </Popover>
  );
}
