import type { AdminTableView } from "@app/contracts";
import { Banner, Button, Card, Field, Input } from "@app/ui";
import type { FormEvent } from "react";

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
  onForm,
  onSubmit,
  onEdit,
  onCancel,
  onDelete,
}: {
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
  return (
    <main className="mx-auto flex max-w-3xl flex-col gap-4 p-4">
      <h1 className="text-2xl font-bold">Table setup</h1>
      {banner ? <Banner tone="error">{banner}</Banner> : null}
      {notice ? (
        <Banner tone="info" data-testid="m7-notice">
          {notice}
        </Banner>
      ) : null}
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
            {editing ? (
              <Button variant="outline" onClick={onCancel} data-testid="m7-cancel">
                Cancel
              </Button>
            ) : null}
          </div>
        </form>
      </Card>
      <ul className="flex flex-col gap-2" data-testid="m7-tables">
        {tables.map((t) => (
          <li key={t.tableId}>
            <Card className="flex flex-wrap items-center gap-3" data-testid={`m7-table-${t.name}`}>
              <span className="font-semibold">Table {t.name}</span>
              <span className="text-sm text-slate-600">
                {t.seats ? `${t.seats} seats` : ""} {t.area ?? ""}
              </span>
              <span className="ml-auto text-sm" data-testid={`m7-open-${t.name}`}>
                {t.openSessionCount} open {t.openSessionCount === 1 ? "session" : "sessions"}
              </span>
              <Button variant="outline" onClick={() => onEdit(t)} data-testid={`m7-edit-${t.name}`}>
                Edit
              </Button>
              <Button
                variant="danger"
                onClick={() => onDelete(t)}
                disabled={busy}
                data-testid={`m7-delete-${t.name}`}
              >
                Delete
              </Button>
            </Card>
          </li>
        ))}
      </ul>
    </main>
  );
}
