import { describe, expect, it } from "vitest";
import { isLate } from "./late";

const today = "2026-12-06";

describe("late deals", () => {
  it("is late when open and the close date has passed", () => {
    expect(isLate({ stage: "proposal", close_date: "2026-12-05" }, today)).toBe(true);
    expect(isLate({ stage: "new", close_date: "2025-01-01" }, today)).toBe(true);
  });
  it("is not late on the day itself or later", () => {
    expect(isLate({ stage: "proposal", close_date: today }, today)).toBe(false);
    expect(isLate({ stage: "proposal", close_date: "2026-12-07" }, today)).toBe(false);
  });
  it("is never late once won or lost", () => {
    expect(isLate({ stage: "won", close_date: "2020-01-01" }, today)).toBe(false);
    expect(isLate({ stage: "lost", close_date: "2020-01-01" }, today)).toBe(false);
  });
  it("is not late without a close date", () => {
    expect(isLate({ stage: "new", close_date: null }, today)).toBe(false);
  });
});
