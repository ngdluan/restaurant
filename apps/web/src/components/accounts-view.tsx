import type { Role, StaffAccountView } from "@app/contracts";
import { ACTION_ICONS, Badge, Banner, Button, Card, Field, IconButton, Input } from "@app/ui";
import type { FormEvent } from "react";
import { type RowActions, rowActions } from "../lib/account-rules.ts";
import type { ColumnDef } from "./data-table.tsx";
import type { DataTableFilterDefinition } from "./data-table-filters.tsx";
import { QueryTable } from "./query-table.tsx";

export interface AddForm {
  username: string;
  displayName: string;
  role: Role;
  password: string;
}

const SELECT =
  "min-h-11 w-full rounded-lg border border-border bg-background px-3 text-base focus-visible:outline-2 focus-visible:outline-primary";

const FILTERS: DataTableFilterDefinition[] = [
  {
    id: "role",
    label: "Role",
    operators: ["exact"],
    options: ["SuperAdmin", "Manager", "Waiter", "Kitchen"].map((r) => ({ label: r, value: r })),
    placeholder: "Choose a role",
  },
  {
    id: "status",
    label: "Status",
    operators: ["exact"],
    options: [
      { label: "active", value: "active" },
      { label: "locked", value: "locked" },
    ],
    placeholder: "Choose a status",
  },
];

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
  const columns: ColumnDef<StaffAccountView, unknown>[] = [
    {
      id: "displayName",
      accessorKey: "displayName",
      header: "Display name",
      cell: ({ row }) => <span className="font-semibold">{row.original.displayName}</span>,
    },
    {
      id: "username",
      accessorKey: "username",
      header: "Username",
      cell: ({ row }) => <span className="text-sm text-slate-600">{row.original.username}</span>,
    },
    {
      id: "role",
      accessorKey: "role",
      header: "Role",
      cell: ({ row }) => <Badge>{row.original.role}</Badge>,
    },
    {
      id: "status",
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => (
        <Badge tone={row.original.status === "active" ? "ready" : "cancelled"}>{row.original.status}</Badge>
      ),
    },
    {
      id: "actions",
      header: "Actions",
      enableSorting: false,
      cell: ({ row }) => {
        const a = row.original;
        const actions: RowActions = rowActions(viewer, a);
        return (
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
              <IconButton
                variant="outline"
                icon={ACTION_ICONS.lock.icon}
                label={`${ACTION_ICONS.lock.label} ${a.username}`}
                onClick={() => onStatus(a, "locked")}
                data-testid={`a1-lock-${a.username}`}
              />
            ) : null}
            {actions.unlock ? (
              <IconButton
                variant="outline"
                icon={ACTION_ICONS.unlock.icon}
                label={`${ACTION_ICONS.unlock.label} ${a.username}`}
                onClick={() => onStatus(a, "active")}
                data-testid={`a1-unlock-${a.username}`}
              />
            ) : null}
            {actions.resetPassword ? (
              <IconButton
                variant="outline"
                icon={ACTION_ICONS["reset-password"].icon}
                label={`${ACTION_ICONS["reset-password"].label} ${a.username}`}
                onClick={() => onResetting(resetting === a.staffAccountId ? null : a.staffAccountId)}
                data-testid={`a1-reset-${a.username}`}
              />
            ) : null}
          </div>
        );
      },
    },
  ];

  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-4 p-4">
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
      <QueryTable
        data={accounts}
        columns={columns}
        getRowId={(a) => a.staffAccountId}
        getValue={(a, id) => a[id as keyof StaffAccountView]}
        searchText={(a) => `${a.displayName} ${a.username}`}
        searchLabel="Search accounts"
        filterDefinitions={FILTERS}
        emptyText="No accounts yet."
        testId="a1-accounts"
        getRowProps={(a) => ({ "data-testid": `a1-account-${a.username}` })}
        expanded={resetting ? { [resetting]: true } : {}}
        renderExpandedRow={(row) => {
          const a = row.original;
          return (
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
              <Button onClick={() => onReset(a)} disabled={busy} data-testid={`a1-reset-save-${a.username}`}>
                Save password
              </Button>
            </div>
          );
        }}
      />
    </main>
  );
}
