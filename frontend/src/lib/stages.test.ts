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
  it("gives each stage its own color, text shade and tint as tokens", () => {
    expect(stageInfo("new")).toMatchObject({
      color: "var(--stage-new)",
      ink: "var(--stage-new-ink)",
      tint: "var(--stage-new-tint)",
    });
    expect(stageInfo("lost").color).toBe("var(--stage-lost)");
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
