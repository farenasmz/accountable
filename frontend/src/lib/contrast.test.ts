import { describe, expect, it } from "vitest";
import { STAGES } from "./stages";
import { readFileSync } from "node:fs";

const tokens = readFileSync(new URL("../styles/tokens.css", import.meta.url), "utf8");

function channel(v: number) {
  const s = v / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}
function luminance(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
}
export function ratio(a: string, b: string) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
const token = (name: string) => tokens.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`))![1];

describe("text contrast (WCAG AA, 4.5:1)", () => {
  it("computes known ratios", () => {
    expect(ratio("#000000", "#ffffff")).toBeCloseTo(21, 0);
  });

  it.each([
    ["midnight", "panel"],
    ["midnight", "page"],
    ["muted", "panel"],
    ["muted", "page"],
    ["muted", "column"],
    ["sea-green-ink", "panel"],
    ["cerulean-ink", "panel"],
    ["raspberry-ink", "panel"],
    ["coral-ink", "panel"],
    ["marigold-ink", "panel"],
  ])("%s on %s", (fg, bg) => {
    expect(ratio(token(fg), token(bg))).toBeGreaterThanOrEqual(4.5);
  });

  it("midnight on the sea green button", () => {
    expect(ratio(token("midnight"), token("sea-green"))).toBeGreaterThanOrEqual(4.5);
  });

  it.each(STAGES.map((s) => [s.label, s.ink, s.tint]))("stage badge %s (%s on %s)", (_label, ink, tint) => {
    expect(ratio(ink, tint)).toBeGreaterThanOrEqual(4.5);
  });
});
