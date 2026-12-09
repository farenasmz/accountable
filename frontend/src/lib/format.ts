import { format, parseISO } from "date-fns";

const whole = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
const exact = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2 });

/** Whole dollars, as in tables: $12,500. Input is in cents. */
export function formatMoney(cents: number): string {
  return whole.format(Math.round(cents / 100));
}

/** Shows cents only when there are some: $12,500 or $12,500.50. */
export function formatMoneyExact(cents: number): string {
  return cents % 100 === 0 ? whole.format(cents / 100) : exact.format(cents / 100);
}

/** Short form for chart axes: $0, $20k, $1.5M. */
export function formatMoneyShort(cents: number): string {
  const d = cents / 100;
  if (d >= 1_000_000) return `$${+(d / 1_000_000).toFixed(1)}M`;
  if (d >= 1_000) return `$${+(d / 1_000).toFixed(1)}k`;
  return `$${Math.round(d)}`;
}

/** "12,500.50" or "$12,500" -> cents. Returns null if it isn't a non-negative amount. */
export function dollarsToCents(text: string): number | null {
  const cleaned = text.replace(/[$,\s]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  return Math.round(parseFloat(cleaned) * 100);
}

export function centsToInput(cents: number): string {
  return cents % 100 === 0 ? String(cents / 100) : (cents / 100).toFixed(2);
}

/** 2026-12-05 -> Dec 5, 2026 */
export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "";
  return format(parseISO(iso), "MMM d, yyyy");
}

export function formatPercent(n: number): string {
  return `${n}%`;
}

export function todayISO(now: Date = new Date()): string {
  return format(now, "yyyy-MM-dd");
}

export function fullName(c: { first_name: string; last_name: string }): string {
  return `${c.first_name} ${c.last_name}`;
}
