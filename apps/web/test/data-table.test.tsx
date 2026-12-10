import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import { type ColumnDef, DataTable } from "../src/components/data-table.tsx";
import { DataTableFilters } from "../src/components/data-table-filters.tsx";
import { DataTableSearch } from "../src/components/data-table-search.tsx";
import { DataTablePagination, pageWindow } from "../src/components/pagination.tsx";
import { QueryTable } from "../src/components/query-table.tsx";

interface Row {
  id: string;
  name: string;
  seats: number;
}

const columns: ColumnDef<Row, unknown>[] = [
  { id: "name", accessorKey: "name", header: "Name" },
  { id: "seats", accessorKey: "seats", header: "Seats" },
  { id: "actions", header: "Actions", enableSorting: false, cell: () => "…" },
];
const labels = {
  empty: "Nothing here",
  sortAscending: "Sort ascending",
  sortDescending: "Sort descending",
  sortNone: "Clear sort",
};
const rows: Row[] = [
  { id: "a", name: "Alpha", seats: 2 },
  { id: "b", name: "Beta", seats: 4 },
];

describe("common data table components", () => {
  test("FR1.1 renders a semantic table with a row per item and the caller's test ids", () => {
    const html = renderToStaticMarkup(
      <DataTable
        columns={columns}
        data={rows}
        getRowId={(r) => r.id}
        labels={labels}
        testId="tbl"
        getRowProps={(r) => ({ "data-testid": `row-${r.id}` })}
      />,
    );
    expect(html).toContain("<table");
    expect(html).toContain('data-testid="tbl"');
    expect(html).toContain('data-testid="row-a"');
    expect(html).toContain('data-testid="row-b"');
    expect(html).toContain("Alpha");
    expect(html).not.toContain("<ul");
  });

  test("FR1.3 sortable headers carry aria-sort; the actions column does not", () => {
    const html = renderToStaticMarkup(
      <DataTable columns={columns} data={rows} labels={labels} sorting={[{ id: "seats", desc: true }]} />,
    );
    expect(html).toContain('aria-sort="none"');
    expect(html).toContain('aria-sort="descending"');
    expect(html.match(/aria-sort=/g)).toHaveLength(2);
    expect(html).toContain("Seats: Clear sort");
  });

  test("empty state, loading state and expanded row", () => {
    const empty = renderToStaticMarkup(<DataTable columns={columns} data={[]} labels={labels} />);
    expect(empty).toContain("Nothing here");
    const loading = renderToStaticMarkup(<DataTable columns={columns} data={[]} labels={labels} loading />);
    expect(loading).toContain('aria-busy="true"');
    expect(loading).not.toContain("Nothing here");
    const open = renderToStaticMarkup(
      <DataTable
        columns={columns}
        data={rows}
        getRowId={(r) => r.id}
        labels={labels}
        expanded={{ b: true }}
        renderExpandedRow={(row) => <span>detail-{row.original.id}</span>}
      />,
    );
    expect(open).toContain("detail-b");
    expect(open).not.toContain("detail-a");
  });

  test("pagination shows the range, the current page and disables the ends", () => {
    const html = renderToStaticMarkup(
      <DataTablePagination
        page={1}
        pageCount={3}
        pageSize={10}
        total={25}
        from={1}
        to={10}
        onPageChange={() => {}}
        onPageSizeChange={() => {}}
      />,
    );
    expect(html).toContain("Showing 1-10 of 25");
    expect(html).toContain('aria-current="page"');
    expect(html).toMatch(/aria-label="Go to previous page"[^>]*disabled/);
    expect(html).not.toMatch(/aria-label="Go to next page"[^>]*disabled/);
    expect(pageWindow(5, 10)).toEqual([1, null, 4, 5, 6, null, 10]);
  });

  test("QueryTable applies the search, a filter, sorting and the page from its query state", () => {
    const data: Row[] = Array.from({ length: 30 }, (_, i) => ({ id: `r${i}`, name: `Item ${i}`, seats: i }));
    const get = (r: Row, id: string) => r[id as keyof Row];
    const base = { data, columns, getRowId: (r: Row) => r.id, getValue: get, emptyText: "none" };
    const searched = renderToStaticMarkup(
      <QueryTable {...base} searchText={(r) => r.name} initialQuery={{ search: "item 2" }} />,
    );
    expect(searched).toContain("Showing 1-10 of 11"); // Item 2, Item 20..29
    const filtered = renderToStaticMarkup(
      <QueryTable {...base} initialQuery={{ filters: [{ id: "seats", operator: "gte", value: "25" }] }} />,
    );
    expect(filtered).toContain("Showing 1-5 of 5");
    const sorted = renderToStaticMarkup(
      <QueryTable {...base} initialQuery={{ sorting: [{ id: "seats", desc: true }], pageSize: 3 }} />,
    );
    expect(sorted).toContain("Item 29");
    expect(sorted).not.toContain("Item 26");
    const none = renderToStaticMarkup(
      <QueryTable {...base} initialQuery={{ search: "zzz" }} searchText={(r) => r.name} />,
    );
    expect(none).toContain("No results match your search or filters.");
    expect(renderToStaticMarkup(<QueryTable {...base} data={[]} />)).toContain("none");
  });

  test("search and filter bars render their controls and the active filter chips", () => {
    const search = renderToStaticMarkup(
      <DataTableSearch
        value="pho"
        onValueChange={() => {}}
        placeholder="Search"
        ariaLabel="Search dishes"
        clearLabel="Clear search"
      />,
    );
    expect(search).toContain('aria-label="Search dishes"');
    expect(search).toContain('aria-label="Clear search"');
    const filters = renderToStaticMarkup(
      <DataTableFilters
        filters={[{ id: "zone", operator: "exact", value: "in" }]}
        definitions={[{ id: "zone", label: "Zone", options: [{ label: "Indoor", value: "in" }] }]}
        onFiltersChange={() => {}}
        labels={{
          add: "Add filter",
          clear: "Clear filters",
          field: "Field",
          operator: "Operator",
          value: "Value",
          valueTo: "To",
          apply: "Apply",
          operators: { exact: "is", like: "contains", gte: "at least", lte: "at most", between: "between" },
        }}
      />,
    );
    expect(filters).toContain("Add filter");
    expect(filters).toContain("Zone: is Indoor");
    expect(filters).toContain("Clear filters");
  });
});
