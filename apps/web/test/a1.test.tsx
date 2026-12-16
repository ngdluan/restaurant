import { describe, expect, test } from "bun:test";
import type { StaffAccountView } from "@app/contracts";
import { renderToStaticMarkup } from "react-dom/server";
import { AccountsView } from "../src/components/accounts-view.tsx";
import { TabList, TabPanel, Tabs } from "../src/components/tabs.tsx";
import { ToolbarRow } from "../src/components/toolbar-row.tsx";
import { creatableRoles, rowActions } from "../src/lib/account-rules.ts";

const acct = (over: Partial<StaffAccountView>): StaffAccountView => ({
  staffAccountId: "x",
  username: "someone",
  displayName: "Some One",
  email: "someone@example.test",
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
      formOpen={true}
      form={{ username: "", displayName: "", email: "", role: "Waiter", password: "" }}
      editingId={null}
      editForm={{ displayName: "", email: "" }}
      errors={{}}
      banner={null}
      busy={false}
      onOpenForm={noop}
      onCancel={noop}
      onForm={noop}
      onAdd={noop}
      onRole={noop}
      onStatus={noop}
      onEdit={noop}
      onEditForm={noop}
      onEditSave={noop}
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

  test("BR11.3 BR11.4 the owner and the viewer's own row get no role, lock or edit actions; no password reset exists", () => {
    const viewer = { id: "owner", role: "SuperAdmin" as const };
    expect(rowActions(viewer, acct({ staffAccountId: "owner", isOwner: true, role: "SuperAdmin" }))).toEqual({
      changeRole: [],
      lock: false,
      unlock: false,
      editProfile: false,
    });
    const other = rowActions(viewer, acct({ staffAccountId: "w", role: "Waiter" }));
    expect(other.changeRole).toEqual(["Manager", "Kitchen"]);
    expect(other.lock).toBe(true);
    expect(other.unlock).toBe(false);
    expect(other.editProfile).toBe(true);
    expect("resetPassword" in other).toBe(false);
    expect(rowActions(viewer, acct({ staffAccountId: "w", status: "locked" })).unlock).toBe(true);
    expect(rowActions({ id: "w", role: "Waiter" as never }, acct({}))).toEqual({
      changeRole: [],
      lock: false,
      unlock: false,
      editProfile: false,
    });
  });

  test("AC1.5.3 'This username is taken.' sits under the username field and the other fields keep their values", () => {
    const html = render({ id: "m", role: "Manager" }, [], {
      errors: { username: "This username is taken." },
      form: {
        username: "taken",
        displayName: "Kept Name",
        email: "kept@example.test",
        role: "Kitchen",
        password: "kept-password",
      },
    });
    expect(html).toContain('id="a1-username-error"');
    expect(html).toContain("This username is taken.");
    expect(html).toContain('aria-describedby="a1-username-error"');
    expect(html).toContain('value="Kept Name"');
    expect(html).toContain('value="taken"');
    expect(html).toContain('value="kept@example.test"');
  });

  test("FR2.1 an email error sits under the email field of the open form", () => {
    const html = render({ id: "m", role: "Manager" }, [], {
      errors: { email: "This email is already used." },
    });
    expect(html).toContain('id="a1-email-error"');
    expect(html).toContain("This email is already used.");
    expect(html).toContain('data-testid="a1-email"');
    expect(html).toContain('type="email"');
  });

  test("FR3.1 with the form closed only the Add account button shows; opened, the form has Save and Cancel", () => {
    const closed = render({ id: "m", role: "Manager" }, [], { formOpen: false });
    expect(closed).toContain('data-testid="a1-add"');
    expect(closed).not.toContain('data-testid="a1-add-form"');
    expect(closed).not.toContain('data-testid="a1-username"');
    const open = render({ id: "m", role: "Manager" }, []);
    expect(open).toContain('data-testid="a1-add-form"');
    expect(open).toContain('data-testid="a1-save"');
    expect(open).toContain('data-testid="a1-cancel"');
    expect(open).not.toContain('data-testid="a1-add"'); // the button is replaced by the form
    // A viewer who creates nothing never sees the button.
    expect(render({ id: "w", role: "Manager" }, [], { roles: [], formOpen: false })).not.toContain(
      'data-testid="a1-add"',
    );
  });

  test('a 403 banner reads "You don\'t have access"; row buttons carry test ids', () => {
    const html = render({ id: "m", role: "Manager" }, [acct({ staffAccountId: "w", username: "wally" })], {
      banner: "You don't have access",
    });
    expect(html).toContain("You don&#x27;t have access");
    expect(html).toContain('data-testid="a1-lock-wally"');
    expect(html).toContain('data-testid="a1-edit-wally"');
    expect(html).toContain('data-testid="a1-set-role-wally"');
  });

  test("FR4.1 FR5.1 a locked account shows Unlock; no reset-password control exists; the edit row opens for the chosen account only", () => {
    const html = render(
      { id: "m", role: "Manager" },
      [
        acct({ staffAccountId: "w", username: "wally", status: "locked" }),
        acct({ staffAccountId: "k", username: "kim" }),
      ],
      { editingId: "w", editForm: { displayName: "Wally Edited", email: "wally@example.test" } },
    );
    expect(html).toContain('data-testid="a1-unlock-wally"');
    expect(html).not.toContain('data-testid="a1-lock-wally"');
    expect(html).toContain('data-testid="a1-edit-form-wally"');
    expect(html).toContain('value="Wally Edited"');
    expect(html).toContain('data-testid="a1-edit-email-wally"');
    expect(html).toContain('data-testid="a1-edit-save-wally"');
    expect(html).toContain('data-testid="a1-edit-cancel-wally"');
    expect(html).not.toContain('data-testid="a1-edit-form-kim"');
    expect(html).not.toMatch(/a1-reset|a1-new-password|Reset password|Save password/);
  });

  test("lock / unlock / edit are icon buttons with aria-label and title, keeping data-testid", () => {
    const html = render({ id: "m", role: "Manager" }, [acct({ username: "wally" })]);
    for (const id of ["a1-lock-wally", "a1-edit-wally"]) {
      const tag = html.match(new RegExp(`<button[^>]*data-testid="${id}"[^>]*>`))?.[0] ?? "";
      expect(tag, id).toContain("aria-label=");
      expect(tag, id).toContain("title=");
    }
    expect(html).not.toContain(">Lock<");
  });

  test("FR2.1 FR3.3 the accounts are a table with an Email column, search, Role / Status filters", () => {
    const html = render({ id: "m", role: "Manager" }, [
      acct({ username: "wally", email: "wally@example.test" }),
    ]);
    expect(html).toMatch(/<table[^>]*data-testid="a1-accounts"/);
    expect(html).toContain('data-testid="a1-account-wally"');
    expect(html).toContain('data-testid="a1-email-wally"');
    expect(html).toContain("wally@example.test");
    for (const head of ["Display name", "Username", "Email", "Role", "Status", "Actions"])
      expect(html).toContain(head);
    expect(html).toContain('aria-label="Search accounts"');
    expect(html).toContain("Add filter");
    expect(html).toContain('aria-sort="none"');
  });

  test("FR2.1 inside the Users screen the accounts are one tab: no page heading and no second <main>", () => {
    const standalone = render({ id: "m", role: "Manager" }, []);
    expect(standalone).toContain("<main");
    expect(standalone).toContain(">Accounts</h1>");
    const embedded = render({ id: "m", role: "Manager" }, [acct({ username: "wally" })], { embedded: true });
    expect(embedded).not.toContain("<main");
    expect(embedded).not.toContain("<h1");
    expect(embedded).toContain('data-testid="a1-account-wally"');
    expect(embedded).toContain('data-testid="a1-add-form"');
  });

  test("FR2.1 FR2.3 FR2.6 FR3.1 search then Add share one toolbar row; Add is not in its own row; shell is max-w-6xl", () => {
    const html = render({ id: "m", role: "Manager" }, [acct({ username: "wally" })], { formOpen: false });
    const row = html.slice(html.indexOf('data-slot="toolbar"'));
    expect(row.indexOf('aria-label="Search accounts"')).toBeLessThan(row.indexOf('data-testid="a1-add"'));
    expect(html).not.toMatch(/<div class="flex items-center gap-3"><button[^>]*a1-add/);
    expect(html).toContain("max-w-6xl");
    expect(html).not.toContain("max-w-5xl");
  });

  test("FR2.4 inside the Users tabs the tab list leads the toolbar row; the Permissions panel has the tab list only", () => {
    const tabs = [
      { value: "users", label: "Users", testId: "m9-tab-users" },
      { value: "permissions", label: "Permissions", testId: "m9-tab-permissions" },
    ];
    const page = (value: string) =>
      renderToStaticMarkup(
        <Tabs idPrefix="m9" value={value} onValueChange={noop} tabs={tabs} label="User management">
          <TabPanel value="users">
            <TabList />
          </TabPanel>
          <TabPanel value="permissions">
            <ToolbarRow lead={<TabList />} />
          </TabPanel>
        </Tabs>,
      );
    // TabList needs a Tabs ancestor, so the view is wrapped the way the Users screen does it.
    const wrapped = renderToStaticMarkup(
      <Tabs idPrefix="m9" value="users" onValueChange={noop} tabs={tabs} label="User management">
        <TabPanel value="users">
          <AccountsView
            viewer={{ id: "m", role: "Manager" }}
            accounts={[acct({ username: "wally" })]}
            roles={creatableRoles("Manager")}
            formOpen={false}
            form={{ username: "", displayName: "", email: "", role: "Waiter", password: "" }}
            editingId={null}
            editForm={{ displayName: "", email: "" }}
            errors={{}}
            banner={null}
            busy={false}
            onOpenForm={noop}
            onCancel={noop}
            onForm={noop}
            onAdd={noop}
            onRole={noop}
            onStatus={noop}
            onEdit={noop}
            onEditForm={noop}
            onEditSave={noop}
            embedded
            toolbarLead={<TabList />}
          />
        </TabPanel>
      </Tabs>,
    );
    const row = wrapped.slice(wrapped.indexOf('data-slot="toolbar"'));
    expect(row.indexOf('role="tablist"')).toBeLessThan(row.indexOf('aria-label="Search accounts"'));
    expect(row.indexOf('aria-label="Search accounts"')).toBeLessThan(row.indexOf('data-testid="a1-add"'));
    const permissions = page("permissions");
    expect(permissions.match(/role="tablist"/g)).toHaveLength(1);
    expect(permissions).toContain('data-testid="m9-tab-users"');
    expect(permissions).not.toContain("Search");
    expect(permissions).not.toContain("a1-add");
  });

  test("edge: with no creatable role there is no Add button, and an empty list still shows the toolbar", () => {
    const html = render({ id: "m", role: "Manager" }, [], { roles: [], formOpen: false });
    expect(html).not.toContain('data-testid="a1-add"');
    expect(html).toContain("No accounts yet.");
    expect(html).toContain('aria-label="Search accounts"');
  });

  test("FR2.1 FR1.2 more than one page of accounts shows the first page and the pager", () => {
    const many = Array.from({ length: 12 }, (_, i) =>
      acct({ staffAccountId: `s${i}`, username: `user${i}` }),
    );
    const html = render({ id: "m", role: "Manager" }, many);
    expect(html).toContain("Showing 1-10 of 12");
    expect(html).toContain('data-testid="a1-account-user9"');
    expect(html).not.toContain('data-testid="a1-account-user10"');
    expect(render({ id: "m", role: "Manager" }, []).includes("No accounts yet.")).toBe(true);
  });
});
