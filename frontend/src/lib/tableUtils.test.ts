import {
  createTable,
  getCoreRowModel,
  getSortedRowModel,
  type ColumnDef,
  type TableState,
} from "@tanstack/react-table";
import { describe, expect, it } from "vitest";
import { compareDate, compareNumber, compareText, matchesQuery, statusCounts } from "./tableUtils";

describe("search", () => {
  const contact = { name: "Priya Nair", email: "priya.nair@northwind.com", org: "Northwind Systems" };
  it("matches name, email and organization, ignoring case", () => {
    expect(matchesQuery([contact.name, contact.email, contact.org], "PRIYA")).toBe(true);
    expect(matchesQuery([contact.name, contact.email, contact.org], "@northwind")).toBe(true);
    expect(matchesQuery([contact.name, contact.email, contact.org], "systems")).toBe(true);
  });
  it("does not match other text", () => {
    expect(matchesQuery([contact.name, contact.email, contact.org], "redwood")).toBe(false);
  });
  it("an empty search matches everything, and null fields are fine", () => {
    expect(matchesQuery([null, undefined], "")).toBe(true);
    expect(matchesQuery([null, undefined], "  ")).toBe(true);
    expect(matchesQuery([null], "x")).toBe(false);
  });
});

type Row = { name: string; value: number; date: string | null };
const rows: Row[] = [
  { name: "beta", value: 300, date: "2026-12-05" },
  { name: "Alpha", value: 20, date: "2027-01-31" },
  { name: "gamma", value: 1000, date: null },
  { name: "Delta 10", value: 5, date: "2026-02-01" },
  { name: "Delta 9", value: 7, date: "2026-11-30" },
];
const columns: ColumnDef<Row>[] = [
  { accessorKey: "name", sortingFn: (a, b) => compareText(a.original.name, b.original.name) },
  { accessorKey: "value", sortingFn: (a, b) => compareNumber(a.original.value, b.original.value) },
  { accessorKey: "date", sortingFn: (a, b) => compareDate(a.original.date, b.original.date) },
];

function sorted(id: string, desc: boolean): Row[] {
  const state: Partial<TableState> = { sorting: [{ id, desc }] };
  const table = createTable<Row>({
    data: rows,
    columns,
    state: state as TableState,
    onStateChange: () => {},
    renderFallbackValue: null,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });
  return table.getRowModel().rows.map((r) => r.original);
}

describe("click-to-sort", () => {
  it("sorts text both ways, ignoring case and reading numbers naturally", () => {
    expect(sorted("name", false).map((r) => r.name)).toEqual(["Alpha", "beta", "Delta 9", "Delta 10", "gamma"]);
    expect(sorted("name", true).map((r) => r.name)).toEqual(["gamma", "Delta 10", "Delta 9", "beta", "Alpha"]);
  });
  it("sorts numbers numerically, not as text", () => {
    expect(sorted("value", false).map((r) => r.value)).toEqual([5, 7, 20, 300, 1000]);
    expect(sorted("value", true).map((r) => r.value)).toEqual([1000, 300, 20, 7, 5]);
  });
  it("sorts dates both ways, with missing dates first when ascending", () => {
    expect(sorted("date", false).map((r) => r.date)).toEqual([
      null,
      "2026-02-01",
      "2026-11-30",
      "2026-12-05",
      "2027-01-31",
    ]);
    expect(sorted("date", true).map((r) => r.date)).toEqual([
      "2027-01-31",
      "2026-12-05",
      "2026-11-30",
      "2026-02-01",
      null,
    ]);
  });
});

describe("contacts status filter counts", () => {
  it("counts each status and all", () => {
    const list = [{ status: "lead" }, { status: "lead" }, { status: "qualified" }, { status: "customer" }] as const;
    expect(statusCounts([...list])).toEqual({ all: 4, lead: 2, qualified: 1, customer: 1 });
    expect(statusCounts([])).toEqual({ all: 0, lead: 0, qualified: 0, customer: 0 });
  });
});
