import { describe, expect, it } from "vitest";
import {
  centsToInput,
  dollarsToCents,
  formatDate,
  formatMoney,
  formatMoneyExact,
  formatMoneyShort,
  todayISO,
} from "./format";

describe("money", () => {
  it("shows whole dollars with a $ and thousands separators", () => {
    expect(formatMoney(1_250_000)).toBe("$12,500");
    expect(formatMoney(0)).toBe("$0");
    expect(formatMoney(123_456_789)).toBe("$1,234,568");
  });
  it("never shows stray cents in tables", () => {
    expect(formatMoney(1_250_049)).toBe("$12,500");
  });
  it("shows cents only when there are some", () => {
    expect(formatMoneyExact(1_250_000)).toBe("$12,500");
    expect(formatMoneyExact(1_250_050)).toBe("$12,500.50");
  });
  it("shortens chart axis labels", () => {
    expect(formatMoneyShort(0)).toBe("$0");
    expect(formatMoneyShort(2_000_000)).toBe("$20k");
    expect(formatMoneyShort(15_000_000)).toBe("$150k");
    expect(formatMoneyShort(150_000_000)).toBe("$1.5M");
  });
  it("parses typed amounts into cents", () => {
    expect(dollarsToCents("12,500")).toBe(1_250_000);
    expect(dollarsToCents("$12,500.5")).toBe(1_250_050);
    expect(dollarsToCents("0")).toBe(0);
    expect(dollarsToCents("")).toBeNull();
    expect(dollarsToCents("-5")).toBeNull();
    expect(dollarsToCents("12.345")).toBeNull();
    expect(dollarsToCents("abc")).toBeNull();
  });
  it("round-trips amounts for the edit form", () => {
    expect(centsToInput(1_250_000)).toBe("12500");
    expect(centsToInput(1_250_050)).toBe("12500.50");
  });
});

describe("dates", () => {
  it("writes dates the US way", () => {
    expect(formatDate("2026-12-05")).toBe("Dec 5, 2026");
    expect(formatDate("2027-01-31")).toBe("Jan 31, 2027");
    expect(formatDate(null)).toBe("");
  });
  it("gives today as an ISO date in local time", () => {
    expect(todayISO(new Date(2026, 11, 6, 23, 59))).toBe("2026-12-06");
    expect(todayISO(new Date(2026, 0, 1, 0, 0))).toBe("2026-01-01");
  });
});
