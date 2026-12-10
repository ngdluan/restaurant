import { describe, expect, test } from "bun:test";
import { applyTableQuery, EMPTY_QUERY, type TableQuery } from "../src/lib/data-table-search.ts";

interface Row {
  name: string;
  seats: number;
  zone: string;
}

const config = {
  searchText: (r: Row) => r.name,
  getValue: (r: Row, id: string) => r[id as keyof Row],
};

const rows: Row[] = [
  { name: "Phở bò", seats: 4, zone: "Indoor" },
  { name: "Bún chả", seats: 2, zone: "Patio" },
  { name: "Đậu hũ", seats: 6, zone: "Indoor" },
  { name: "Cà phê sữa", seats: 2, zone: "Indoor" },
];
const q = (over: Partial<TableQuery>): TableQuery => ({ ...EMPTY_QUERY, ...over });
const names = (r: { rows: Row[] }) => r.rows.map((x) => x.name);

describe("common data table query (FR1.2)", () => {
  test("search ignores case, accents and đ", () => {
    expect(names(applyTableQuery(rows, q({ search: "PHO" }), config))).toEqual(["Phở bò"]);
    expect(names(applyTableQuery(rows, q({ search: "dau hu" }), config))).toEqual(["Đậu hũ"]);
    expect(applyTableQuery(rows, q({ search: "zzz" }), config).total).toBe(0);
  });

  test("every filter operator", () => {
    const f = (
      operator: "exact" | "like" | "gte" | "lte" | "between",
      id: string,
      value: string,
      valueTo?: string,
    ) => names(applyTableQuery(rows, q({ filters: [{ id, operator, value, valueTo }] }), config));
    expect(f("exact", "zone", "patio")).toEqual(["Bún chả"]);
    expect(f("like", "zone", "door")).toEqual(["Phở bò", "Đậu hũ", "Cà phê sữa"]);
    expect(f("gte", "seats", "4")).toEqual(["Phở bò", "Đậu hũ"]);
    expect(f("lte", "seats", "2")).toEqual(["Bún chả", "Cà phê sữa"]);
    expect(f("between", "seats", "3", "5")).toEqual(["Phở bò"]);
  });

  test("filters combine with AND and with the search", () => {
    const r = applyTableQuery(
      rows,
      q({ search: "phe", filters: [{ id: "zone", operator: "exact", value: "Indoor" }] }),
      config,
    );
    expect(names(r)).toEqual(["Cà phê sữa"]);
  });

  test("sorting is ascending, descending and stable for equal keys", () => {
    const asc = applyTableQuery(rows, q({ sorting: [{ id: "seats", desc: false }] }), config);
    expect(names(asc)).toEqual(["Bún chả", "Cà phê sữa", "Phở bò", "Đậu hũ"]);
    const desc = applyTableQuery(rows, q({ sorting: [{ id: "seats", desc: true }] }), config);
    expect(names(desc)).toEqual(["Đậu hũ", "Phở bò", "Bún chả", "Cà phê sữa"]);
  });

  test("paging slices, clamps the page and reports the range", () => {
    const p2 = applyTableQuery(rows, q({ page: 2, pageSize: 3 }), config);
    expect(names(p2)).toEqual(["Cà phê sữa"]);
    expect([p2.page, p2.pageCount, p2.total, p2.from, p2.to]).toEqual([2, 2, 4, 4, 4]);
    expect(applyTableQuery(rows, q({ page: 99, pageSize: 3 }), config).page).toBe(2);
  });

  test("an empty result still has one page and an empty range", () => {
    const r = applyTableQuery(rows, q({ search: "zzz", pageSize: 10 }), config);
    expect([r.rows.length, r.pageCount, r.page, r.from, r.to]).toEqual([0, 1, 1, 0, 0]);
  });

  test("NFR3: 500 rows are searched, sorted and paged in under 200 ms", () => {
    const many: Row[] = Array.from({ length: 500 }, (_, i) => ({
      name: `Món số ${i}`,
      seats: i % 17,
      zone: i % 2 ? "Indoor" : "Patio",
    }));
    const start = performance.now();
    const r = applyTableQuery(
      many,
      q({
        search: "mon",
        filters: [{ id: "zone", operator: "exact", value: "Indoor" }],
        sorting: [{ id: "seats", desc: true }],
        pageSize: 10,
      }),
      config,
    );
    expect(performance.now() - start).toBeLessThan(200);
    expect(r.total).toBe(250);
    expect(r.rows).toHaveLength(10);
  });
});
