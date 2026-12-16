import { afterEach, describe, expect, test } from "bun:test";
import { PERMISSIONS } from "@app/contracts";
import { renderToStaticMarkup } from "react-dom/server";
import { PermissionsMatrixView } from "../src/components/permissions-matrix-view.tsx";
import { adminApi } from "../src/lib/admin.ts";
import { ACCESS_REFRESH_MS } from "../src/lib/kitchen-access.ts";

// The "Kitchen access" screen (M9) became the role x permission matrix; operating the kitchen board is the
// permission `kitchen.operate`. This file keeps the kitchen-board switch checks and the refresh interval.

const noop = () => {};
const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

const ROLES = ["SuperAdmin", "Manager", "Waiter", "Kitchen"];
const MATRIX = Object.fromEntries(
  ROLES.map((role) => [role, Object.fromEntries(PERMISSIONS.map((p) => [p, role !== "Kitchen"]))]),
);
// Manager may not operate the kitchen board; everyone else may.
MATRIX.Manager = { ...MATRIX.Manager, "kitchen.operate": false };

const view = (over: Partial<Parameters<typeof PermissionsMatrixView>[0]> = {}) =>
  renderToStaticMarkup(
    <PermissionsMatrixView
      roles={ROLES}
      permissions={PERMISSIONS}
      matrix={MATRIX}
      banner={null}
      success={null}
      busy={false}
      onToggle={noop}
      onSave={noop}
      {...over}
    />,
  );

describe("M9 permissions matrix (FR1.3, FR2.2)", () => {
  test("FR1.3 one checkbox per role and permission, set from the saved matrix; the kitchen board switch is kitchen.operate", () => {
    const html = view();
    for (const role of ROLES)
      for (const permission of PERMISSIONS)
        expect(html).toContain(`data-testid="perm-${role}-${permission}"`);
    // Manager is off for kitchen.operate, the Waiter is on.
    const manager = html.match(/<input[^>]*data-testid="perm-Manager-kitchen\.operate"[^>]*>/)?.[0] ?? "";
    const waiter = html.match(/<input[^>]*data-testid="perm-Waiter-kitchen\.operate"[^>]*>/)?.[0] ?? "";
    expect(manager).not.toBe("");
    expect(manager).not.toContain("checked");
    expect(waiter).toContain('checked=""');
    expect(html).toContain('data-testid="perm-save"');
  });

  test("FR1.5 SuperAdmin's user and permission management boxes are on and cannot be changed", () => {
    const html = view();
    for (const permission of ["users.manage", "permissions.manage"]) {
      const tag =
        html.match(new RegExp(`<input[^>]*data-testid="perm-SuperAdmin-${permission}"[^>]*>`))?.[0] ?? "";
      expect(tag, permission).toContain("disabled");
      expect(tag, permission).toContain('checked=""');
    }
    const free = html.match(/<input[^>]*data-testid="perm-SuperAdmin-menu\.manage"[^>]*>/)?.[0] ?? "";
    expect(free).not.toContain("disabled");
  });

  test("while the matrix loads the form is not shown; a saved notice and an error banner show in place", () => {
    const loading = view({ matrix: null });
    expect(loading).toContain("Loading...");
    expect(loading).not.toContain("perm-form");
    expect(view({ success: "Saved" })).toContain('data-testid="perm-saved"');
    expect(view({ banner: "Nope" })).toContain("Nope");
  });

  test("FR1.3 saving sends one PUT /api/admin/permissions with the matrix and no Idempotency-Key", async () => {
    const seen: { url: string; init: RequestInit }[] = [];
    globalThis.fetch = (async (url: string, init: RequestInit) => {
      seen.push({ url, init });
      return new Response(JSON.stringify({ roles: ROLES, permissions: PERMISSIONS, matrix: MATRIX }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    }) as unknown as typeof fetch;
    const saved = await adminApi.setPermissions(MATRIX);
    expect(saved.matrix).toEqual(MATRIX);
    expect(seen).toHaveLength(1);
    expect(seen[0]?.url).toBe("/api/admin/permissions");
    expect(seen[0]?.init.method).toBe("PUT");
    expect(JSON.parse(String(seen[0]?.init.body))).toEqual({ matrix: MATRIX });
    const headers = (seen[0]?.init.headers ?? {}) as Record<string, string>;
    expect(headers["Idempotency-Key"]).toBeUndefined();
  });

  test("FR4.7 a board that missed the event re-reads its own switch at least every 30 seconds", () => {
    expect(ACCESS_REFRESH_MS).toBe(30_000);
  });
});
