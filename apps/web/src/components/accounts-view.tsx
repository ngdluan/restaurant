import type { Role, StaffAccountView } from "@app/contracts";
import { Badge, Banner, Button, Card, Field, Input } from "@app/ui";
import type { FormEvent } from "react";
import { type RowActions, rowActions } from "../lib/account-rules.ts";

export interface AddForm {
  username: string;
  displayName: string;
  role: Role;
  password: string;
}

const SELECT =
  "min-h-11 w-full rounded-lg border border-border bg-background px-3 text-base focus-visible:outline-2 focus-visible:outline-primary";

/** Presentational A1: the account table and the "Add account" form. State lives in the route. */
export function AccountsView({
  viewer,
  accounts,
  roles,
  form,
  errors,
  banner,
  busy,
  onForm,
  onAdd,
  onRole,
  onStatus,
  onReset,
  resetting,
  onResetting,
  resetValue,
  onResetValue,
}: {
  viewer: { id: string; role: Role };
  accounts: StaffAccountView[];
  roles: Role[];
  form: AddForm;
  errors: Record<string, string>;
  banner: string | null;
  busy: boolean;
  onForm: (next: AddForm) => void;
  onAdd: (event: FormEvent) => void;
  onRole: (account: StaffAccountView, role: Role) => void;
  onStatus: (account: StaffAccountView, status: "active" | "locked") => void;
  onReset: (account: StaffAccountView) => void;
  resetting: string | null;
  onResetting: (id: string | null) => void;
  resetValue: string;
  onResetValue: (v: string) => void;
}) {
  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-4 p-4">
      <h1 className="text-2xl font-bold">Accounts</h1>
      {banner ? <Banner tone="error">{banner}</Banner> : null}
      {roles.length > 0 ? (
        <Card>
          <form onSubmit={onAdd} className="flex flex-col gap-3" data-testid="a1-add-form">
            <h2 className="text-lg font-semibold">Add account</h2>
            <Field controlId="a1-username" label="Username" error={errors.username}>
              <Input
                id="a1-username"
                autoCapitalize="none"
                value={form.username}
                onChange={(e) => onForm({ ...form, username: e.target.value })}
                aria-describedby={errors.username ? "a1-username-error" : undefined}
                data-testid="a1-username"
                required
              />
            </Field>
            <Field controlId="a1-display-name" label="Display name" error={errors.displayName}>
              <Input
                id="a1-display-name"
                value={form.displayName}
                onChange={(e) => onForm({ ...form, displayName: e.target.value })}
                data-testid="a1-display-name"
                required
              />
            </Field>
            <Field controlId="a1-role" label="Role" error={errors.role}>
              <select
                id="a1-role"
                className={SELECT}
                value={form.role}
                onChange={(e) => onForm({ ...form, role: e.target.value as Role })}
                data-testid="a1-role"
              >
                {roles.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </Field>
            <Field
              controlId="a1-password"
              label="Password"
              error={errors.password}
              hint="At least 8 characters"
            >
              <Input
                id="a1-password"
                type="password"
                autoComplete="new-password"
                value={form.password}
                onChange={(e) => onForm({ ...form, password: e.target.value })}
                data-testid="a1-password"
                required
              />
            </Field>
            <Button type="submit" disabled={busy} data-testid="a1-add">
              Add account
            </Button>
          </form>
        </Card>
      ) : null}
      <ul className="flex flex-col gap-2" data-testid="a1-accounts">
        {accounts.map((a) => {
          const actions: RowActions = rowActions(viewer, a);
          return (
            <li key={a.staffAccountId}>
              <Card className="flex flex-col gap-2" data-testid={`a1-account-${a.username}`}>
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-semibold">{a.displayName}</span>
                  <span className="text-sm text-slate-600">{a.username}</span>
                  <Badge className="ml-auto">{a.role}</Badge>
                  <Badge tone={a.status === "active" ? "ready" : "cancelled"}>{a.status}</Badge>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {actions.changeRole.length > 0 ? (
                    <select
                      aria-label={`Role of ${a.username}`}
                      className={`${SELECT} w-auto`}
                      value={a.role}
                      onChange={(e) => onRole(a, e.target.value as Role)}
                      data-testid={`a1-set-role-${a.username}`}
                    >
                      <option value={a.role}>{a.role}</option>
                      {actions.changeRole.map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                  ) : null}
                  {actions.lock ? (
                    <Button
                      variant="outline"
                      onClick={() => onStatus(a, "locked")}
                      data-testid={`a1-lock-${a.username}`}
                    >
                      Lock
                    </Button>
                  ) : null}
                  {actions.unlock ? (
                    <Button
                      variant="outline"
                      onClick={() => onStatus(a, "active")}
                      data-testid={`a1-unlock-${a.username}`}
                    >
                      Unlock
                    </Button>
                  ) : null}
                  {actions.resetPassword ? (
                    <Button
                      variant="outline"
                      onClick={() => onResetting(resetting === a.staffAccountId ? null : a.staffAccountId)}
                      data-testid={`a1-reset-${a.username}`}
                    >
                      Reset password
                    </Button>
                  ) : null}
                </div>
                {resetting === a.staffAccountId ? (
                  <div className="flex flex-wrap items-end gap-2">
                    <div className="min-w-48 flex-1">
                      <Field
                        controlId={`a1-new-password-${a.username}`}
                        label="New password"
                        error={errors.newPassword}
                      >
                        <Input
                          id={`a1-new-password-${a.username}`}
                          type="password"
                          autoComplete="new-password"
                          value={resetValue}
                          onChange={(e) => onResetValue(e.target.value)}
                          data-testid={`a1-new-password-${a.username}`}
                        />
                      </Field>
                    </div>
                    <Button
                      onClick={() => onReset(a)}
                      disabled={busy}
                      data-testid={`a1-reset-save-${a.username}`}
                    >
                      Save password
                    </Button>
                  </div>
                ) : null}
              </Card>
            </li>
          );
        })}
      </ul>
    </main>
  );
}
