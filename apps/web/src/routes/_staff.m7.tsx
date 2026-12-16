import type { AdminTableView } from "@app/contracts";
import { createFileRoute } from "@tanstack/react-router";
import { type FormEvent, useState } from "react";
import {
  BLANK_TABLE,
  deleteMessage,
  IN_USE_TEXT,
  type TableForm,
  TablesAdminView,
  tableBody,
} from "../components/tables-admin-view.tsx";
import { FORBIDDEN_TEXT } from "../lib/account-rules.ts";
import { adminApi, fieldErrors } from "../lib/admin.ts";
import { ApiError, errorText } from "../lib/api.ts";
import { useAsync } from "../lib/hooks.ts";

export const Route = createFileRoute("/_staff/m7")({ component: TablesAdminScreen });

/** M7: add, rename, resize and delete tables; a table with open sessions cannot be deleted (US1.3). */
function TablesAdminScreen() {
  const tables = useAsync(() => adminApi.listTables(), "m7-tables");
  const [form, setForm] = useState<TableForm>(BLANK_TABLE);
  const [editing, setEditing] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [banner, setBanner] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [formOpen, setFormOpen] = useState(false);

  function fail(e: unknown) {
    setErrors(fieldErrors(e));
    if (e instanceof ApiError && e.code === "TABLE_NAME_TAKEN") setErrors({ name: e.message });
    else if (e instanceof ApiError && e.code === "CONFLICT_IN_USE") setBanner(IN_USE_TEXT);
    else if (e instanceof ApiError && e.status === 403) setBanner(FORBIDDEN_TEXT);
    else if (!(e instanceof ApiError && e.status === 400)) setBanner(errorText(e));
  }

  async function run(action: () => Promise<unknown>): Promise<boolean> {
    setBusy(true);
    setErrors({});
    setBanner(null);
    setNotice(null);
    try {
      await action();
      return true;
    } catch (e) {
      fail(e);
      return false;
    } finally {
      setBusy(false);
      tables.reload(); // the list is read again after every action
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const body = tableBody(form);
    const ok = await run(() => (editing ? adminApi.patchTable(editing, body) : adminApi.createTable(body)));
    if (ok) {
      setForm(BLANK_TABLE);
      setEditing(null);
      setFormOpen(false);
    }
  }

  async function remove(table: AdminTableView) {
    setBusy(true);
    setErrors({});
    setBanner(null);
    try {
      const { result } = await adminApi.deleteTable(table.tableId);
      setNotice(deleteMessage(result, table.name));
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
      tables.reload();
    }
  }

  return (
    <TablesAdminView
      tables={tables.data ?? []}
      form={form}
      editing={editing}
      errors={errors}
      banner={banner ?? (tables.error ? errorText(tables.error) : null)}
      notice={notice}
      busy={busy}
      formOpen={formOpen}
      onAdd={() => {
        setEditing(null);
        setForm(BLANK_TABLE);
        setErrors({});
        setFormOpen(true);
      }}
      onForm={setForm}
      onSubmit={submit}
      onEdit={(t) => {
        setFormOpen(true);
        setEditing(t.tableId);
        setForm({ name: t.name, seats: t.seats === null ? "" : String(t.seats), area: t.area ?? "" });
        setErrors({});
      }}
      onCancel={() => {
        setFormOpen(false);
        setEditing(null);
        setForm(BLANK_TABLE);
        setErrors({});
      }}
      onDelete={(t) => void remove(t)}
    />
  );
}
