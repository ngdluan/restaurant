import { useCallback, useState } from "react";
import { normalizeSearch } from "./search.ts";

export type DataTableFilterOperator = "exact" | "like" | "gte" | "lte" | "between";

export interface DataTableFilter {
  id: string;
  operator: DataTableFilterOperator;
  value: string;
  valueTo?: string;
}

export interface TableSort {
  id: string;
  desc: boolean;
}

export interface TableQuery {
  search: string;
  filters: DataTableFilter[];
  sorting: TableSort[];
  /** 1-based. */
  page: number;
  /** `null` turns paging off (every matching row is returned). */
  pageSize: number | null;
}

interface TableQueryConfig<T> {
  /** Text the search box looks at (normalised with `normalizeSearch`: case, accents and "đ" ignored). */
  searchText: (row: T) => string;
  /** Raw cell value for a column id; used by filters and sorting. */
  getValue: (row: T, id: string) => unknown;
}

interface TableQueryResult<T> {
  /** Rows of the current page. */
  rows: T[];
  /** Rows left after search and filters (before paging). */
  total: number;
  pageCount: number;
  /** The page actually shown (the requested page clamped into range). */
  page: number;
  /** 1-based index of the first / last row shown, 0 when empty. */
  from: number;
  to: number;
}

/** Starting query: no search, no filters, no sorting, paging off. */
export const EMPTY_QUERY: TableQuery = { search: "", filters: [], sorting: [], page: 1, pageSize: null };

const collator = new Intl.Collator("vi", { numeric: true, sensitivity: "base" });

function asNumber(value: unknown): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "string" && value.trim() !== "") {
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function compareValues(a: unknown, b: unknown): number {
  const na = asNumber(a);
  const nb = asNumber(b);
  if (na !== null && nb !== null) return na - nb;
  return collator.compare(String(a ?? ""), String(b ?? ""));
}

function matchesFilter(cell: unknown, filter: DataTableFilter): boolean {
  switch (filter.operator) {
    case "exact":
      return normalizeSearch(String(cell ?? "")) === normalizeSearch(filter.value);
    case "like":
      return normalizeSearch(String(cell ?? "")).includes(normalizeSearch(filter.value));
    case "gte":
      return compareValues(cell, filter.value) >= 0;
    case "lte":
      return compareValues(cell, filter.value) <= 0;
    case "between":
      return (
        compareValues(cell, filter.value) >= 0 &&
        (filter.valueTo === undefined || compareValues(cell, filter.valueTo) <= 0)
      );
  }
}

/** Pure: search, then filters (all must match), then a stable multi-column sort, then the page slice. */
export function applyTableQuery<T>(
  rows: readonly T[],
  query: TableQuery,
  config: TableQueryConfig<T>,
): TableQueryResult<T> {
  const q = normalizeSearch(query.search);
  let result = rows.filter((row) => {
    if (q !== "" && !normalizeSearch(config.searchText(row)).includes(q)) return false;
    return query.filters.every((f) => matchesFilter(config.getValue(row, f.id), f));
  });

  if (query.sorting.length > 0) {
    // Array.prototype.sort is stable, so equal rows keep their incoming order.
    result = [...result].sort((a, b) => {
      for (const s of query.sorting) {
        const c = compareValues(config.getValue(a, s.id), config.getValue(b, s.id));
        if (c !== 0) return s.desc ? -c : c;
      }
      return 0;
    });
  }

  const total = result.length;
  const size = query.pageSize;
  if (size === null || size < 1) {
    return { rows: result, total, pageCount: 1, page: 1, from: total === 0 ? 0 : 1, to: total };
  }
  const pageCount = Math.max(1, Math.ceil(total / size));
  const page = Math.min(Math.max(1, query.page), pageCount);
  const start = (page - 1) * size;
  const pageRows = result.slice(start, start + size);
  return {
    rows: pageRows,
    total,
    pageCount,
    page,
    from: pageRows.length === 0 ? 0 : start + 1,
    to: start + pageRows.length,
  };
}

/**
 * Screen state for one table: any change to search, filters, sorting or page size goes back to page 1.
 * Feed `query` to `applyTableQuery`; the setters are stable (safe in effect deps).
 */
export function useTableQuery(initial: Partial<TableQuery> = {}) {
  const [query, setQuery] = useState<TableQuery>({ ...EMPTY_QUERY, ...initial });
  const setSearch = useCallback((search: string) => setQuery((q) => ({ ...q, search, page: 1 })), []);
  const setFilters = useCallback(
    (filters: DataTableFilter[]) => setQuery((q) => ({ ...q, filters, page: 1 })),
    [],
  );
  const setSorting = useCallback((sorting: TableSort[]) => setQuery((q) => ({ ...q, sorting, page: 1 })), []);
  const setPage = useCallback((page: number) => setQuery((q) => ({ ...q, page })), []);
  const setPageSize = useCallback(
    (pageSize: number | null) => setQuery((q) => ({ ...q, pageSize, page: 1 })),
    [],
  );
  return { query, setSearch, setFilters, setSorting, setPage, setPageSize };
}
