import type { Role, StaffAccountView } from "@app/contracts";
import { createFileRoute } from "@tanstack/react-router";
import { type FormEvent, useState } from "react";
import { AccountsView, type AddForm } from "../components/accounts-view.tsx";
import { creatableRoles, FORBIDDEN_TEXT } from "../lib/account-rules.ts";
import { adminApi, fieldErrors } from "../lib/admin.ts";
import { ApiError, errorText } from "../lib/api.ts";
import { useAsync } from "../lib/hooks.ts";
import { useStaff } from "../lib/staff.ts";

export const Route = createFileRoute("/_staff/a1")({ component: AccountsScreen });

/** A1: accounts in the viewer's scope, add account, change role, lock/unlock, reset password (US1.5). */
function AccountsScreen() {
  const me = useStaff();
  const accounts = useAsync(() => adminApi.listAccounts(), "accounts");
  const roles = creatableRoles(me.role);
  const blank: AddForm = { username: "", displayName: "", role: roles[0] ?? "Waiter", password: "" };
  const [form, setForm] = useState<AddForm>(blank);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [banner, setBanner] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [resetting, setResetting] = useState<string | null>(null);
  const [resetValue, setResetValue] = useState("");

  function fail(error: unknown) {
    setErrors(fieldErrors(error));
    if (error instanceof ApiError && error.status === 403) setBanner(FORBIDDEN_TEXT);
    else if (error instanceof ApiError && error.code === "USERNAME_TAKEN") {
      setErrors({ username: error.message }); // under the field, other fields keep their values
      setBanner(null);
    } else if (error instanceof ApiError && error.status === 400) setBanner(null);
    else setBanner(errorText(error));
  }

  async function run(action: () => Promise<unknown>): Promise<boolean> {
    setBusy(true);
    setErrors({});
    setBanner(null);
    try {
      await action();
      return true;
    } catch (e) {
      fail(e);
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function add(event: FormEvent) {
    event.preventDefault();
    if (await run(() => adminApi.createAccount(form))) {
      setForm(blank);
      accounts.reload();
    }
  }
  const patch = async (a: StaffAccountView, body: Parameters<typeof adminApi.patchAccount>[1]) => {
    const ok = await run(() => adminApi.patchAccount(a.staffAccountId, body));
    accounts.reload();
    return ok;
  };

  return (
    <AccountsView
      viewer={{ id: me.staffAccountId, role: me.role }}
      accounts={accounts.data ?? []}
      roles={roles}
      form={form}
      errors={errors}
      banner={banner ?? (accounts.error ? errorText(accounts.error) : null)}
      busy={busy}
      onForm={setForm}
      onAdd={add}
      onRole={(a, role: Role) => void patch(a, { role })}
      onStatus={(a, status) => void patch(a, { status })}
      resetting={resetting}
      onResetting={(id) => {
        setResetting(id);
        setResetValue("");
        setErrors({});
      }}
      resetValue={resetValue}
      onResetValue={setResetValue}
      onReset={async (a) => {
        if (await patch(a, { newPassword: resetValue })) setResetting(null);
      }}
    />
  );
}
