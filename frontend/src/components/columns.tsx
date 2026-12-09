import type { ColumnDef } from "@tanstack/react-table";
import { compareDate, compareNumber, compareText } from "../lib/tableUtils";

export function textColumn<T>(
  header: string,
  get: (row: T) => string | null | undefined,
  cell?: (row: T) => React.ReactNode,
  className?: string,
): ColumnDef<T> {
  return {
    id: header,
    header,
    accessorFn: (r) => get(r) ?? "",
    cell: (c) => (cell ? cell(c.row.original) : get(c.row.original) || <span className="muted">—</span>),
    sortingFn: (a, b) => compareText(get(a.original), get(b.original)),
    meta: { className },
  };
}

export function numberColumn<T>(
  header: string,
  get: (row: T) => number,
  cell: (row: T) => React.ReactNode,
): ColumnDef<T> {
  return {
    id: header,
    header,
    accessorFn: get,
    cell: (c) => cell(c.row.original),
    sortingFn: (a, b) => compareNumber(get(a.original), get(b.original)),
    meta: { numeric: true },
    sortDescFirst: false,
  };
}

export function dateColumn<T>(
  header: string,
  get: (row: T) => string | null,
  cell: (row: T) => React.ReactNode,
): ColumnDef<T> {
  return {
    id: header,
    header,
    accessorFn: (r) => get(r) ?? "",
    cell: (c) => cell(c.row.original),
    sortingFn: (a, b) => compareDate(get(a.original), get(b.original)),
  };
}
