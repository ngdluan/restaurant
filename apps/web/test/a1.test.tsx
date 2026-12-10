import { describe, expect, test } from "bun:test";
import type { StaffAccountView } from "@app/contracts";
import { renderToStaticMarkup } from "react-dom/server";
import { AccountsView } from "../src/components/accounts-view.tsx";
import { creatableRoles, rowActions } from "../src/lib/account-rules.ts";

const acct = (over: Partial<StaffAccountView>): StaffAccountView => ({
  staffAccountId: "x",
  username: "someone",
  displayName: "Some One",
  role: "Waiter",
  status: "active",
  isOwner: false,
  createdAt: "2026-12-09T00:00:00.000Z",
  ...over,
});

const noop = () => {};
function render(
  viewer: { id: string; role: "SuperAdmin" | "Manager" },
  accounts: StaffAccountView[],
  over = {},
) {
  return renderToStaticMarkup(
    <AccountsView
      viewer={viewer}
      accounts={accounts}
      roles={creatableRoles(viewer.role)}
      form={{ username: "", displayName: "", role: "Waiter", password: "" }}
      errors={{}}
      banner={null}
      busy={false}
      onForm={noop}
      onAdd={noop}
      onRole={noop}
      onStatus={noop}
      onReset={noop}
      resetting={null}
      onResetting={noop}
      resetValue=""
      onResetValue={noop}
      {...over}
    />,
  );
}

describe("U2 A1 accounts screen (US1.5)", () => {
  test("AC1.5.2 the role picker offers only the roles the viewer may create", () => {
    expect(creatableRoles("SuperAdmin")).toEqual(["Manager", "Waiter", "Kitchen"]);
    expect(creatableRoles("Manager")).toEqual(["Waiter", "Kitchen"]);
    expect(creatableRoles("Waiter" as never)).toEqual([]);
    const manager = render({ id: "m", role: "Manager" }, []);
    expect(manager).toContain("Add account");
    const select = /<select id="a1-role"[\s\S]*?<\/select>/.exec(manager)?.[0] ?? "";
    expect(select).toContain("Waiter");
    expect(select).toContain("Kitchen");
    expect(select).not.toContain("Manager");
    expect(select).not.toContain("SuperAdmin");
  });

  test("BR11.3 BR11.4 the owner and the viewer's own row get no role, lock or reset actions", () => {
    const viewer = { id: "owner", role: "SuperAdmin" as const };
    expect(rowActions(viewer, acct({ staffAccountId: "owner", isOwner: true, role: "SuperAdmin" }))).toEqual({
      changeRole: [],
      lock: false,
      unlock: false,
      resetPassword: false,
    });
    const other = rowActions(viewer, acct({ staffAccountId: "w", role: "Waiter" }));
    expect(other.changeRole).toEqual(["Manager", "Kitchen"]);
    expect(other.lock).toBe(true);
    expect(other.unlock).toBe(false);
    expect(rowActions(viewer, acct({ staffAccountId: "w", status: "locked" })).unlock).toBe(true);
    expect(rowActions({ id: "w", role: "Waiter" as never }, acct({}))).toEqual({
      changeRole: [],
      lock: false,
      unlock: false,
      resetPassword: false,
    });
  });

  test("AC1.5.3 'This username is taken.' sits under the username field and the other fields keep their values", () => {
    const html = render({ id: "m", role: "Manager" }, [], {
      errors: { username: "This username is taken." },
      form: { username: "taken", displayName: "Kept Name", role: "Kitchen", password: "kept-password" },
    });
    expect(html).toContain('id="a1-username-error"');
    expect(html).toContain("This username is taken.");
    expect(html).toContain('aria-describedby="a1-username-error"');
    expect(html).toContain('value="Kept Name"');
    expect(html).toContain('value="taken"');
  });

  test('a 403 banner reads "You don\'t have access"; row buttons carry test ids', () => {
    const html = render({ id: "m", role: "Manager" }, [acct({ staffAccountId: "w", username: "wally" })], {
      banner: "You don't have access",
    });
    expect(html).toContain("You don&#x27;t have access");
    expect(html).toContain('data-testid="a1-lock-wally"');
    expect(html).toContain('data-testid="a1-reset-wally"');
    expect(html).toContain('data-testid="a1-set-role-wally"');
  });

  test("AC1.5.5 a locked account shows Unlock, and the reset box opens for the chosen row only", () => {
    const html = render(
      { id: "m", role: "Manager" },
      [acct({ staffAccountId: "w", username: "wally", status: "locked" })],
      {
        resetting: "w",
      },
    );
    expect(html).toContain('data-testid="a1-unlock-wally"');
    expect(html).not.toContain('data-testid="a1-lock-wally"');
    expect(html).toContain('data-testid="a1-new-password-wally"');
  });
});
