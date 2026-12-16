import type { BoardAccess, ROLES } from "@app/contracts";
import { Banner, Button, Card } from "@app/ui";
import type { FormEvent } from "react";

export interface KitchenAccessViewProps {
  /** The switches as edited on screen; null while they load. */
  access: BoardAccess | null;
  banner: string | null;
  success: string | null;
  busy: boolean;
  onToggle: (role: keyof BoardAccess, allowed: boolean) => void;
  onSave: () => void;
}

const ROLE_ORDER = [
  "Waiter",
  "Kitchen",
  "Manager",
  "SuperAdmin",
] as const satisfies readonly (typeof ROLES)[number][];

/**
 * M9: which staff roles may operate the kitchen board (FR4.2, FR4.3). One checkbox per role; the screen is only
 * offered to Manager and SuperAdmin and the server refuses everyone else.
 */
export function KitchenAccessView(p: KitchenAccessViewProps) {
  const submit = (event: FormEvent) => {
    event.preventDefault();
    p.onSave();
  };
  return (
    <main className="mx-auto flex max-w-xl flex-col gap-4 p-4">
      <h1 className="text-2xl font-bold">Kitchen access</h1>
      <p className="text-sm text-slate-600">
        Choose which roles may change item status, go back a step, remake and decide cancel requests on the
        kitchen board. Roles that are off still see the board, read-only.
      </p>
      {p.banner ? <Banner tone="error">{p.banner}</Banner> : null}
      {p.success ? (
        <Banner tone="info" data-testid="m9-saved">
          {p.success}
        </Banner>
      ) : null}
      {!p.access ? (
        <p>Loading...</p>
      ) : (
        <Card>
          <form onSubmit={submit} className="flex flex-col gap-3" data-testid="m9-form">
            <ul className="flex flex-col gap-2">
              {ROLE_ORDER.map((role) => (
                <li key={role} className="flex items-center gap-3">
                  <input
                    id={`m9-${role}`}
                    type="checkbox"
                    className="h-5 w-5"
                    checked={p.access?.[role] ?? false}
                    disabled={p.busy}
                    onChange={(e) => p.onToggle(role, e.target.checked)}
                    data-testid={`m9-role-${role}`}
                  />
                  <label htmlFor={`m9-${role}`} className="text-base">
                    {role} may operate the kitchen board
                  </label>
                </li>
              ))}
            </ul>
            <Button type="submit" disabled={p.busy} data-testid="m9-save">
              {p.busy ? "Saving..." : "Save"}
            </Button>
          </form>
        </Card>
      )}
    </main>
  );
}
