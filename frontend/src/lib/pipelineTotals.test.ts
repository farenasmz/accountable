import { describe, expect, it } from "vitest";
import type { StageKey } from "../api/types";
import { boardTotals, columnTotals } from "./pipelineTotals";
import { STAGES } from "./stages";

type D = { stage: StageKey; value: number; probability: number };
const deal = (stage: StageKey, value: number, probability?: number): D => ({
  stage,
  value,
  probability: probability ?? STAGES.find((s) => s.key === stage)!.probability,
});

const deals: D[] = [
  deal("new", 1_000_000),
  deal("qualified", 2_000_000),
  deal("qualified", 3_000_000, 50),
  deal("negotiation", 4_000_000),
  deal("won", 5_000_000),
  deal("lost", 6_000_000),
];

describe("pipeline totals", () => {
  it("totals a column by value and by value x probability", () => {
    expect(columnTotals(deals, "qualified")).toEqual({ count: 2, value: 5_000_000, expected: 300_000 + 1_500_000 });
    expect(columnTotals(deals, "new")).toEqual({ count: 1, value: 1_000_000, expected: 50_000 });
  });
  it("an empty column is zero", () => {
    expect(columnTotals(deals, "proposal")).toEqual({ count: 0, value: 0, expected: 0 });
  });
  it("Won and Lost columns show no expected revenue", () => {
    expect(columnTotals(deals, "won")).toEqual({ count: 1, value: 5_000_000, expected: 0 });
    expect(columnTotals(deals, "lost").expected).toBe(0);
  });
  it("the board counts only open deals", () => {
    expect(boardTotals(deals)).toEqual({
      count: 4,
      value: 10_000_000,
      expected: 50_000 + 1_800_000 + 2_800_000,
    });
  });
  it("changes as soon as a card moves between columns", () => {
    const moved = deals.map((d, i) => (i === 0 ? deal("negotiation", d.value) : d));
    expect(columnTotals(moved, "new").count).toBe(0);
    expect(columnTotals(moved, "negotiation")).toEqual({ count: 2, value: 5_000_000, expected: 3_500_000 });
    expect(boardTotals(moved).expected).toBe(1_800_000 + 2_800_000 + 700_000);
  });
  it("changes when a card moves into Won, leaving the open totals", () => {
    const moved = deals.map((d, i) => (i === 3 ? deal("won", d.value) : d));
    expect(boardTotals(moved).count).toBe(3);
    expect(boardTotals(moved).value).toBe(6_000_000);
  });
  it("is unchanged when a card moves within its column", () => {
    const reordered = [deals[2], deals[1], ...deals.filter((_, i) => i !== 1 && i !== 2)];
    expect(columnTotals(reordered, "qualified")).toEqual(columnTotals(deals, "qualified"));
    expect(boardTotals(reordered)).toEqual(boardTotals(deals));
  });
});
