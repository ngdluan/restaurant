// A1 / Users tab (FR2, FR3, FR4, FR5): the account table, an "Add account" button that opens the form on demand,
// and inline editing of another person's display name and email. There is no password reset here (FR4.1).
import type { Role, StaffAccountView } from "@app/contracts";
import { ACTION_ICONS, Badge, Banner, Button, Card, Field, IconButton, Input } from "@app/ui";
import type { FormEvent, ReactNode } from "react";
import { type RowActions, rowActions } from "../lib/account-rules.ts";
import type { ColumnDef } from "./data-table.tsx";
import type { DataTableFilterDefinition } from "./data-table-filters.tsx";
import { QueryTable } from "./query-table.tsx";

export interface AddForm {
  username: string;
  displayName: string;
  email: string;
  role: Role;
  password: string;
}

/** The inline edit of one existing account (FR5.1). */
export interface EditForm {
  displayName: string;
  email: string;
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

function PageShell({ children }: { children: ReactNode }) {
  return (
    <main className="mx-auto flex max-w-6xl flex-col gap-4 p-4">
      <h1 className="text-2xl font-bold">Accounts</h1>
      {children}
    </main>
  );
}

function EmbeddedShell({ children }: { children: ReactNode }) {
  return <div className="mx-auto flex w-full max-w-6xl flex-col gap-4">{children}</div>;
}

export interface AccountsViewProps {
  /** True inside the Users screen: no page heading and no own `<main>`. */
  embedded?: boolean;
  /** Placed before the search box in the toolbar row (the Users screen passes its tab list here). */
  toolbarLead?: ReactNode;
  viewer: { id: string; role: Role };
  accounts: StaffAccountView[];
  roles: Role[];
  /** The add form shows only after "Add account" and closes on save or Cancel (FR3). */
  formOpen: boolean;
  form: AddForm;
  /** The account whose name/email is being edited inline, if any (FR5.1). */
  editingId: string | null;
  editForm: EditForm;
  errors: Record<string, string>;
  banner: string | null;
  busy: boolean;
  onOpenForm: () => void;
  onCancel: () => void;
  onForm: (next: AddForm) => void;
  onAdd: (event: FormEvent) => void;
  onRole: (account: StaffAccountView, role: Role) => void;
  onStatus: (account: StaffAccountView, status: "active" | "locked") => void;
  onEdit: (account: StaffAccountView | null) => void;
  onEditForm: (next: EditForm) => void;
  onEditSave: (account: StaffAccountView) => void;
}

/** Presentational A1: the account table and the "Add account" form. State lives in the screen. */
export function AccountsView({
  viewer,
  accounts,
  roles,
  formOpen,
  form,
  editingId,
  editForm,
  errors,
  banner,
  busy,
  onOpenForm,
  onCancel,
  onForm,
  onAdd,
  onRole,
  onStatus,
  onEdit,
  onEditForm,
  onEditSave,
  embedded = false,
  toolbarLead,
}: AccountsViewProps) {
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
      id: "email",
      accessorKey: "email",
      header: "Email",
      cell: ({ row }) => (
        <span className="text-sm text-slate-600" data-testid={`a1-email-${row.original.username}`}>
          {row.original.email ?? "-"}
        </span>
      ),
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
            {actions.editProfile ? (
              <IconButton
                variant="outline"
                icon={ACTION_ICONS.edit.icon}
                label={`${ACTION_ICONS.edit.label} ${a.username}`}
                onClick={() => onEdit(editingId === a.staffAccountId ? null : a)}
                data-testid={`a1-edit-${a.username}`}
              />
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
          </div>
        );
      },
    },
  ];

  // On its own (the A1 home screen) it is the page; inside the Users screen it is one tab and the page owns the title.
  const Shell = embedded ? EmbeddedShell : PageShell;
  return (
    <Shell>
      {banner ? <Banner tone="error">{banner}</Banner> : null}
      {roles.length > 0 && formOpen ? (
        <Card>
          <form onSubmit={onAdd} className="flex flex-col gap-3" data-testid="a1-add-form">
            <h2 className="text-lg font-semibold">Add account</h2>
            <div className="grid gap-3 sm:grid-cols-2">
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
              <Field controlId="a1-email" label="Email" error={errors.email}>
                <Input
                  id="a1-email"
                  type="email"
                  autoCapitalize="none"
                  autoComplete="off"
                  value={form.email}
                  onChange={(e) => onForm({ ...form, email: e.target.value })}
                  aria-describedby={errors.email ? "a1-email-error" : undefined}
                  data-testid="a1-email"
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
                label="Initial password"
                error={errors.password}
                hint="At least 8 characters. The person can change it on their Profile page."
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
            </div>
            <div className="flex gap-2">
              <Button type="submit" disabled={busy} data-testid="a1-save">
                Save account
              </Button>
              <Button variant="outline" onClick={onCancel} data-testid="a1-cancel">
                Cancel
              </Button>
            </div>
          </form>
        </Card>
      ) : null}
      <QueryTable
        toolbarLead={toolbarLead}
        toolbarExtra={
          roles.length > 0 && !formOpen ? (
            <Button className="ml-auto" onClick={onOpenForm} data-testid="a1-add">
              Add account
            </Button>
          ) : null
        }
        data={accounts}
        columns={columns}
        getRowId={(a) => a.staffAccountId}
        getValue={(a, id) => a[id as keyof StaffAccountView]}
        searchText={(a) => `${a.displayName} ${a.username} ${a.email ?? ""}`}
        searchLabel="Search accounts"
        filterDefinitions={FILTERS}
        emptyText="No accounts yet."
        testId="a1-accounts"
        getRowProps={(a) => ({ "data-testid": `a1-account-${a.username}` })}
        expanded={editingId ? { [editingId]: true } : {}}
        renderExpandedRow={(row) => {
          const a = row.original;
          return (
            <form
              className="flex flex-wrap items-start gap-2"
              data-testid={`a1-edit-form-${a.username}`}
              onSubmit={(event) => {
                event.preventDefault();
                onEditSave(a);
              }}
            >
              <div className="min-w-48 flex-1">
                <Field
                  controlId={`a1-edit-name-${a.username}`}
                  label="Display name"
                  error={errors.editDisplayName}
                >
                  <Input
                    id={`a1-edit-name-${a.username}`}
                    value={editForm.displayName}
                    onChange={(e) => onEditForm({ ...editForm, displayName: e.target.value })}
                    data-testid={`a1-edit-name-${a.username}`}
                    required
                  />
                </Field>
              </div>
              <div className="min-w-48 flex-1">
                <Field controlId={`a1-edit-email-${a.username}`} label="Email" error={errors.editEmail}>
                  <Input
                    id={`a1-edit-email-${a.username}`}
                    type="email"
                    autoCapitalize="none"
                    value={editForm.email}
                    onChange={(e) => onEditForm({ ...editForm, email: e.target.value })}
                    data-testid={`a1-edit-email-${a.username}`}
                    required
                  />
                </Field>
              </div>
              <div className="flex gap-2 pt-7">
                <Button type="submit" disabled={busy} data-testid={`a1-edit-save-${a.username}`}>
                  Save
                </Button>
                <Button
                  variant="outline"
                  onClick={() => onEdit(null)}
                  data-testid={`a1-edit-cancel-${a.username}`}
                >
                  Cancel
                </Button>
              </div>
            </form>
          );
        }}
      />
    </Shell>
  );
}
