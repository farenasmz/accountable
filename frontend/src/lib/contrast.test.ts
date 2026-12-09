import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { STAGES } from "./stages";

const css = readFileSync(new URL("../styles/tokens.css", import.meta.url), "utf8");
const DARK_START = css.indexOf(':root[data-theme="dark"]');
const BLOCKS = { light: css.slice(0, DARK_START), dark: css.slice(DARK_START) };
type Mode = keyof typeof BLOCKS;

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

/** A token's value in a mode: dark mode overrides some tokens and inherits the rest from light. */
function token(name: string, mode: Mode) {
  const pattern = new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`);
  const found = BLOCKS[mode].match(pattern) ?? BLOCKS.light.match(pattern);
  if (!found) throw new Error(`no color for --${name}`);
  return found[1];
}

const MODES: Mode[] = ["light", "dark"];
const AA_TEXT = 4.5;
const AA_GRAPHIC = 3;

describe("contrast helper", () => {
  it("computes known ratios", () => {
    expect(ratio("#000000", "#ffffff")).toBeCloseTo(21, 0);
  });
  it("reads dark values over light ones, and falls back to light", () => {
    expect(token("panel", "light")).toBe("#ffffff");
    expect(token("panel", "dark")).toBe("#000000");
    expect(token("sea-green", "dark")).toBe(token("sea-green", "light"));
  });
});

describe.each(MODES)("%s mode: text contrast (WCAG AA, 4.5:1)", (mode) => {
  it.each([
    ["text", "panel"],
    ["text", "page"],
    ["text", "soft"],
    ["text", "raised"],
    ["muted", "raised"],
    ["cerulean-ink", "raised"],
    ["muted", "panel"],
    ["muted", "page"],
    ["muted", "column"],
    ["muted", "soft"],
    ["sea-green-ink", "panel"],
    ["cerulean-ink", "panel"],
    ["cerulean-ink", "page"],
    ["error-text", "panel"],
    ["error-text", "page"],
    ["coral-ink", "panel"],
    ["marigold-ink", "panel"],
    ["raspberry-deep", "raspberry-tint"],
    ["error-text", "raspberry-tint"],
    ["sea-green-ink", "tint-sea-green"],
    ["marigold-ink", "tint-marigold"],
    ["cerulean-ink", "tint-cerulean"],
    ["coral-ink", "tint-coral"],
  ])("%s on %s", (fg, bg) => {
    expect(ratio(token(fg, mode), token(bg, mode))).toBeGreaterThanOrEqual(AA_TEXT);
  });

  it.each([
    ["on-primary", "sea-green"],
    ["on-fill", "danger-fill"],
    ["inverse-text", "inverse-fill"],
  ])("%s on its fill %s", (fg, fill) => {
    expect(ratio(token(fg, mode), token(fill, mode))).toBeGreaterThanOrEqual(AA_TEXT);
  });

  it.each(STAGES.map((s) => [s.label, s.key]))("stage badge %s", (_label, key) => {
    expect(ratio(token(`stage-${key}-ink`, mode), token(`stage-${key}-tint`, mode))).toBeGreaterThanOrEqual(AA_TEXT);
  });

  it.each(["lead", "qualified", "customer"])("status badge %s", (status) => {
    expect(ratio(token(`status-${status}-ink`, mode), token(`status-${status}-tint`, mode))).toBeGreaterThanOrEqual(
      AA_TEXT,
    );
  });
});

describe("dark mode: placeholder text (4.5:1)", () => {
  it.each(["soft", "panel", "raised"])("on %s", (bg) => {
    expect(ratio(token("placeholder", "dark"), token(bg, "dark"))).toBeGreaterThanOrEqual(AA_TEXT);
  });
});

describe("dark mode: graphics are clear against the surfaces (3:1)", () => {
  it.each(STAGES.map((s) => [s.label, s.key]))("stage color %s on the panel and the column", (_label, key) => {
    expect(ratio(token(`stage-${key}`, "dark"), token("panel", "dark"))).toBeGreaterThanOrEqual(AA_GRAPHIC);
    expect(ratio(token(`stage-${key}`, "dark"), token("column", "dark"))).toBeGreaterThanOrEqual(AA_GRAPHIC);
  });

  it.each([
    ["chart-line", "panel"],
    ["chart-bar", "panel"],
    ["ring", "panel"],
  ])("%s on %s", (fg, bg) => {
    expect(ratio(token(fg, "dark"), token(bg, "dark"))).toBeGreaterThanOrEqual(AA_GRAPHIC);
  });
});
