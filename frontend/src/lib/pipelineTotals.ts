import type { Deal, StageKey } from "../api/types";
import { isOpenStage } from "./stages";

export interface Totals {
  count: number;
  value: number; // cents
  expected: number; // cents, value x probability
}

type Money = Pick<Deal, "stage" | "value" | "probability">;

function sum(deals: Money[]): Totals {
  return {
    count: deals.length,
    value: deals.reduce((s, d) => s + d.value, 0),
    expected: Math.round(deals.reduce((s, d) => s + (d.value * d.probability) / 100, 0)),
  };
}

/** Totals for one column. Won and Lost columns show count and value, with no expected revenue. */
export function columnTotals(deals: Money[], stage: StageKey): Totals {
  const t = sum(deals.filter((d) => d.stage === stage));
  return isOpenStage(stage) ? t : { ...t, expected: 0 };
}

/** The board header: only deals still open (not Won or Lost). */
export function boardTotals(deals: Money[]): Totals {
  return sum(deals.filter((d) => isOpenStage(d.stage)));
}
