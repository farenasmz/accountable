import { expect, go, test } from "./fixtures";
import path from "node:path";
import { pathToFileURL } from "node:url";

// Renders mockup A and the running app at the same width, so the two can be compared side by side.
// Screenshots go to e2e/screenshots/ (compare-*).
const mockup = pathToFileURL(path.resolve("docs", "mockups", "mockup-a-light-sidebar.html")).href;
const out = (name: string) => path.resolve("e2e", "screenshots", name);

test.use({ viewport: { width: 1600, height: 1000 } });

test("mockup A and the app, side by side", async ({ page, browser }) => {
  const m = await browser.newPage({ viewport: { width: 1680, height: 1000 } });
  await m.goto(mockup);
  await m.evaluate(() => document.fonts.ready);
  const screens = m.locator(".screen");
  await expect(screens).toHaveCount(2);
  await screens.nth(0).screenshot({ path: out("compare-mockup-dashboard.png") });
  await screens.nth(1).screenshot({ path: out("compare-mockup-pipeline.png") });
  await m.close();

  await page.goto("/");
  await expect(page.getByTestId("kpi-open-value")).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(800); // chart animation
  await page.screenshot({ path: out("compare-app-dashboard.png"), fullPage: true });
  await go(page, "Pipeline");
  await expect(page.getByTestId("deal-card").first()).toBeVisible();
  await page.screenshot({ path: out("compare-app-pipeline.png"), fullPage: true });
});
