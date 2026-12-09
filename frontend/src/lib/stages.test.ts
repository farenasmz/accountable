import { describe, expect, it } from "vitest";
import { isOpenStage, stageInfo, STAGES } from "./stages";

describe("stages", () => {
  it("has the six stages in order with their usual probabilities", () => {
    expect(STAGES.map((s) => [s.label, s.probability])).toEqual([
      ["New", 5],
      ["Qualified", 15],
      ["Proposal", 35],
      ["Negotiation", 70],
      ["Won", 100],
      ["Lost", 0],
    ]);
  });
  it("looks up the color and the text shade", () => {
    expect(stageInfo("new").color).toBe("#118AB2");
    expect(stageInfo("won").color).toBe("#06D6A0");
    expect(stageInfo("won").ink).toBe("#02705A");
    expect(stageInfo("qualified").ink).toBe("#8A5A00");
    expect(stageInfo("proposal").ink).toBe("#A63F23");
  });
  it("Won and Lost are not open", () => {
    expect(STAGES.filter((s) => isOpenStage(s.key)).map((s) => s.key)).toEqual([
      "new",
      "qualified",
      "proposal",
      "negotiation",
    ]);
  });
});
