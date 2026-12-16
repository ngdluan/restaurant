import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { AccountsScreen } from "../components/accounts-screen.tsx";
import { type MatrixDraft, PermissionsMatrixView } from "../components/permissions-matrix-view.tsx";
import { TabList, TabPanel, Tabs } from "../components/tabs.tsx";
import { ToolbarRow } from "../components/toolbar-row.tsx";
import { FORBIDDEN_TEXT } from "../lib/account-rules.ts";
import { adminApi } from "../lib/admin.ts";
import { ApiError, errorText } from "../lib/api.ts";
import { useReloadMe, useStaff } from "../lib/staff.ts";

export const Route = createFileRoute("/_staff/m9")({ component: UsersScreen });

type UsersTab = "users" | "permissions";

/**
 * M9 "Users": user management. Tab "Users" is the account list of the old A1 screen; tab "Permissions" is the
 * role x permission matrix that replaced "Kitchen access" (FR2.1, FR2.2). Each tab shows when the caller may use it.
 */
function UsersScreen() {
  const me = useStaff();
  const canUsers = me.permissions.includes("users.manage");
  const canPermissions = me.permissions.includes("permissions.manage");
  const tabs = [
    ...(canUsers ? [{ value: "users", label: "Users", testId: "m9-tab-users" }] : []),
    ...(canPermissions ? [{ value: "permissions", label: "Permissions", testId: "m9-tab-permissions" }] : []),
  ];
  const [tab, setTab] = useState<UsersTab>(canUsers ? "users" : "permissions");

  return (
    <main className="mx-auto flex max-w-6xl flex-col gap-4 p-4">
      <h1 className="text-2xl font-bold">User management</h1>
      {tabs.length === 0 ? <p>{FORBIDDEN_TEXT}</p> : null}
      {tabs.length > 0 ? (
        <Tabs
          idPrefix="m9"
          value={tab}
          onValueChange={(value) => setTab(value as UsersTab)}
          tabs={tabs}
          label="User management"
        >
          {canUsers ? (
            <TabPanel value="users">
              <AccountsScreen embedded toolbarLead={<TabList />} />
            </TabPanel>
          ) : null}
          {canPermissions ? (
            <TabPanel value="permissions">
              <div className="flex flex-col gap-4">
                <ToolbarRow lead={<TabList />} />
                <PermissionsPanel />
              </div>
            </TabPanel>
          ) : null}
        </Tabs>
      ) : null}
    </main>
  );
}

/** Loads the matrix, edits it on screen, saves it with one PUT; then re-reads the caller's own permissions. */
function PermissionsPanel() {
  const reloadMe = useReloadMe();
  const [roles, setRoles] = useState<string[]>([]);
  const [permissions, setPermissions] = useState<string[]>([]);
  const [matrix, setMatrix] = useState<MatrixDraft | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    adminApi
      .getPermissions()
      .then((view) => {
        if (cancelled) return;
        setRoles(view.roles);
        setPermissions(view.permissions);
        setMatrix(view.matrix);
      })
      .catch((e: unknown) => {
        if (!cancelled) setBanner(e instanceof ApiError && e.status === 403 ? FORBIDDEN_TEXT : errorText(e));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function save() {
    if (!matrix) return;
    setBusy(true);
    setBanner(null);
    setSuccess(null);
    try {
      const view = await adminApi.setPermissions(matrix);
      setMatrix(view.matrix);
      setSuccess("Saved");
      reloadMe();
    } catch (e) {
      setBanner(e instanceof ApiError && e.status === 403 ? FORBIDDEN_TEXT : errorText(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <PermissionsMatrixView
      roles={roles}
      permissions={permissions}
      matrix={matrix}
      banner={banner}
      success={success}
      busy={busy}
      onToggle={(role, permission, granted) => {
        setSuccess(null);
        setMatrix((current) =>
          current ? { ...current, [role]: { ...current[role], [permission]: granted } } : current,
        );
      }}
      onSave={() => void save()}
    />
  );
}
