import { describe, expect, test } from "bun:test";
import type { AdminTableView } from "@app/contracts";
import { renderToStaticMarkup } from "react-dom/server";
import {
  BLANK_TABLE,
  deleteMessage,
  IN_USE_TEXT,
  parseSeats,
  TablesAdminView,
  tableBody,
} from "../src/components/tables-admin-view.tsx";

const table = (over: Partial<AdminTableView> = {}): AdminTableView => ({
  tableId: "t1",
  name: "7",
  seats: 4,
  area: "Indoor",
  openSessionCount: 2,
  ...over,
});
const noop = () => {};
const render = (over: Partial<Parameters<typeof TablesAdminView>[0]> = {}) =>
  renderToStaticMarkup(
    <TablesAdminView
      tables={[table()]}
      form={BLANK_TABLE}
      editing={null}
      errors={{}}
      banner={null}
      notice={null}
      busy={false}
      formOpen
      onAdd={noop}
      onForm={noop}
      onSubmit={noop}
      onEdit={noop}
      onCancel={noop}
      onDelete={noop}
      {...over}
    />,
  );

describe("U2 M7 table setup (US1.3)", () => {
  test("AC1.3.1 the list shows each table with its open-session count and edit / delete buttons", () => {
    const html = render({ tables: [table(), table({ tableId: "t2", name: "8", openSessionCount: 1 })] });
    expect(html).toContain("2 open sessions");
    expect(html).toContain("1 open session<");
    expect(html).toContain('data-testid="m7-edit-7"');
    expect(html).toContain('data-testid="m7-delete-8"');
  });

  test("FR3.1 edit / delete are icon buttons with aria-label and title, keeping data-testid", () => {
    const html = render();
    for (const id of ["m7-edit-7", "m7-delete-7"]) {
      const tag = html.match(new RegExp(`<button[^>]*data-testid="${id}"[^>]*>`))?.[0] ?? "";
      expect(tag, id).toContain("aria-label=");
      expect(tag, id).toContain("title=");
    }
    expect(html).not.toContain(">Edit<");
    expect(html).not.toContain(">Delete<");
  });

  test("AC1.3.2 a taken name shows under the name field; AC1.3.3 the in-use banner has the fixed text", () => {
    const html = render({
      errors: { name: "A table with this name already exists" },
      banner: IN_USE_TEXT,
    });
    expect(html).toContain('id="m7-name-error"');
    expect(html).toContain("A table with this name already exists");
    expect(html).toContain("Close all sessions on this table first");
  });

  test("AC1.3.4 the notice says whether the table was deleted or archived", () => {
    expect(deleteMessage("deleted", "7")).toContain("deleted");
    expect(deleteMessage("archived", "7")).toContain("archived");
    expect(render({ notice: deleteMessage("archived", "7") })).toContain("archived");
  });

  test("editing switches the form title and offers Cancel", () => {
    expect(render()).toContain("Add table");
    const edit = render({ editing: "t1", form: { name: "7", seats: "4", area: "Indoor" } });
    expect(edit).toContain("Edit table");
    expect(edit).toContain('data-testid="m7-cancel"');
    expect(edit).toContain('value="7"');
  });

  test("FR1.1 FR1.2 the form is hidden by default and Add opens it; while open, Add is hidden", () => {
    const closed = render({ formOpen: false });
    expect(closed).not.toContain('data-testid="m7-form"');
    expect(closed).toContain('data-testid="m7-add"');
    const open = render({ formOpen: true });
    expect(open).toContain('data-testid="m7-form"');
    expect(open).not.toContain('data-testid="m7-add"');
  });

  test("FR1.3 FR1.4 an open Add form has Cancel too; editing fills the form from the row", () => {
    const add = render({ formOpen: true, editing: null });
    expect(add).toContain("Add table");
    expect(add).toContain('data-testid="m7-cancel"');
    const edit = render({ formOpen: true, editing: "t1", form: { name: "9", seats: "6", area: "Patio" } });
    expect(edit).toContain('value="9"');
    expect(edit).toContain('value="Patio"');
  });

  test("FR1.5 a field error shows under the field only while the form is open", () => {
    const err = { name: "Name is required" };
    expect(render({ formOpen: true, errors: err })).toContain('id="m7-name-error"');
    expect(render({ formOpen: false, errors: err })).not.toContain("m7-name-error");
  });

  test("FR2.3 FR2.6 FR3.1 search and Add share one toolbar row, Add last; the shell is max-w-6xl", () => {
    const html = render({ formOpen: false });
    const row = html.slice(html.indexOf('data-slot="toolbar"'));
    expect(row.indexOf('aria-label="Search tables"')).toBeLessThan(row.indexOf('data-testid="m7-add"'));
    expect(html).toContain("max-w-6xl");
    expect(html).not.toContain("max-w-4xl");
  });

  test("edge: an empty list still offers Add", () => {
    const html = render({ tables: [], formOpen: false });
    expect(html).toContain("No tables yet.");
    expect(html).toContain('data-testid="m7-add"');
  });

  test("seats and area become the request body: empty means none, a non-integer is left for the server to refuse", () => {
    expect(parseSeats("")).toBeNull();
    expect(parseSeats(" 6 ")).toBe(6);
    expect(Number.isNaN(parseSeats("2.5"))).toBe(true);
    expect(tableBody({ name: "Bàn 7", seats: "", area: " " })).toEqual({
      name: "Bàn 7",
      seats: null,
      area: null,
    });
    expect(tableBody({ name: "A", seats: "4", area: "Patio" })).toEqual({
      name: "A",
      seats: 4,
      area: "Patio",
    });
  });

  test("FR2.4 the tables are a table with name, seats, area and an Area filter", () => {
    const html = render();
    expect(html).toMatch(/<table[^>]*data-testid="m7-tables"/);
    expect(html).toContain('data-testid="m7-table-7"');
    for (const head of ["Table", "Seats", "Area", "Open sessions"]) expect(html).toContain(head);
    expect(html).toContain('aria-label="Search tables"');
    expect(html).toContain("Add filter");
    expect(html).toContain("4 seats");
  });

  test("FR2.4 FR1.2 a long list is paged", () => {
    const many = Array.from({ length: 11 }, (_, i) => table({ tableId: `t${i}`, name: `T${i}` }));
    const html = render({ tables: many });
    expect(html).toContain("Showing 1-10 of 11");
    expect(html).not.toContain('data-testid="m7-table-T10"');
  });
});
