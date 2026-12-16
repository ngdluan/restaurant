import type { ExpandedState } from "@tanstack/react-table";
import type * as React from "react";
import { applyTableQuery, type TableQuery, useTableQuery } from "../lib/data-table-search.ts";
import { type ColumnDef, DataTable, type DataTableProps } from "./data-table.tsx";
import { type DataTableFilterDefinition, DataTableFilters } from "./data-table-filters.tsx";
import { DataTableSearch } from "./data-table-search.tsx";
import { DataTablePagination } from "./pagination.tsx";

const DEFAULT_PAGE_SIZES = [10, 25, 50];

const FILTER_LABELS = {
  add: "Add filter",
  clear: "Clear filters",
  field: "Field",
  operator: "Operator",
  value: "Value",
  valueTo: "To",
  apply: "Apply filter",
  operators: { exact: "is", like: "contains", gte: "at least", lte: "at most", between: "between" },
} as const;

const TABLE_LABELS = {
  sortAscending: "sort ascending",
  sortDescending: "sort descending",
  sortNone: "clear sorting",
} as const;

export type QueryTableProps<T> = {
  data: T[];
  columns: ColumnDef<T, unknown>[];
  getRowId: (row: T) => string;
  /** Raw value of a column id, used by filters and sorting. */
  getValue: (row: T, id: string) => unknown;
  /** Text the search box looks at; leave out to hide the search box. */
  searchText?: (row: T) => string;
  searchLabel?: string;
  filterDefinitions?: DataTableFilterDefinition[];
  /** `false` hides the sort buttons (a fixed, manager-chosen order). Default `true`. */
  sortable?: boolean;
  /** `false` shows every row without the pager. Default `true`. */
  paged?: boolean;
  pageSizeOptions?: number[];
  /** Shown when there is no data at all. */
  emptyText: string;
  testId?: string;
  getRowProps?: DataTableProps<T>["getRowProps"];
  expanded?: ExpandedState;
  renderExpandedRow?: DataTableProps<T>["renderExpandedRow"];
  /** Extra controls placed after the search box and filters (e.g. an "Add" button). */
  toolbarExtra?: React.ReactNode;
  /** Controls placed before the search box on the same row (e.g. the tab list). */
  toolbarLead?: React.ReactNode;
  initialQuery?: Partial<TableQuery>;
};

/**
 * Search box + filters + sortable table + pager, with the query state kept inside (FR1.2, FR1.3).
 * This is the component screens use. Usage: pass `data`, `columns`, `getRowId`, `getValue` (raw value per column
 * id, for filters and sorting), `emptyText`, and optionally `searchText` / `filterDefinitions` to enable them.
 */
export function QueryTable<T>({
  data,
  columns,
  getRowId,
  getValue,
  searchText,
  searchLabel = "Search",
  filterDefinitions,
  sortable = true,
  paged = true,
  pageSizeOptions = DEFAULT_PAGE_SIZES,
  emptyText,
  testId,
  getRowProps,
  expanded,
  renderExpandedRow,
  toolbarExtra,
  toolbarLead,
  initialQuery,
}: QueryTableProps<T>) {
  const { query, setSearch, setFilters, setSorting, setPage, setPageSize } = useTableQuery({
    pageSize: paged ? (pageSizeOptions[0] ?? 10) : null,
    ...initialQuery,
  });
  const result = applyTableQuery(data, query, {
    searchText: searchText ?? (() => ""),
    getValue,
  });
  const narrowed = query.search.trim() !== "" || query.filters.length > 0;
  const shownColumns = sortable ? columns : columns.map((c) => ({ ...c, enableSorting: false }));
  const hasToolbar = Boolean(searchText || filterDefinitions?.length || toolbarExtra || toolbarLead);

  return (
    <div className="flex flex-col gap-3">
      {hasToolbar ? (
        <div className="flex flex-wrap items-center gap-2" data-slot="toolbar">
          {toolbarLead}
          {searchText ? (
            <DataTableSearch
              value={query.search}
              onValueChange={setSearch}
              placeholder={`${searchLabel}...`}
              ariaLabel={searchLabel}
              clearLabel="Clear search"
            />
          ) : null}
          {filterDefinitions?.length ? (
            <DataTableFilters
              filters={query.filters}
              definitions={filterDefinitions}
              onFiltersChange={setFilters}
              labels={FILTER_LABELS}
            />
          ) : null}
          {toolbarExtra}
        </div>
      ) : null}
      <div className="rounded-lg border border-border bg-card">
        <DataTable
          className="rounded-none border-0"
          columns={shownColumns}
          data={result.rows}
          expanded={expanded}
          getRowId={(row) => getRowId(row)}
          getRowProps={getRowProps}
          labels={{
            ...TABLE_LABELS,
            empty: narrowed ? "No results match your search or filters." : emptyText,
          }}
          onSortingChange={setSorting}
          renderExpandedRow={renderExpandedRow}
          sorting={query.sorting}
          testId={testId}
        />
        {paged && query.pageSize !== null ? (
          <DataTablePagination
            from={result.from}
            onPageChange={setPage}
            onPageSizeChange={setPageSize}
            page={result.page}
            pageCount={result.pageCount}
            pageSize={query.pageSize}
            pageSizeOptions={pageSizeOptions}
            to={result.to}
            total={result.total}
          />
        ) : null}
      </div>
    </div>
  );
}
