import { PERMISSION_LABELS, type Permission, SUPERADMIN_LOCKED_PERMISSIONS } from "@app/contracts";
import { Banner, Button, Card } from "@app/ui";
import type { FormEvent } from "react";

/** `matrix[role][permission]`, as edited on screen. */
export type MatrixDraft = Record<string, Record<string, boolean>>;

export interface PermissionsMatrixViewProps {
  roles: readonly string[];
  permissions: readonly string[];
  /** The matrix as edited on screen; null while it loads. */
  matrix: MatrixDraft | null;
  banner: string | null;
  success: string | null;
  busy: boolean;
  onToggle: (role: string, permission: string, granted: boolean) => void;
  onSave: () => void;
}

const labelOf = (permission: string): string => PERMISSION_LABELS[permission as Permission] ?? permission;

/** SuperAdmin always keeps these two, so nobody can lock themselves out (FR1.5); the box is shown on and disabled. */
export const isLockedCell = (role: string, permission: string): boolean =>
  role === "SuperAdmin" && SUPERADMIN_LOCKED_PERMISSIONS.includes(permission as Permission);

/**
 * The role x permission matrix (FR1.3): one row per permission, one checkbox per staff role. It replaced the
 * "Kitchen access" screen: operating the kitchen board is the permission `kitchen.operate`.
 */
export function PermissionsMatrixView(p: PermissionsMatrixViewProps) {
  const submit = (event: FormEvent) => {
    event.preventDefault();
    p.onSave();
  };
  return (
    <section className="flex flex-col gap-4" data-testid="permissions-panel">
      <p className="text-sm text-slate-600">
        Choose what each role may do. A change applies from the next request; nobody has to sign in again.
        SuperAdmin always keeps user and permission management.
      </p>
      {p.banner ? <Banner tone="error">{p.banner}</Banner> : null}
      {p.success ? (
        <Banner tone="info" data-testid="perm-saved">
          {p.success}
        </Banner>
      ) : null}
      {!p.matrix ? (
        <p>Loading...</p>
      ) : (
        <Card>
          <form onSubmit={submit} className="flex flex-col gap-3" data-testid="perm-form">
            <div className="overflow-x-auto">
              <table className="w-full text-left" data-testid="perm-table">
                <thead>
                  <tr>
                    <th scope="col" className="py-2 pr-4 text-sm font-semibold">
                      Permission
                    </th>
                    {p.roles.map((role) => (
                      <th key={role} scope="col" className="px-3 py-2 text-center text-sm font-semibold">
                        {role}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {p.permissions.map((permission) => (
                    <tr key={permission} className="border-t border-border">
                      <th scope="row" className="py-2 pr-4 text-sm font-medium">
                        {labelOf(permission)}
                        <span className="block text-xs font-normal text-slate-600">{permission}</span>
                      </th>
                      {p.roles.map((role) => {
                        const locked = isLockedCell(role, permission);
                        return (
                          <td key={role} className="px-3 py-2 text-center">
                            <input
                              type="checkbox"
                              className="h-5 w-5"
                              aria-label={`${role}: ${labelOf(permission)}`}
                              checked={locked ? true : (p.matrix?.[role]?.[permission] ?? false)}
                              disabled={p.busy || locked}
                              onChange={(e) => p.onToggle(role, permission, e.target.checked)}
                              data-testid={`perm-${role}-${permission}`}
                            />
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Button type="submit" disabled={p.busy} data-testid="perm-save">
              {p.busy ? "Saving..." : "Save"}
            </Button>
          </form>
        </Card>
      )}
    </section>
  );
}
