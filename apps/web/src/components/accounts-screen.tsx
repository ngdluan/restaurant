import type { Role, StaffAccountView } from "@app/contracts";
import { type FormEvent, type ReactNode, useState } from "react";
import { creatableRoles, FORBIDDEN_TEXT } from "../lib/account-rules.ts";
import { adminApi, fieldErrors } from "../lib/admin.ts";
import { ApiError, errorText } from "../lib/api.ts";
import { useAsync } from "../lib/hooks.ts";
import { useStaff } from "../lib/staff.ts";
import { AccountsView, type AddForm, type EditForm } from "./accounts-view.tsx";

/**
 * Accounts in the viewer's scope: add account (form opens on demand, with an email), change role, lock/unlock and
 * fix another person's display name and email (US1.5, FR2-FR5). Passwords are set when the account is created and
 * changed only by their owner on the Profile page. Used as the A1 home screen and as the "Users" tab of the user
 * management screen (`embedded`).
 */
export function AccountsScreen({
  embedded = false,
  toolbarLead,
}: {
  embedded?: boolean;
  /** Placed before the search box (the Users screen passes its tab list). */
  toolbarLead?: ReactNode;
}) {
  const me = useStaff();
  const accounts = useAsync(() => adminApi.listAccounts(), "accounts");
  const roles = creatableRoles(me.role);
  const blank: AddForm = {
    username: "",
    displayName: "",
    email: "",
    role: roles[0] ?? "Waiter",
    password: "",
  };
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState<AddForm>(blank);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<EditForm>({ displayName: "", email: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [banner, setBanner] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  /** `prefix` renames the server's field keys so the inline edit shows them under its own inputs. */
  function fail(error: unknown, prefix = "") {
    const fields = fieldErrors(error);
    setErrors(
      prefix
        ? Object.fromEntries(
            Object.entries(fields).map(([k, v]) => [`${prefix}${k.charAt(0).toUpperCase()}${k.slice(1)}`, v]),
          )
        : fields,
    );
    if (error instanceof ApiError && error.status === 403) setBanner(FORBIDDEN_TEXT);
    else if (error instanceof ApiError && error.code === "USERNAME_TAKEN") {
      setErrors({ username: error.message }); // under the field, other fields keep their values
      setBanner(null);
    } else if (error instanceof ApiError && Object.keys(fields).length > 0) setBanner(null);
    else if (error instanceof ApiError && error.status === 400) setBanner(null);
    else setBanner(errorText(error));
  }

  async function run(action: () => Promise<unknown>, prefix = ""): Promise<boolean> {
    setBusy(true);
    setErrors({});
    setBanner(null);
    try {
      await action();
      return true;
    } catch (e) {
      fail(e, prefix);
      return false;
    } finally {
      setBusy(false);
    }
  }

  function openForm() {
    setEditingId(null);
    setErrors({});
    setBanner(null);
    setForm(blank);
    setFormOpen(true);
  }

  function cancelForm() {
    setForm(blank);
    setErrors({});
    setBanner(null);
    setFormOpen(false);
  }

  async function add(event: FormEvent) {
    event.preventDefault();
    if (await run(() => adminApi.createAccount(form))) {
      setForm(blank);
      setFormOpen(false);
      accounts.reload();
    }
  }

  const patch = async (
    a: StaffAccountView,
    body: Parameters<typeof adminApi.patchAccount>[1],
    prefix = "",
  ) => {
    const ok = await run(() => adminApi.patchAccount(a.staffAccountId, body), prefix);
    accounts.reload();
    return ok;
  };

  function startEdit(a: StaffAccountView | null) {
    setErrors({});
    setBanner(null);
    if (a) setFormOpen(false);
    setEditingId(a ? a.staffAccountId : null);
    setEditForm({ displayName: a?.displayName ?? "", email: a?.email ?? "" });
  }

  return (
    <AccountsView
      embedded={embedded}
      toolbarLead={toolbarLead}
      viewer={{ id: me.staffAccountId, role: me.role }}
      accounts={accounts.data ?? []}
      roles={roles}
      formOpen={formOpen}
      form={form}
      editingId={editingId}
      editForm={editForm}
      errors={errors}
      banner={banner ?? (accounts.error ? errorText(accounts.error) : null)}
      busy={busy}
      onOpenForm={openForm}
      onCancel={cancelForm}
      onForm={setForm}
      onAdd={add}
      onRole={(a, role: Role) => void patch(a, { role })}
      onStatus={(a, status) => void patch(a, { status })}
      onEdit={startEdit}
      onEditForm={setEditForm}
      onEditSave={async (a) => {
        if (await patch(a, { displayName: editForm.displayName, email: editForm.email }, "edit"))
          setEditingId(null);
      }}
    />
  );
}
