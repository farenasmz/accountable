import type { ContactStatus } from "../api/types";

/** Case-insensitive match of a search box query against any of the given fields. */
export function matchesQuery(fields: (string | null | undefined)[], query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return fields.some((f) => (f ?? "").toLowerCase().includes(q));
}

export function compareText(a: string | null | undefined, b: string | null | undefined): number {
  return (a ?? "").localeCompare(b ?? "", "en", { sensitivity: "base", numeric: true });
}

export function compareNumber(a: number | null | undefined, b: number | null | undefined): number {
  return (a ?? 0) - (b ?? 0);
}

/** ISO dates sort as text; a missing date sorts first when ascending. */
export function compareDate(a: string | null | undefined, b: string | null | undefined): number {
  return (a ?? "").localeCompare(b ?? "");
}

export type StatusFilter = "all" | ContactStatus;

export function statusCounts(contacts: { status: ContactStatus }[]): Record<StatusFilter, number> {
  const counts: Record<StatusFilter, number> = { all: contacts.length, lead: 0, qualified: 0, customer: 0 };
  for (const c of contacts) counts[c.status] += 1;
  return counts;
}
