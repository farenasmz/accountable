// Run with: npm run test:agents
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parse, ratio } from "./contrast.mjs";

describe("contrast script", () => {
  it("reads the color formats the browser reports", () => {
    assert.deepEqual(parse("#fff"), [255, 255, 255, 1]);
    assert.deepEqual(parse("#1A2b3C"), [26, 43, 60, 1]);
    assert.deepEqual(parse("rgb(10, 20, 30)"), [10, 20, 30, 1]);
    assert.deepEqual(parse("rgba(10, 20, 30, 0.5)"), [10, 20, 30, 0.5]);
    assert.deepEqual(parse("rgb(10 20 30 / 50%)"), [10, 20, 30, 0.5]);
    assert.throws(() => parse("oklch(0.5 0.1 200)"));
  });
  it("computes WCAG ratios", () => {
    assert.ok(Math.abs(ratio("#000000", "#ffffff") - 21) < 0.01);
    assert.equal(ratio("#777", "#777"), 1);
    assert.ok(Math.abs(ratio("#767676", "#ffffff") - 4.54) < 0.01);
  });
  it("blends see-through text over the background, and needs an opaque background", () => {
    assert.equal(ratio("rgba(0, 0, 0, 0)", "#ffffff"), 1);
    assert.throws(() => ratio("#000", "rgba(0, 0, 0, 0.5)"));
  });
});
