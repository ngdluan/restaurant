import type { AdminTableView } from "@app/contracts";
import { ACTION_ICONS, Banner, Button, Card, Field, IconButton, Input } from "@app/ui";
import type { FormEvent } from "react";
import type { ColumnDef } from "./data-table.tsx";
import type { DataTableFilterDefinition } from "./data-table-filters.tsx";
import { QueryTable } from "./query-table.tsx";

export interface TableForm {
  name: string;
  seats: string;
  area: string;
}

export const BLANK_TABLE: TableForm = { name: "", seats: "", area: "" };
export const IN_USE_TEXT = "Close all sessions on this table first";

/** "" means no seat count; otherwise a whole number the server then checks (BR13.1). */
export function parseSeats(text: string): number | null {
  const t = text.trim();
  if (t === "") return null;
  const n = Number(t);
  return Number.isInteger(n) ? n : Number.NaN;
}

/** The request body of the form; NaN seats are left to the server to reject per field. */
export function tableBody(form: TableForm): { name: string; seats: number | null; area: string | null } {
  return { name: form.name, seats: parseSeats(form.seats), area: form.area.trim() === "" ? null : form.area };
}

export function deleteMessage(result: "deleted" | "archived", name: string): string {
  return result === "deleted"
    ? `Table ${name} was deleted.`
    : `Table ${name} was archived (its past orders are kept).`;
}

/** Presentational M7: table list with open-session counts, and the add / edit form. */
export function TablesAdminView({
  tables,
  form,
  editing,
  errors,
  banner,
  notice,
  busy,
  formOpen,
  onAdd,
  onForm,
  onSubmit,
  onEdit,
  onCancel,
  onDelete,
}: {
  /** The add / edit form is only in the page while this is true. */
  formOpen: boolean;
  onAdd: () => void;
  tables: AdminTableView[];
  form: TableForm;
  editing: string | null;
  errors: Record<string, string>;
  banner: string | null;
  notice: string | null;
  busy: boolean;
  onForm: (next: TableForm) => void;
  onSubmit: (event: FormEvent) => void;
  onEdit: (table: AdminTableView) => void;
  onCancel: () => void;
  onDelete: (table: AdminTableView) => void;
}) {
  const areas = [...new Set(tables.map((t) => t.area).filter((a): a is string => !!a))].sort();
  const areaFilters: DataTableFilterDefinition[] = [
    {
      id: "area",
      label: "Area",
      operators: ["exact"],
      options: areas.map((a) => ({ label: a, value: a })),
      placeholder: "Choose an area",
    },
  ];
  const columns: ColumnDef<AdminTableView, unknown>[] = [
    {
      id: "name",
      accessorFn: (t) => t.name,
      header: "Table",
      cell: ({ row }) => <span className="font-semibold">Table {row.original.name}</span>,
    },
    {
      id: "seats",
      accessorFn: (t) => t.seats ?? 0,
      header: "Seats",
      cell: ({ row }) => (row.original.seats ? `${row.original.seats} seats` : ""),
    },
    {
      id: "area",
      accessorFn: (t) => t.area ?? "",
      header: "Area",
      cell: ({ row }) => row.original.area ?? "",
    },
    {
      id: "openSessionCount",
      accessorFn: (t) => t.openSessionCount,
      header: "Open sessions",
      cell: ({ row }) => (
        <span className="text-sm" data-testid={`m7-open-${row.original.name}`}>
          {row.original.openSessionCount} open {row.original.openSessionCount === 1 ? "session" : "sessions"}
        </span>
      ),
    },
    {
      id: "actions",
      header: "Actions",
      enableSorting: false,
      cell: ({ row }) => {
        const t = row.original;
        return (
          <div className="flex flex-wrap justify-end gap-2">
            <IconButton
              variant="outline"
              icon={ACTION_ICONS.edit.icon}
              label={`${ACTION_ICONS.edit.label} ${t.name}`}
              onClick={() => onEdit(t)}
              data-testid={`m7-edit-${t.name}`}
            />
            <IconButton
              variant="danger"
              icon={ACTION_ICONS.delete.icon}
              label={`${ACTION_ICONS.delete.label} ${t.name}`}
              onClick={() => onDelete(t)}
              disabled={busy}
              data-testid={`m7-delete-${t.name}`}
            />
          </div>
        );
      },
    },
  ];

  return (
    <main className="mx-auto flex max-w-6xl flex-col gap-4 p-4">
      <h1 className="text-2xl font-bold">Table setup</h1>
      {banner ? <Banner tone="error">{banner}</Banner> : null}
      {notice ? (
        <Banner tone="info" data-testid="m7-notice">
          {notice}
        </Banner>
      ) : null}
      {formOpen ? (
        <Card>
          <form onSubmit={onSubmit} className="flex flex-col gap-3" data-testid="m7-form">
            <h2 className="text-lg font-semibold">{editing ? "Edit table" : "Add table"}</h2>
            <Field controlId="m7-name" label="Table name" error={errors.name}>
              <Input
                id="m7-name"
                value={form.name}
                maxLength={20}
                onChange={(e) => onForm({ ...form, name: e.target.value })}
                aria-describedby={errors.name ? "m7-name-error" : undefined}
                data-testid="m7-name"
                required
              />
            </Field>
            <Field controlId="m7-seats" label="Seats" error={errors.seats}>
              <Input
                id="m7-seats"
                inputMode="numeric"
                value={form.seats}
                onChange={(e) => onForm({ ...form, seats: e.target.value })}
                aria-describedby={errors.seats ? "m7-seats-error" : undefined}
                data-testid="m7-seats"
              />
            </Field>
            <Field controlId="m7-area" label="Area" error={errors.area}>
              <Input
                id="m7-area"
                value={form.area}
                maxLength={40}
                onChange={(e) => onForm({ ...form, area: e.target.value })}
                aria-describedby={errors.area ? "m7-area-error" : undefined}
                data-testid="m7-area"
              />
            </Field>
            <div className="flex gap-2">
              <Button type="submit" disabled={busy} data-testid="m7-save">
                {editing ? "Save table" : "Add table"}
              </Button>
              <Button variant="outline" onClick={onCancel} data-testid="m7-cancel">
                Cancel
              </Button>
            </div>
          </form>
        </Card>
      ) : null}
      <QueryTable
        toolbarExtra={
          formOpen ? null : (
            <Button className="ml-auto" onClick={onAdd} data-testid="m7-add">
              Add table
            </Button>
          )
        }
        data={tables}
        columns={columns}
        getRowId={(t) => t.tableId}
        getValue={(t, id) => t[id as keyof AdminTableView]}
        searchText={(t) => `${t.name} ${t.area ?? ""}`}
        searchLabel="Search tables"
        filterDefinitions={areaFilters}
        emptyText="No tables yet."
        testId="m7-tables"
        getRowProps={(t) => ({ "data-testid": `m7-table-${t.name}` })}
      />
    </main>
  );
}
