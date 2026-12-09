import {
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
} from "@tanstack/react-table";
import { useMemo, useState, type ReactNode } from "react";
import { matchesQuery } from "../lib/tableUtils";
import { EditIcon, PlusIcon, SearchIcon, SortIcon, TrashIcon } from "./Icons";
import { EmptyState } from "./EmptyState";

/** Rows drawn at once. The rest are one click away, so a very large list still opens quickly. */
export const PAGE_SIZE = 200;

interface Props<T> {
  title: string;
  noun: string; // "organization", used in labels
  data: T[] | undefined;
  columns: ColumnDef<T>[];
  searchFields: (row: T) => (string | null | undefined)[];
  rowName: (row: T) => string;
  onAdd: () => void;
  addLabel: string;
  onEdit: (row: T) => void;
  onDelete: (row: T) => void;
  toolbar?: ReactNode;
  prefilter?: (row: T) => boolean;
  loading?: boolean;
  error?: string;
  emptyText: string;
}

export function DataTable<T>({
  title,
  noun,
  data,
  columns,
  searchFields,
  rowName,
  onAdd,
  addLabel,
  onEdit,
  onDelete,
  toolbar,
  prefilter,
  loading,
  error,
  emptyText,
}: Props<T>) {
  const [query, setQuery] = useState("");
  const [sorting, setSorting] = useState<SortingState>([]);
  const [limit, setLimit] = useState(PAGE_SIZE);
  const rows = useMemo(() => (data ?? []).filter((r) => !prefilter || prefilter(r)), [data, prefilter]);

  const table = useReactTable({
    data: rows,
    columns,
    state: { sorting, globalFilter: query },
    onSortingChange: setSorting,
    globalFilterFn: (row, _id, q: string) => matchesQuery(searchFields(row.original), q),
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
    enableSortingRemoval: false,
    autoResetAll: false,
  });

  const matching = table.getRowModel().rows;
  const shown = matching.slice(0, limit);

  return (
    <>
      <div className="page-top">
        <h1>{title}</h1>
        <div className="search">
          <SearchIcon />
          <input
            type="search"
            aria-label={`Search ${title.toLowerCase()}`}
            placeholder={`Search ${title.toLowerCase()}`}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setLimit(PAGE_SIZE);
            }}
          />
        </div>
        <span className="spacer" />
        <button className="btn" onClick={onAdd}>
          <PlusIcon /> {addLabel}
        </button>
      </div>
      {toolbar}
      {error && (
        <div className="alert" role="alert">
          {error}
        </div>
      )}
      <div className="panel table-wrap">
        {loading ? (
          <div aria-busy="true" aria-label="Loading">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="skeleton" />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <EmptyState
            title={`No ${title.toLowerCase()} yet`}
            text={emptyText}
            action={
              <button className="btn" onClick={onAdd}>
                <PlusIcon /> {addLabel}
              </button>
            }
          />
        ) : shown.length === 0 ? (
          <EmptyState title="Nothing matches your search" text="Try a different name or clear the search box." />
        ) : (
          <table className="data">
            <thead>
              {table.getHeaderGroups().map((hg) => (
                <tr key={hg.id}>
                  {hg.headers.map((h) => {
                    const dir = h.column.getIsSorted();
                    const meta = h.column.columnDef.meta as { numeric?: boolean } | undefined;
                    return (
                      <th
                        key={h.id}
                        className={meta?.numeric ? "num" : undefined}
                        aria-sort={dir === "asc" ? "ascending" : dir === "desc" ? "descending" : "none"}
                      >
                        <button
                          onClick={h.column.getToggleSortingHandler()}
                          title={`Sort by ${String(h.column.columnDef.header)}`}
                        >
                          {flexRender(h.column.columnDef.header, h.getContext())}
                          <SortIcon dir={dir} />
                        </button>
                      </th>
                    );
                  })}
                  <th>
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              ))}
            </thead>
            <tbody>
              {shown.map((row) => (
                <tr key={row.id}>
                  {row.getVisibleCells().map((cell) => {
                    const meta = cell.column.columnDef.meta as { numeric?: boolean; className?: string } | undefined;
                    return (
                      <td
                        key={cell.id}
                        className={[meta?.numeric ? "num" : "", meta?.className ?? ""].join(" ").trim() || undefined}
                      >
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </td>
                    );
                  })}
                  <td className="actions">
                    <button
                      className="icon-btn"
                      aria-label={`Edit ${rowName(row.original)}`}
                      title={`Edit ${noun}`}
                      onClick={() => onEdit(row.original)}
                    >
                      <EditIcon />
                    </button>
                    <button
                      className="icon-btn danger"
                      aria-label={`Delete ${rowName(row.original)}`}
                      title={`Delete ${noun}`}
                      onClick={() => onDelete(row.original)}
                    >
                      <TrashIcon />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {!loading && matching.length > shown.length && (
          <div className="more">
            <span>
              Showing {shown.length} of {matching.length}
            </span>
            <button className="btn secondary" onClick={() => setLimit((n) => n + PAGE_SIZE)}>
              Show more
            </button>
          </div>
        )}
      </div>
    </>
  );
}
