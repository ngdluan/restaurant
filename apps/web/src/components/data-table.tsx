import { Button, cn } from "@app/ui";
import {
  type ColumnDef,
  type ExpandedState,
  flexRender,
  getCoreRowModel,
  getExpandedRowModel,
  type Row,
  type SortingState,
  useReactTable,
} from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import * as React from "react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "./table.tsx";

export type { ColumnDef } from "@tanstack/react-table";

type DataTableLabels = {
  empty: React.ReactNode;
  sortAscending: string;
  sortDescending: string;
  sortNone: string;
  loading?: React.ReactNode;
};

type RowProps = React.HTMLAttributes<HTMLTableRowElement> & { [key: `data-${string}`]: string | undefined };

type DataTableProps<TData> = {
  columns: ColumnDef<TData, unknown>[];
  data: TData[];
  getRowId?: (originalRow: TData, index: number, parent?: unknown) => string;
  labels: DataTableLabels;
  /** Sorting is done by the caller (`applyTableQuery`); the table only shows the state and reports clicks. */
  onSortingChange?: (sorting: SortingState) => void;
  sorting?: SortingState;
  /** Rows listed here show `renderExpandedRow` under them (controlled by the screen, e.g. a reset form). */
  expanded?: ExpandedState;
  renderExpandedRow?: (row: Row<TData>) => React.ReactNode;
  /** Extra attributes per row, e.g. a `data-testid` that existing screens and tests rely on. */
  getRowProps?: (original: TData) => RowProps;
  /** `data-testid` of the <table>. */
  testId?: string;
  loading?: boolean;
  className?: string;
};

function ariaSort(sorted: false | "asc" | "desc"): "ascending" | "descending" | "none" {
  return sorted === "asc" ? "ascending" : sorted === "desc" ? "descending" : "none";
}

/** Full-width single-cell row used for the loading and empty states. */
function MessageRow({ colSpan, children }: { colSpan: number; children: React.ReactNode }) {
  return (
    <TableRow>
      <TableCell className="h-28 text-center text-muted-foreground" colSpan={colSpan}>
        {children}
      </TableCell>
    </TableRow>
  );
}

/**
 * Presentational table on TanStack Table: sortable headers, optional expanded row, loading and empty states.
 * Sorting, filtering and paging are done by the caller (see `applyTableQuery`); most screens should use
 * `QueryTable`, which wires those together.
 *
 * Usage: `<DataTable columns={columns} data={rows} labels={{ empty, sortAscending, sortDescending, sortNone }} />`.
 */
function DataTable<TData>({
  columns,
  data,
  getRowId,
  labels,
  onSortingChange,
  sorting = [],
  expanded = {},
  renderExpandedRow,
  getRowProps,
  testId,
  loading = false,
  className,
}: DataTableProps<TData>) {
  const table = useReactTable({
    columns,
    data,
    getCoreRowModel: getCoreRowModel(),
    getExpandedRowModel: getExpandedRowModel(),
    getRowCanExpand: renderExpandedRow ? () => true : undefined,
    getRowId,
    manualSorting: true,
    sortDescFirst: false,
    onSortingChange: (updater) =>
      onSortingChange?.(typeof updater === "function" ? updater(sorting) : updater),
    state: { expanded, sorting },
  });
  const rows = table.getRowModel().rows;

  return (
    <div
      aria-busy={loading || undefined}
      className={cn("flex min-h-0 min-w-0 flex-col rounded-lg border border-border bg-card", className)}
    >
      <Table data-testid={testId}>
        <TableHeader className="bg-muted/40">
          {table.getHeaderGroups().map((headerGroup) => (
            <TableRow key={headerGroup.id} className="hover:bg-transparent">
              {headerGroup.headers.map((header) => {
                const sortable = header.column.getCanSort();
                const sorted = header.column.getIsSorted();
                const nextSortLabel =
                  sorted === "asc"
                    ? labels.sortDescending
                    : sorted === "desc"
                      ? labels.sortNone
                      : labels.sortAscending;

                return (
                  <TableHead
                    key={header.id}
                    aria-sort={sortable ? ariaSort(sorted) : undefined}
                    style={header.column.columnDef.size ? { width: header.getSize() } : undefined}
                  >
                    {header.isPlaceholder ? null : sortable ? (
                      <Button
                        aria-label={`${String(header.column.columnDef.header)}: ${nextSortLabel}`}
                        className="-ml-2 font-medium"
                        onClick={header.column.getToggleSortingHandler()}
                        size="sm"
                        variant="ghost"
                      >
                        {flexRender(header.column.columnDef.header, header.getContext())}
                        {sorted === "asc" ? (
                          <ArrowUp aria-hidden="true" className="size-4" />
                        ) : sorted === "desc" ? (
                          <ArrowDown aria-hidden="true" className="size-4" />
                        ) : (
                          <ArrowUpDown aria-hidden="true" className="size-4" />
                        )}
                      </Button>
                    ) : (
                      flexRender(header.column.columnDef.header, header.getContext())
                    )}
                  </TableHead>
                );
              })}
            </TableRow>
          ))}
        </TableHeader>
        <TableBody>
          {loading ? (
            <MessageRow colSpan={columns.length}>{labels.loading ?? "Loading..."}</MessageRow>
          ) : rows.length ? (
            rows.map((row) => (
              <React.Fragment key={row.id}>
                <TableRow {...getRowProps?.(row.original)}>
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id}>
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </TableCell>
                  ))}
                </TableRow>
                {renderExpandedRow && row.getIsExpanded() ? (
                  <TableRow className="bg-muted/20 hover:bg-muted/20">
                    <TableCell colSpan={row.getVisibleCells().length}>{renderExpandedRow(row)}</TableCell>
                  </TableRow>
                ) : null}
              </React.Fragment>
            ))
          ) : (
            <MessageRow colSpan={columns.length}>{labels.empty}</MessageRow>
          )}
        </TableBody>
      </Table>
    </div>
  );
}

export { DataTable, type DataTableProps };
