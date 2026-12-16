import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { QueryTable } from "../src/components/query-table.tsx";
import { TabList, TabPanel, Tabs } from "../src/components/tabs.tsx";
import { ToolbarRow } from "../src/components/toolbar-row.tsx";

const TABS = [
  { value: "a", label: "Alpha", testId: "t-tab-a" },
  { value: "b", label: "Beta", testId: "t-tab-b" },
];
const noop = () => {};
const count = (html: string, needle: string) => html.split(needle).length - 1;

type Row = { id: string; name: string };
const table = (data: Row[], withSearch = true) => (
  <QueryTable
    data={data}
    columns={[{ id: "name", accessorFn: (r: Row) => r.name, header: "Name" }]}
    getRowId={(r) => r.id}
    getValue={(r, id) => r[id as keyof Row]}
    searchText={withSearch ? (r) => r.name : undefined}
    searchLabel="Search things"
    emptyText="Nothing yet."
    toolbarLead={<TabList />}
    toolbarExtra={
      <button type="button" data-testid="t-add">
        Add
      </button>
    }
  />
);

const page = (value: string, data: Row[] = [{ id: "1", name: "One" }], withSearch = true) =>
  renderToStaticMarkup(
    <Tabs idPrefix="t" value={value} onValueChange={noop} tabs={TABS} label="Sections">
      <TabPanel value="a">{table(data, withSearch)}</TabPanel>
      <TabPanel value="b">
        <ToolbarRow lead={<TabList />}>
          <button type="button" data-testid="t-add-b">
            Add
          </button>
        </ToolbarRow>
      </TabPanel>
    </Tabs>,
  );

describe("admin toolbar", () => {
  test("tab list, search and Add share one flex-wrap row, in that order (FR2.1, FR2.2, FR2.5)", () => {
    const html = page("a");
    const row = html.slice(html.indexOf('data-slot="toolbar"'));
    expect(html).toContain("flex flex-wrap items-center");
    const tab = row.indexOf('role="tablist"');
    const search = row.indexOf('aria-label="Search things"');
    const add = row.indexOf('data-testid="t-add"');
    expect(tab).toBeGreaterThan(-1);
    expect(search).toBeGreaterThan(tab);
    expect(add).toBeGreaterThan(search);
    // The first toolbar row ends only after the Add button, so all three are inside it.
    expect(row.indexOf("</div>", add)).toBeGreaterThan(add);
  });

  test("the page always holds exactly one tablist, whichever tab is selected", () => {
    expect(count(page("a"), 'role="tablist"')).toBe(1);
    expect(count(page("b"), 'role="tablist"')).toBe(1);
    expect(count(page("a"), 'data-testid="t-tab-a"')).toBe(1);
    expect(page("b")).toContain('aria-selected="true"');
  });

  test("a panel without search still puts the tab list and its action in the same row", () => {
    const html = page("b");
    const row = html.slice(html.indexOf('data-slot="toolbar"', html.indexOf('id="t-panel-b"')));
    expect(row.indexOf('role="tablist"')).toBeLessThan(row.indexOf('data-testid="t-add-b"'));
  });

  test("edge: no search box and an empty list still render the row and the empty text", () => {
    const html = page("a", [], false);
    expect(html).not.toContain('aria-label="Search things"');
    expect(html).toContain('data-testid="t-add"');
    expect(html).toContain("Nothing yet.");
  });

  test("edge: tab buttons keep the 44px touch height (NFR2)", () => {
    const html = page("a");
    const buttons = html.match(/<button[^>]*role="tab"[^>]*>/g) ?? [];
    expect(buttons.length).toBe(2);
    for (const b of buttons) expect(b).toContain("min-h-11");
  });
});
