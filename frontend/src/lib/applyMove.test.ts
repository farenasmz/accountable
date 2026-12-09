import { describe, expect, it } from "vitest";
import { applyMove } from "../api/hooks";
import type { Deal, StageKey } from "../api/types";

const mk = (id: number, stage: StageKey, position: number, probability = 15): Deal => ({
  id,
  name: `D${id}`,
  organization_id: 1,
  organization_name: "O",
  contact_id: null,
  contact_name: null,
  stage,
  value: 100,
  probability,
  close_date: null,
  position,
  created_at: "",
});
const col = (deals: Deal[], stage: StageKey) =>
  deals
    .filter((d) => d.stage === stage)
    .sort((a, b) => a.position - b.position)
    .map((d) => [d.id, d.position]);

describe("optimistic card move", () => {
  const deals = [mk(1, "qualified", 0), mk(2, "qualified", 1), mk(3, "qualified", 2), mk(4, "new", 0, 5)];
  it("reorders within a column", () => {
    expect(col(applyMove(deals, 3, "qualified", 0), "qualified")).toEqual([
      [3, 0],
      [1, 1],
      [2, 2],
    ]);
    expect(col(applyMove(deals, 1, "qualified", 2), "qualified")).toEqual([
      [2, 0],
      [3, 1],
      [1, 2],
    ]);
  });
  it("keeps the probability when only the order changes", () => {
    expect(applyMove(deals, 3, "qualified", 0).find((d) => d.id === 3)!.probability).toBe(15);
  });
  it("moves to the middle of another column and takes the stage probability", () => {
    const out = applyMove(deals, 4, "qualified", 1);
    expect(col(out, "qualified")).toEqual([
      [1, 0],
      [4, 1],
      [2, 2],
      [3, 3],
    ]);
    expect(out.find((d) => d.id === 4)!.probability).toBe(15);
    expect(col(out, "new")).toEqual([]);
  });
  it("moves into an empty column and closes the gap behind", () => {
    const out = applyMove(deals, 2, "negotiation", 0);
    expect(col(out, "negotiation")).toEqual([[2, 0]]);
    expect(col(out, "qualified")).toEqual([
      [1, 0],
      [3, 1],
    ]);
    expect(out.find((d) => d.id === 2)!.probability).toBe(70);
  });
});
